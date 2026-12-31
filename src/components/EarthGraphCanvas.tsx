import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Theme } from "../lib/theme";
import type { GeoArc, GeoGraphData, GeoNode } from "../lib/solexaEngine";
import {
  WORLD_BORDER_SEGMENTS,
  WORLD_COASTLINE_SEGMENTS,
  WORLD_COUNTRY_POLYGONS,
  latLonToXYZ,
} from "../lib/earthGeometry";
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Globe2,
  Maximize2,
  Minimize2,
  Network,
} from "lucide-react";

type GraphMode = "globe" | "constellation";
export type ArcLayerFilter = "all" | "contradiction" | "corroboration" | "sync";

const GLOBE_RADIUS = 1.68;

// Pre-allocated math helpers for synchronous draw math
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _mouse = new THREE.Vector2();

let cachedIsSoftwareGl: boolean | null = null;
function detectSoftwareGl(): boolean {
  if (cachedIsSoftwareGl !== null) return cachedIsSoftwareGl;
  try {
    const canvas = document.createElement("canvas");
    const probe = canvas.getContext("webgl2");
    if (!probe) {
      cachedIsSoftwareGl = true;
      return true;
    }
    const ext = probe.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
    const gpu = String(probe.getParameter(param));
    probe.getExtension("WEBGL_lose_context")?.loseContext();
    cachedIsSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedIsSoftwareGl;
  } catch {
    cachedIsSoftwareGl = true;
    return true;
  }
}

function createProceduralEarthTexture(theme: Theme): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const isLight = theme.kind === "light";

  // Ocean base gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (isLight) {
    oceanGrad.addColorStop(0, theme.line);
    oceanGrad.addColorStop(0.5, theme.panel);
    oceanGrad.addColorStop(1, theme.line);
  } else {
    oceanGrad.addColorStop(0, theme.panel);
    oceanGrad.addColorStop(0.5, theme.bg);
    oceanGrad.addColorStop(1, theme.panel);
  }
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle latitude / longitude telemetry graticule
  ctx.strokeStyle = isLight ? theme.muted : theme.line;
  ctx.globalAlpha = isLight ? 0.28 : 0.36;
  ctx.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 15) {
    const x = ((lon + 180) / 360) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = ((90 - lat) / 180) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Tiny 8x8 dot-matrix pattern tile (replaces slow nested fillRect + clip loops)
  const dotTile = document.createElement("canvas");
  dotTile.width = 8;
  dotTile.height = 8;
  const dCtx = dotTile.getContext("2d")!;
  dCtx.fillStyle = theme.accent;
  dCtx.globalAlpha = isLight ? 0.22 : 0.24;
  dCtx.fillRect(3, 3, 2, 2);
  const dotPattern = ctx.createPattern(dotTile, "repeat");

  // Single-pass path across all 241 Natural Earth 1:50m countries & territories
  ctx.globalAlpha = 1;
  ctx.beginPath();
  for (const country of WORLD_COUNTRY_POLYGONS) {
    for (const ring of country.rings) {
      if (ring.length < 3) continue;
      for (let i = 0; i < ring.length; i++) {
        const [lon, lat] = ring[i];
        const x = ((lon + 180) / 360) * w;
        const y = ((90 - lat) / 180) * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
  }

  ctx.fillStyle = isLight ? theme.bg : theme.panel;
  ctx.fill();
  if (dotPattern) {
    ctx.fillStyle = dotPattern;
    ctx.fill();
  }

  ctx.lineWidth = 0.8;
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = isLight ? 0.34 : 0.28;
  ctx.stroke();
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function EarthGraphCanvas({
  theme,
  graph,
  selectedNodeId,
  onSelectNodeId,
  quarantinedNodeIds = [],
  selectedArcId,
  onSelectArcId,
  expanded = false,
  compact = false,
  title,
  onToggleExpand,
}: {
  theme: Theme;
  graph: GeoGraphData;
  selectedNodeId?: string | null;
  onSelectNodeId?: (nodeId: string) => void;
  quarantinedNodeIds?: string[];
  selectedArcId?: string | null;
  onSelectArcId?: (arcId: string | null) => void;
  expanded?: boolean;
  compact?: boolean;
  title?: string;
  onToggleExpand?: () => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<GraphMode>("globe");
  const [layerFilter, setLayerFilter] = useState<ArcLayerFilter>("all");
  const [autoSpin, setAutoSpin] = useState(true);
  const [autoTour, setAutoTour] = useState(false);
  const [dockOpen, setDockOpen] = useState(!compact);
  const [contextLost, setContextLost] = useState(false);
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(
    () => graph.nodes[0]?.id ?? null
  );
  const [internalSelectedArcId, setInternalSelectedArcId] = useState<string | null>(null);

  const effectiveSelectedId =
    selectedNodeId !== undefined ? selectedNodeId : internalSelectedId;
  const effectiveSelectedArcId =
    selectedArcId !== undefined ? selectedArcId : internalSelectedArcId;
  const selectedNode =
    graph.nodes.find((n) => n.id === effectiveSelectedId) ?? graph.nodes[0] ?? null;
  const selectedArc =
    graph.arcs.find((a) => a.id === effectiveSelectedArcId) ?? null;

  // Refs synced into the live Three.js engine without tearing down the WebGLRenderer
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const graphRef = useRef(graph);
  graphRef.current = graph;
  const quarantinedRef = useRef<string[]>(quarantinedNodeIds);
  quarantinedRef.current = quarantinedNodeIds;
  const layerFilterRef = useRef<ArcLayerFilter>(layerFilter);
  layerFilterRef.current = layerFilter;
  const selectedArcIdRef = useRef<string | null>(effectiveSelectedArcId);
  selectedArcIdRef.current = effectiveSelectedArcId;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;
  const autoTourRef = useRef(autoTour);
  autoTourRef.current = autoTour;

  const selectCallbackRef = useRef((node: GeoNode) => {
    setInternalSelectedId(node.id);
    setInternalSelectedArcId(null);
    onSelectNodeId?.(node.id);
    onSelectArcId?.(null);
  });
  selectCallbackRef.current = (node: GeoNode) => {
    setInternalSelectedId(node.id);
    setInternalSelectedArcId(null);
    onSelectNodeId?.(node.id);
    onSelectArcId?.(null);
  };

  const selectArcCallbackRef = useRef((arc: GeoArc) => {
    setInternalSelectedArcId(arc.id);
    onSelectArcId?.(arc.id);
  });
  selectArcCallbackRef.current = (arc: GeoArc) => {
    setInternalSelectedArcId(arc.id);
    onSelectArcId?.(arc.id);
  };

  const sceneRefs = useRef<{
    applyThemeMaterials?: (t: Theme) => void;
    rebuildGraph?: (g: GeoGraphData, t: Theme) => void;
    focusNode?: (n: GeoNode) => void;
    resetView?: () => void;
    setModeVisual?: (m: GraphMode) => void;
    lockReticle?: (n: GeoNode, t: Theme) => void;
  }>({});

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 240);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
      alpha: false,
      preserveDrawingBuffer: isSoftwareGl,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(themeRef.current.bg);
    scene.fog = new THREE.FogExp2(themeRef.current.bg, 0.048);

    let envTex: THREE.Texture | null = null;
    if (!isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();
    }

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(3.35, 2.1, 4.25);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 7.6;

    const camStartPos = new THREE.Vector3();
    const camTargetPos = new THREE.Vector3();
    const camDirA = new THREE.Vector3();
    const camDirB = new THREE.Vector3();

    let lastInteractMs = 0;
    let flyActive = false;
    let flyProgress = 0;
    let tourIndex = 0;
    let lastTourMs = performance.now();

    controls.addEventListener("start", () => {
      flyActive = false;
      lastInteractMs = performance.now();
    });

    // Studio 3-point lighting rig
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(6, 5, 5);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x1a1f28, 0.9);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(themeRef.current.accent, 1.45);
    rimLight.position.set(-5, -2, -5);
    scene.add(rimLight);

    // Master rotating world assembly
    const globeAssembly = new THREE.Group();
    scene.add(globeAssembly);

    // 1. Earth Core Mesh
    const initialTex = createProceduralEarthTexture(themeRef.current);
    initialTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const earthMat = new THREE.MeshPhysicalMaterial({
      map: initialTex,
      roughness: 0.56,
      metalness: 0.18,
      clearcoat: 0.35,
      clearcoatRoughness: 0.4,
    });
    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 48);
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    globeAssembly.add(earthMesh);

    // 1b. Exact Natural Earth 1:50m 3D Coastlines & International Country Borders
    const coastGeo = new THREE.BufferGeometry();
    coastGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(WORLD_COASTLINE_SEGMENTS, 3)
    );
    const coastMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(themeRef.current.accent),
      transparent: true,
      opacity: themeRef.current.kind === "light" ? 0.82 : 0.78,
    });
    const coastLines = new THREE.LineSegments(coastGeo, coastMat);
    coastLines.scale.setScalar(GLOBE_RADIUS * 1.003);
    globeAssembly.add(coastLines);

    const borderGeo = new THREE.BufferGeometry();
    borderGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(WORLD_BORDER_SEGMENTS, 3)
    );
    const borderMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(themeRef.current.ink),
      transparent: true,
      opacity: themeRef.current.kind === "light" ? 0.56 : 0.48,
    });
    const borderLines = new THREE.LineSegments(borderGeo, borderMat);
    borderLines.scale.setScalar(GLOBE_RADIUS * 1.0045);
    globeAssembly.add(borderLines);

    // 2. Atmospheric Fresnel Rim Halo Shader
    const atmosMat = new THREE.ShaderMaterial({
      uniforms: {
        uAccent: { value: new THREE.Color(themeRef.current.accent) },
        uOk: { value: new THREE.Color(themeRef.current.ok) },
        uRimAlpha: { value: themeRef.current.kind === "light" ? 0.34 : 0.58 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uAccent;
        uniform vec3 uOk;
        uniform float uRimAlpha;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 viewDir = normalize(vViewPos);
          float rim = 1.0 - max(0.0, dot(viewDir, vNormal));
          float glow = pow(rim, 2.8);
          vec3 col = mix(uOk, uAccent, smoothstep(0.2, 0.9, rim));
          gl_FragColor = vec4(col, glow * uRimAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: themeRef.current.kind === "light" ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
    const atmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.055, 48, 36);
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    globeAssembly.add(atmosMesh);

    // 3. Orbital Telemetry Gimbal Rings
    const ringMatA = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(themeRef.current.accent),
      metalness: 0.88,
      roughness: 0.22,
      transparent: true,
      opacity: 0.52,
    });
    const ringMatB = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(themeRef.current.ok),
      metalness: 0.72,
      roughness: 0.35,
      transparent: true,
      opacity: 0.38,
    });
    const orbitalRingA = new THREE.Mesh(
      new THREE.TorusGeometry(GLOBE_RADIUS * 1.24, 0.008, 12, 128),
      ringMatA
    );
    orbitalRingA.rotation.set(Math.PI * 0.38, 0.2, 0);
    globeAssembly.add(orbitalRingA);

    const orbitalRingB = new THREE.Mesh(
      new THREE.TorusGeometry(GLOBE_RADIUS * 1.34, 0.006, 12, 128),
      ringMatB
    );
    orbitalRingB.rotation.set(-Math.PI * 0.28, 0.65, 0.2);
    globeAssembly.add(orbitalRingB);

    // 4. Instanced Starfield
    const starCount = 220;
    const starGeo = new THREE.OctahedronGeometry(0.022, 0);
    const starMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(themeRef.current.muted),
      transparent: true,
      opacity: 0.55,
    });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    for (let i = 0; i < starCount; i++) {
      const r = 7.5 + (i % 7) * 1.2;
      const theta = i * 2.39996;
      const y = ((i / starCount) * 2 - 1) * 0.92;
      const rad = Math.sqrt(Math.max(0.01, 1 - y * y));
      _vA.set(rad * Math.cos(theta) * r, y * r, rad * Math.sin(theta) * r);
      const scale = 0.55 + (i % 5) * 0.22;
      _mat4.makeScale(scale, scale, scale);
      _mat4.setPosition(_vA);
      stars.setMatrixAt(i, _mat4);
    }
    stars.instanceMatrix.needsUpdate = true;
    stars.computeBoundingSphere();
    scene.add(stars);

    // 5. Converging Target Lock-On Reticle Assembly (attached to globeAssembly)
    const reticleGroup = new THREE.Group();
    const reticleOuterMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(themeRef.current.accent),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const reticleInnerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(themeRef.current.ink),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const reticleOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.115, 0.132, 32, 1, 0, Math.PI * 1.45),
      reticleOuterMat
    );
    reticleOuter.rotation.x = -Math.PI / 2;

    const reticleInner = new THREE.Mesh(
      new THREE.RingGeometry(0.072, 0.084, 24, 1, Math.PI * 0.25, Math.PI * 1.35),
      reticleInnerMat
    );
    reticleInner.rotation.x = -Math.PI / 2;
    reticleInner.position.y = 0.015;

    reticleGroup.add(reticleOuter);
    reticleGroup.add(reticleInner);
    globeAssembly.add(reticleGroup);

    let reticleAcquireProgress = 0;

    // Dynamic Graph Layers
    const beaconsGroup = new THREE.Group();
    const arcsGroup = new THREE.Group();
    globeAssembly.add(beaconsGroup);
    globeAssembly.add(arcsGroup);

    const clickableTargets: THREE.Object3D[] = [];
    const packetEntries: Array<{
      curve: THREE.QuadraticBezierCurve3;
      mesh: THREE.Mesh;
      offset: number;
      speed: number;
    }> = [];

    function statusColor(status: GeoNode["status"], t: Theme): string {
      if (status === "established") return t.ok;
      if (status === "disputed") return t.danger;
      if (status === "unexecuted") return t.muted;
      return t.accent;
    }

    function clearGroup(group: THREE.Group) {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        child.traverse((obj) => {
          if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else if (mat) mat.dispose();
        });
      }
    }

    function lockReticle(node: GeoNode, t: Theme) {
      const [px, py, pz] = latLonToXYZ(node.lat, node.lon, GLOBE_RADIUS + 0.025);
      _vB.set(px, py, pz);
      reticleGroup.position.copy(_vB);
      _vB.normalize();
      _quat.setFromUnitVectors(_up, _vB);
      reticleGroup.quaternion.copy(_quat);
      reticleOuterMat.color.set(statusColor(node.status, t));
      reticleInnerMat.color.set(t.ink);
      reticleAcquireProgress = 0;
    }

    function rebuildGraph(g: GeoGraphData, t: Theme) {
      clearGroup(beaconsGroup);
      clearGroup(arcsGroup);
      clickableTargets.length = 0;
      packetEntries.length = 0;

      const qSet = new Set(quarantinedRef.current);
      const activeLayer = layerFilterRef.current;
      const activeArcId = selectedArcIdRef.current;
      const nodePosMap = new Map<string, THREE.Vector3>();

      for (const node of g.nodes) {
        const isQuarantined = qSet.has(node.id);
        const [px, py, pz] = latLonToXYZ(node.lat, node.lon, GLOBE_RADIUS);
        const pos = new THREE.Vector3(px, py, pz);
        nodePosMap.set(node.id, pos);

        const beacon = new THREE.Group();
        beacon.position.copy(pos);
        _vB.copy(pos).normalize();
        _quat.setFromUnitVectors(_up, _vB);
        beacon.quaternion.copy(_quat);

        const col = new THREE.Color(isQuarantined ? t.muted : statusColor(node.status, t));

        const baseMesh = new THREE.Mesh(
          new THREE.RingGeometry(0.032, 0.052, 24),
          new THREE.MeshBasicMaterial({
            color: col,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: isQuarantined ? 0.35 : 0.85,
          })
        );
        baseMesh.rotation.x = -Math.PI / 2;
        baseMesh.position.y = 0.006;
        beacon.add(baseMesh);

        const mastHeight = isQuarantined ? 0.08 : node.kind === "core" ? 0.22 : 0.14;
        const mastMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.006, 0.009, mastHeight, 8),
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(isQuarantined ? t.muted : t.ink),
            metalness: 0.8,
            roughness: 0.25,
            transparent: isQuarantined,
            opacity: isQuarantined ? 0.45 : 1,
          })
        );
        mastMesh.position.y = mastHeight / 2;
        beacon.add(mastMesh);

        const coreSize = node.kind === "core" ? 0.048 : 0.034;
        const coreMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(coreSize, 0),
          new THREE.MeshPhysicalMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: isQuarantined ? 0.12 : 0.55,
            metalness: 0.2,
            roughness: 0.15,
            clearcoat: 1,
            transparent: isQuarantined,
            opacity: isQuarantined ? 0.45 : 1,
          })
        );
        coreMesh.position.y = mastHeight + coreSize * 0.7;
        coreMesh.userData.geoNode = node;
        coreMesh.layers.enable(1);
        beacon.add(coreMesh);
        clickableTargets.push(coreMesh);

        beaconsGroup.add(beacon);
      }

      g.arcs.forEach((arc, idx) => {
        if (activeLayer !== "all" && arc.kind !== activeLayer) return;
        const start = nodePosMap.get(arc.fromId);
        const end = nodePosMap.get(arc.toId);
        if (!start || !end) return;

        const touchesQuarantined = qSet.has(arc.fromId) || qSet.has(arc.toId);
        const isSelectedArc = activeArcId === arc.id;

        const dist = start.distanceTo(end);
        _mid.copy(start).add(end).multiplyScalar(0.5);
        _mid.normalize().multiplyScalar(GLOBE_RADIUS + 0.22 + dist * 0.24);

        const curve = new THREE.QuadraticBezierCurve3(
          start.clone().multiplyScalar(1.01),
          _mid.clone(),
          end.clone().multiplyScalar(1.01)
        );

        const arcHex = touchesQuarantined
          ? t.muted
          : arc.kind === "contradiction"
            ? t.danger
            : arc.kind === "sync"
              ? t.accent
              : t.ok;

        const tubeRadius = isSelectedArc ? 0.017 : 0.009;
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 36, tubeRadius, 6, false),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(arcHex),
            transparent: true,
            opacity: touchesQuarantined
              ? 0.22
              : isSelectedArc
                ? 0.98
                : arc.kind === "contradiction"
                  ? 0.88
                  : 0.74,
          })
        );
        tube.userData.geoArc = arc;
        tube.layers.enable(1);
        arcsGroup.add(tube);
        clickableTargets.push(tube);

        if (!touchesQuarantined) {
          const packet = new THREE.Mesh(
            new THREE.SphereGeometry(isSelectedArc ? 0.032 : 0.024, 10, 10),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(t.ink) })
          );
          arcsGroup.add(packet);
          packetEntries.push({
            curve,
            mesh: packet,
            offset: (idx * 0.21) % 1,
            speed: 0.24 + (idx % 3) * 0.07,
          });
        }
      });

      const currentTarget =
        g.nodes.find((n) => n.id === effectiveSelectedId) ?? g.nodes[0];
      if (currentTarget) {
        lockReticle(currentTarget, t);
      }
    }

    function applyThemeMaterials(t: Theme) {
      scene.background = new THREE.Color(t.bg);
      scene.fog = new THREE.FogExp2(t.bg, 0.048);
      renderer.toneMappingExposure = t.kind === "light" ? 0.88 : 1.12;
      rimLight.color.set(t.accent);

      const oldTex = earthMat.map;
      const nextTex = createProceduralEarthTexture(t);
      nextTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      earthMat.map = nextTex;
      earthMat.needsUpdate = true;
      oldTex?.dispose();

      atmosMat.uniforms.uAccent.value.set(t.accent);
      atmosMat.uniforms.uOk.value.set(t.ok);
      atmosMat.uniforms.uRimAlpha.value = t.kind === "light" ? 0.34 : 0.58;
      atmosMat.blending = t.kind === "light" ? THREE.NormalBlending : THREE.AdditiveBlending;
      atmosMat.needsUpdate = true;
      coastMat.color.set(t.accent);
      coastMat.opacity = t.kind === "light" ? 0.82 : 0.78;
      borderMat.color.set(t.ink);
      borderMat.opacity = t.kind === "light" ? 0.56 : 0.48;
      ringMatA.color.set(t.accent);
      ringMatB.color.set(t.ok);
      starMat.color.set(t.muted);

      rebuildGraph(graphRef.current, t);
    }

    function setModeVisual(m: GraphMode) {
      earthMesh.visible = m === "globe";
      coastLines.visible = m === "globe";
      borderLines.visible = m === "globe";
      atmosMesh.visible = m === "globe";
    }

    function focusNode(node: GeoNode) {
      const [nx, ny, nz] = latLonToXYZ(node.lat, node.lon, 4.2);
      camStartPos.copy(camera.position);
      camTargetPos.set(nx, ny, nz).applyEuler(globeAssembly.rotation);
      flyProgress = 0;
      flyActive = true;
      lockReticle(node, themeRef.current);
    }

    function resetView() {
      camStartPos.copy(camera.position);
      camTargetPos.set(3.35, 2.1, 4.25);
      flyProgress = 0;
      flyActive = true;
    }

    sceneRefs.current = {
      applyThemeMaterials,
      rebuildGraph,
      focusNode,
      resetView,
      setModeVisual,
      lockReticle,
    };

    rebuildGraph(graphRef.current, themeRef.current);
    setModeVisual(modeRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster on dedicated layer 1
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    function handlePointerDown(ev: PointerEvent) {
      lastInteractMs = performance.now();
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObjects(clickableTargets, false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const hitNode = hitObj.userData.geoNode as GeoNode | undefined;
        const hitArc = hitObj.userData.geoArc as GeoArc | undefined;
        if (hitNode) {
          selectCallbackRef.current(hitNode);
          focusNode(hitNode);
        } else if (hitArc) {
          selectArcCallbackRef.current(hitArc);
        }
      }
    }
    renderer.domElement.addEventListener("pointerdown", handlePointerDown);

    let frameId = 0;
    let disposed = false;

    const ro = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 240);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderer.render(scene, camera);
      }
    });
    ro.observe(container);

    const startTime = performance.now();
    let lastTime = startTime;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      // Auto-Tour cycling through regional nodes while respecting user pointer interaction
      if (
        autoTourRef.current &&
        graphRef.current.nodes.length > 1 &&
        now - lastInteractMs > 3200 &&
        now - lastTourMs > 3600
      ) {
        lastTourMs = now;
        tourIndex = (tourIndex + 1) % graphRef.current.nodes.length;
        const nextNode = graphRef.current.nodes[tourIndex];
        if (nextNode) {
          selectCallbackRef.current(nextNode);
          focusNode(nextNode);
        }
      }

      if (autoSpinRef.current && !flyActive && !autoTourRef.current) {
        globeAssembly.rotation.y += delta * 0.12;
      }

      orbitalRingA.rotation.z = elapsed * 0.16;
      orbitalRingB.rotation.z = -elapsed * 0.12;

      // Converging Target Lock-On Reticle animation
      reticleAcquireProgress = Math.min(1, reticleAcquireProgress + delta * 2.4);
      const easeOut = 1 - Math.pow(1 - reticleAcquireProgress, 3);
      const reticleScale = 1.75 - 0.75 * easeOut;
      reticleGroup.scale.set(reticleScale, reticleScale, reticleScale);
      reticleOuter.rotation.z = elapsed * 0.85;
      reticleInner.rotation.z = -elapsed * 1.25;

      // Update animated orbital packets along each geodesic curve
      for (const entry of packetEntries) {
        const t = (elapsed * entry.speed + entry.offset) % 1;
        entry.curve.getPointAt(t, _vA);
        entry.mesh.position.copy(_vA);
      }

      // Arc-Hop Camera Flight (lifts above globe horizon mid-flight before settling)
      if (flyActive) {
        flyProgress = Math.min(1, flyProgress + delta * 1.45);
        const s = flyProgress * flyProgress * (3 - 2 * flyProgress);
        camDirA.copy(camStartPos).normalize();
        camDirB.copy(camTargetPos).normalize();
        _vA.copy(camDirA).lerp(camDirB, s).normalize();
        const rA = camStartPos.length();
        const rB = camTargetPos.length();
        const hopLift = Math.sin(Math.PI * s) * 1.08;
        const r = THREE.MathUtils.lerp(rA, rB, s) + hopLift;
        camera.position.copy(_vA).multiplyScalar(r);
        if (flyProgress >= 1) {
          flyActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      controls.dispose();
      clearGroup(beaconsGroup);
      clearGroup(arcsGroup);
      earthGeo.dispose();
      earthMat.map?.dispose();
      earthMat.dispose();
      coastGeo.dispose();
      coastMat.dispose();
      borderGeo.dispose();
      borderMat.dispose();
      atmosGeo.dispose();
      atmosMat.dispose();
      orbitalRingA.geometry.dispose();
      ringMatA.dispose();
      orbitalRingB.geometry.dispose();
      ringMatB.dispose();
      reticleOuter.geometry.dispose();
      reticleOuterMat.dispose();
      reticleInner.geometry.dispose();
      reticleInnerMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      envTex?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, []);

  useEffect(() => {
    sceneRefs.current.applyThemeMaterials?.(theme);
  }, [theme]);

  useEffect(() => {
    sceneRefs.current.rebuildGraph?.(graph, themeRef.current);
  }, [graph, quarantinedNodeIds, layerFilter, effectiveSelectedArcId]);

  // Fly & lock reticle when an external panel (e.g. DivergenceReactor or Payload Inspector) selects a node
  useEffect(() => {
    if (!selectedNodeId) return;
    const target = graph.nodes.find((n) => n.id === selectedNodeId);
    if (target) {
      sceneRefs.current.focusNode?.(target);
    }
  }, [selectedNodeId, graph]);

  useEffect(() => {
    sceneRefs.current.setModeVisual?.(mode);
  }, [mode]);

  const visibleArcCount =
    layerFilter === "all"
      ? graph.arcs.length
      : graph.arcs.filter((a) => a.kind === layerFilter).length;

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-line bg-graphite shadow-2xl ${
        expanded ? "h-[560px]" : compact ? "h-[300px]" : "h-[410px]"
      }`}
    >
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D Earth and Provenance Graph"
      />

      {contextLost ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-graphite/95 p-6 text-center">
          <Globe2 className="h-8 w-8 text-amber" />
          <p className="text-xs font-semibold text-ink">3D WebGL context interrupted</p>
          <button
            type="button"
            onClick={() => sceneRefs.current.resetView?.()}
            className="rounded-lg bg-amber px-3 py-1.5 text-xs font-semibold text-onaccent"
          >
            Reset Viewport
          </button>
        </div>
      ) : null}

      {/* Minimal Top-Left Spec Header */}
      <div className="pointer-events-none absolute top-3 left-3 right-16 flex items-center">
        <div
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-lg border border-line px-3 py-1.5"
          style={{ backgroundColor: "color-mix(in oklab, var(--t-panel) 92%, transparent)" }}
        >
          <Globe2 className="h-3.5 w-3.5 shrink-0 text-amber" aria-hidden="true" />
          <span className="min-w-0 truncate text-xs font-semibold text-ink">
            {title ?? (mode === "globe" ? "3D Earth Intelligence" : "3D Provenance Graph")}
          </span>
          <span className="shrink-0 text-xs text-muted">·</span>
          <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-teal tabular-nums">
            {graph.nodes.length} nodes · {visibleArcCount} arcs
          </span>
          {quarantinedNodeIds.length > 0 ? (
            <>
              <span className="shrink-0 text-xs text-muted">·</span>
              <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-amber tabular-nums">
                {quarantinedNodeIds.length} muted
              </span>
            </>
          ) : null}
        </div>
      </div>

      {/* Top-Right Cinema Expand CTA */}
      {onToggleExpand ? (
        <button
          type="button"
          onClick={onToggleExpand}
          aria-label={expanded ? "Compact globe" : "Expand globe"}
          className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-amber"
          style={{ backgroundColor: "color-mix(in oklab, var(--t-panel) 92%, transparent)" }}
        >
          {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{expanded ? "Compact" : "Expand"}</span>
        </button>
      ) : null}

      {/* Unified Collapsible Bottom HUD Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1 rounded-t-md border border-b-0 border-line px-2.5 py-0.5 text-[10px] font-medium text-muted hover:text-ink"
          style={{ backgroundColor: "color-mix(in oklab, var(--t-panel) 94%, transparent)" }}
        >
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          <span>{dockOpen ? "Hide HUD" : "Show HUD"}</span>
        </button>

        {dockOpen ? (
          <div
            className="pointer-events-auto flex w-full max-w-[880px] flex-col gap-1.5 rounded-lg border border-line px-3.5 py-2 shadow-xl"
            style={{ backgroundColor: "color-mix(in oklab, var(--t-panel) 95%, transparent)" }}
          >
            {/* Row 1: Selected Arc or Node Readout (strictly truncated, zero overlap) */}
            <div className="flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden">
              {selectedArc ? (
                <>
                  <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-xs">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{
                        backgroundColor:
                          selectedArc.kind === "contradiction"
                            ? "var(--t-danger)"
                            : selectedArc.kind === "sync"
                              ? "var(--t-accent)"
                              : "var(--t-ok)",
                      }}
                    />
                    <span className="shrink-0 truncate font-semibold text-ink">
                      {selectedArc.fromId.replace("node-", "")} →{" "}
                      {selectedArc.toId.replace("node-", "")}
                    </span>
                    <span className="hidden min-w-0 flex-1 truncate text-[11px] text-muted sm:inline">
                      {selectedArc.label}
                    </span>
                  </div>
                  <span className="shrink-0 whitespace-nowrap font-mono text-[10px] capitalize text-muted">
                    {selectedArc.kind}
                  </span>
                </>
              ) : selectedNode ? (
                <>
                  <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-xs">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{
                        backgroundColor: quarantinedNodeIds.includes(selectedNode.id)
                          ? "var(--t-muted)"
                          : selectedNode.status === "unexecuted"
                            ? "var(--t-muted)"
                            : selectedNode.status === "established"
                              ? "var(--t-ok)"
                              : selectedNode.status === "disputed"
                                ? "var(--t-danger)"
                                : "var(--t-accent)",
                      }}
                    />
                    <span className="shrink-0 max-w-[46%] truncate font-semibold text-ink">
                      {selectedNode.label}
                    </span>
                    <span className="hidden min-w-0 flex-1 truncate text-[11px] text-muted sm:inline">
                      {selectedNode.detail}
                    </span>
                  </div>
                  <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-muted tabular-nums">
                    {selectedNode.region} · {selectedNode.confidenceScore}%
                    {quarantinedNodeIds.includes(selectedNode.id) ? " · muted" : ""}
                  </span>
                </>
              ) : (
                <span className="truncate text-xs text-muted">
                  Click any orbital beacon or flight arc to inspect
                </span>
              )}
            </div>

            {/* Row 2: Layer Filters + Camera Controls */}
            <div className="flex w-full flex-wrap items-center justify-between gap-1.5 border-t border-line/60 pt-1.5">
              <div className="flex items-center rounded border border-line bg-graphite p-0.5">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "contradiction", label: "Contradictions" },
                    { id: "corroboration", label: "Corroboration" },
                    { id: "sync", label: "Sync" },
                  ] as const
                ).map((layer) => (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setLayerFilter(layer.id)}
                    aria-pressed={layerFilter === layer.id}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                      layerFilter === layer.id
                        ? "bg-amber text-onaccent"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {layer.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center rounded border border-line bg-graphite p-0.5">
                  <button
                    type="button"
                    onClick={() => setMode("globe")}
                    aria-pressed={mode === "globe"}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                      mode === "globe" ? "bg-amber text-onaccent" : "text-muted hover:text-ink"
                    }`}
                  >
                    <Globe2 className="h-3 w-3" />
                    Earth
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("constellation")}
                    aria-pressed={mode === "constellation"}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                      mode === "constellation"
                        ? "bg-amber text-onaccent"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <Network className="h-3 w-3" />
                    Graph
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setAutoTour((v) => !v)}
                  aria-pressed={autoTour}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                    autoTour ? "border-amber text-amber" : "border-line text-muted hover:text-ink"
                  }`}
                >
                  <Compass className="h-3 w-3" />
                  {autoTour ? "Tour: On" : "Tour: Off"}
                </button>

                <button
                  type="button"
                  onClick={() => setAutoSpin((v) => !v)}
                  aria-pressed={autoSpin}
                  className={`rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                    autoSpin ? "border-teal text-teal" : "border-line text-muted hover:text-ink"
                  }`}
                >
                  {autoSpin ? "Orbit: Auto" : "Orbit: Manual"}
                </button>

                <button
                  type="button"
                  onClick={() => sceneRefs.current.resetView?.()}
                  aria-label="Reset camera"
                  className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-[11px] text-ink whitespace-nowrap hover:border-amber"
                >
                  <Crosshair className="h-3 w-3" />
                  Reset
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
