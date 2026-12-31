export const SOLEXA_ICON_PATH =
  "M878.613,236.028h-288.42c-64.835,0-131.121-5.976-194.862,11.6-74.397,20.513-141.255,77.559-157.01,169.326-6.963,40.558-2.981,83.75,11.997,121.21,11.298,28.26,28.587,52.713,48.775,72.886,19.56,19.541,44.527,31.138,60.854,54.746,20.916,30.247,27.276,74.946,12.949,110.515-14.987,37.21-45.522,62.343-72.34,87.059-15.9,14.653-32.612,28.327-49.979,40.826-26.512,19.076-13.408,60.756,19.253,60.756h487.801c103.683-.003,207.368-121.489,207.368-242.973V236.028h-86.387Z";

/**
 * Zoomed-in square frame icon from solexa.svg.
 * Uses currentColor so it automatically adapts to the active theme's accent or ink.
 */
export function SolexaIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="200 200 800 800"
      className={className}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={SOLEXA_ICON_PATH} />
    </svg>
  );
}

/**
 * Horizontal SVG Logo lockup (logomark + logotype) reactive to active theme tokens.
 */
export function SolexaLogoHorizontal({ className = "h-6 w-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 80"
      className={className}
      fill="none"
      role="img"
      aria-label="SOLEXA"
    >
      <g transform="translate(4 6) scale(0.085)">
        <g transform="translate(-200 -200)">
          <path d={SOLEXA_ICON_PATH} style={{ fill: "var(--t-accent)" }} />
        </g>
      </g>
      <text
        x="86"
        y="53"
        style={{
          fill: "var(--t-ink)",
          fontFamily: "var(--font-display)",
          fontWeight: 700,
          fontSize: "40px",
          letterSpacing: "0.14em",
        }}
      >
        SOLEXA
      </text>
    </svg>
  );
}

/**
 * Vertical SVG Logo lockup (logomark + logotype) reactive to active theme tokens.
 */
export function SolexaLogoVertical({ className = "h-24 w-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 156"
      className={className}
      fill="none"
      role="img"
      aria-label="SOLEXA"
    >
      <g transform="translate(66 8) scale(0.11)">
        <g transform="translate(-200 -200)">
          <path d={SOLEXA_ICON_PATH} style={{ fill: "var(--t-accent)" }} />
        </g>
      </g>
      <text
        x="110"
        y="138"
        textAnchor="middle"
        style={{
          fill: "var(--t-ink)",
          fontFamily: "var(--font-display)",
          fontWeight: 700,
          fontSize: "28px",
          letterSpacing: "0.16em",
        }}
      >
        SOLEXA
      </text>
    </svg>
  );
}
