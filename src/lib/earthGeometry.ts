/**
 * Shared spherical coordinate math and full Natural Earth 1:50m world country
 * geometry (241 countries & territories) used across SOLEXA's 3D Earth Globe
 * on Desktop (Three.js WebGL) and Mobile (Canvas 3D projection).
 */

import * as topojson from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import countries50mRaw from "world-atlas/countries-50m.json";

export function latLonToXYZ(
  latDeg: number,
  lonDeg: number,
  radius: number
): [number, number, number] {
  const phi = ((90 - latDeg) * Math.PI) / 180;
  const theta = ((lonDeg + 180) * Math.PI) / 180;
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return [x, y, z];
}

export interface CountryPolygon2D {
  name: string;
  rings: Array<Array<[number, number]>>;
}

function normalizeAntimeridianRing(coords: number[][]): Array<[number, number]> {
  if (coords.length === 0) return [];
  const out: Array<[number, number]> = [];
  let prevLon = coords[0][0];
  out.push([prevLon, coords[0][1]]);
  for (let i = 1; i < coords.length; i++) {
    let lon = coords[i][0];
    const lat = coords[i][1];
    if (lon - prevLon > 180) {
      lon -= 360;
    } else if (prevLon - lon > 180) {
      lon += 360;
    }
    if (lon < -180 && prevLon < -170) lon = -180;
    if (lon > 180 && prevLon > 170) lon = 180;
    out.push([lon, lat]);
    prevLon = lon;
  }
  return out;
}

function simplifyCoords(coords: number[][], minDeg: number): number[][] {
  if (coords.length <= 3) return coords;
  const out: number[][] = [coords[0]];
  let last = coords[0];
  const minSq = minDeg * minDeg;
  for (let i = 1; i < coords.length - 1; i++) {
    const dx = coords[i][0] - last[0];
    const dy = coords[i][1] - last[1];
    if (dx * dx + dy * dy >= minSq) {
      out.push(coords[i]);
      last = coords[i];
    }
  }
  out.push(coords[coords.length - 1]);
  return out;
}

function buildLineSegmentsBuffer(lines: number[][][], minDeg: number): Float32Array {
  const simplified = lines.map((line) => simplifyCoords(line, minDeg));
  let segCount = 0;
  for (const line of simplified) {
    if (line.length >= 2) segCount += line.length - 1;
  }
  const arr = new Float32Array(segCount * 6);
  let offset = 0;
  for (const line of simplified) {
    if (line.length < 2) continue;
    let [px, py, pz] = latLonToXYZ(line[0][1], line[0][0], 1);
    for (let i = 1; i < line.length; i++) {
      const [nx, ny, nz] = latLonToXYZ(line[i][1], line[i][0], 1);
      arr[offset++] = px;
      arr[offset++] = py;
      arr[offset++] = pz;
      arr[offset++] = nx;
      arr[offset++] = ny;
      arr[offset++] = nz;
      px = nx;
      py = ny;
      pz = nz;
    }
  }
  return arr;
}

function buildUnitPolylines(lines: number[][][], minDeg: number): Float32Array[] {
  const result: Float32Array[] = [];
  for (const raw of lines) {
    const simplified = simplifyCoords(raw, minDeg);
    if (simplified.length < 2) continue;
    const buf = new Float32Array(simplified.length * 3);
    for (let i = 0; i < simplified.length; i++) {
      const [x, y, z] = latLonToXYZ(simplified[i][1], simplified[i][0], 1);
      buf[i * 3] = x;
      buf[i * 3 + 1] = y;
      buf[i * 3 + 2] = z;
    }
    result.push(buf);
  }
  return result;
}

interface BuiltEarthAtlas {
  countryPolygons: CountryPolygon2D[];
  coastlineSegments: Float32Array;
  borderSegments: Float32Array;
  mobileCoastlinePolylines: Float32Array[];
  mobileBorderPolylines: Float32Array[];
  mobileLandPolylines: Float32Array[];
}

function buildEarthAtlas(): BuiltEarthAtlas {
  const topology = countries50mRaw as unknown as Topology;
  const countriesObj = topology.objects.countries as unknown as GeometryCollection<{
    name?: string;
  }>;

  const features = topojson.feature(topology, countriesObj);
  const coastlines = topojson.mesh(topology, countriesObj, (a, b) => a === b);
  const borders = topojson.mesh(topology, countriesObj, (a, b) => a !== b);

  const countryPolygons: CountryPolygon2D[] = [];
  const mobileLandRaw: number[][][] = [];

  for (const feat of features.features) {
    const geom = feat.geometry;
    if (!geom) continue;
    const polys =
      geom.type === "Polygon"
        ? [geom.coordinates]
        : geom.type === "MultiPolygon"
          ? geom.coordinates
          : [];
    const rings: Array<Array<[number, number]>> = [];
    for (const poly of polys) {
      if (poly.length === 0) continue;
      const outer = poly[0];
      if (outer.length < 3) continue;
      const simplifiedOuter = simplifyCoords(outer, 0.35);
      rings.push(normalizeAntimeridianRing(simplifiedOuter));
      if (outer.length >= 4) {
        mobileLandRaw.push(outer);
      }
    }
    if (rings.length > 0) {
      countryPolygons.push({
        name: feat.properties?.name ?? String(feat.id ?? "Territory"),
        rings,
      });
    }
  }

  return {
    countryPolygons,
    coastlineSegments: buildLineSegmentsBuffer(coastlines.coordinates, 0.28),
    borderSegments: buildLineSegmentsBuffer(borders.coordinates, 0.16),
    mobileCoastlinePolylines: buildUnitPolylines(coastlines.coordinates, 0.38),
    mobileBorderPolylines: buildUnitPolylines(borders.coordinates, 0.22),
    mobileLandPolylines: buildUnitPolylines(mobileLandRaw, 0.65),
  };
}

const ATLAS = buildEarthAtlas();

export const WORLD_COUNTRY_POLYGONS = ATLAS.countryPolygons;
export const WORLD_COASTLINE_SEGMENTS = ATLAS.coastlineSegments;
export const WORLD_BORDER_SEGMENTS = ATLAS.borderSegments;
export const MOBILE_COASTLINE_POLYLINES = ATLAS.mobileCoastlinePolylines;
export const MOBILE_BORDER_POLYLINES = ATLAS.mobileBorderPolylines;
export const MOBILE_LAND_POLYLINES = ATLAS.mobileLandPolylines;
