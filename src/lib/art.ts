// Shared pieces for rendering elevation data as line art: the elevation grid
// type, bilinear sampling and the SVG wrapper with the line/background style.
// No runtime imports, so it runs in the browser and in Node (the hero script).

export interface DemGrid {
  /** Samples per row. */
  width: number;
  /** Number of rows. Row 0 is the top (north) edge. */
  height: number;
  /** Elevation in meters, row-major. */
  data: Float32Array;
  /** Ground distance between neighbouring samples. */
  metersPerPixel: number;
}

/** Line and background style shared by every renderer. */
export interface ArtOptions {
  /** Stroke color, e.g. "#ffffff". */
  lineColor: string;
  /** Line opacity, 0–1. Defaults to 1. */
  lineOpacity?: number;
  /** Background color, or "transparent". */
  background: string;
  /** Background opacity, 0–1. Defaults to 1; 0 leaves the background out. */
  backgroundOpacity?: number;
  /** Stroke width; renderers default it to a value proportional to the output width. */
  strokeWidth?: number;
}

/** Clamp ocean floor so coastlines read as flat water. */
const MIN_ELEVATION = -100;

const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

function safeColor(value: string, fallback: string): string {
  return value === "transparent" || HEX_COLOR.test(value) ? value : fallback;
}

export function sample(dem: DemGrid, x: number, y: number): number {
  const x0 = Math.max(0, Math.min(dem.width - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(dem.height - 1, Math.floor(y)));
  const x1 = Math.min(dem.width - 1, x0 + 1);
  const y1 = Math.min(dem.height - 1, y0 + 1);
  const fx = Math.max(0, Math.min(1, x - x0));
  const fy = Math.max(0, Math.min(1, y - y0));
  const d = dem.data;
  const w = dem.width;
  const top = d[y0 * w + x0] * (1 - fx) + d[y0 * w + x1] * fx;
  const bottom = d[y1 * w + x0] * (1 - fx) + d[y1 * w + x1] * fx;
  return Math.max(MIN_ELEVATION, top * (1 - fy) + bottom * fy);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const clamp01 = (n: number | undefined) => Math.min(1, Math.max(0, n ?? 1));

/**
 * Wrap path elements in an SVG with the background and line style applied.
 */
export function wrapSvg(
  width: number,
  height: number,
  style: Pick<ArtOptions, "lineColor" | "lineOpacity" | "background" | "backgroundOpacity"> & { strokeWidth: number },
  paths: string,
): string {
  const lineColor = safeColor(style.lineColor, "#ffffff");
  const background = safeColor(style.background, "#000000");
  const lineOpacity = clamp01(style.lineOpacity);
  const backgroundOpacity = clamp01(style.backgroundOpacity);
  const opacityAttr = (name: string, value: number) => (value < 1 ? ` ${name}="${r2(value)}"` : "");
  const bgRect =
    background === "transparent" || backgroundOpacity === 0
      ? ""
      : `<rect width="100%" height="100%" fill="${background}"${opacityAttr("fill-opacity", backgroundOpacity)}/>`;

  // Opacity is on the group so overlapping strokes don't build up darker spots.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${r1(width)}" height="${r1(height)}" viewBox="0 0 ${r1(width)} ${r1(height)}">` +
    bgRect +
    `<g fill="none" stroke="${lineColor}" stroke-width="${r1(style.strokeWidth)}" stroke-linejoin="round" stroke-linecap="round"${opacityAttr("opacity", lineOpacity)}>` +
    paths +
    `</g></svg>`
  );
}
