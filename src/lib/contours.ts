// Contour-line art: one line per elevation level, like the contours on a
// topographic map. Drawn map-aligned, so it lines up with the map it came from.

// The .ts extension lets scripts/make-hero.mts load this file directly with Node.
import { sample, wrapSvg, type ArtOptions, type DemGrid } from "./art.ts";

export interface ContourOptions
  extends Pick<ArtOptions, "lineColor" | "lineOpacity" | "background" | "backgroundOpacity" | "strokeWidth"> {
  /** Elevation difference between neighbouring contours, in meters. */
  intervalMeters: number;
  /** Every Nth contour (by elevation) is drawn thicker, like index contours on a map. 0 = off. */
  indexEvery?: number;
  /**
   * How stroke width and opacity change from the lowest contour to the
   * highest, as multipliers of `strokeWidth` and `lineOpacity`. Each contour
   * gets a value interpolated by its normalized elevation, so low ground
   * reads as fine, faint lines and high ground as bold, bright ones.
   */
  elevationRamp?: ElevationRamp;
  outputWidth: number;
  outputHeight: number;
}

export interface ElevationRamp {
  /** Stroke width multiplier at the lowest and highest contour. */
  width: [low: number, high: number];
  /** Opacity multiplier at the lowest and highest contour. */
  opacity: [low: number, high: number];
  /**
   * Curve for the opacity ramp: opacity follows t^opacityCurve. Above 1 keeps
   * more of the lower contours faint so the bright high ground stands out.
   */
  opacityCurve?: number;
}

/** Default ramp: thin and very faint at the bottom, about 2.5x thicker and fully opaque at the top. */
export const DEFAULT_RAMP: ElevationRamp = { width: [0.5, 1.3], opacity: [0.12, 1], opacityCurve: 1.6 };
/** Index contours are this much thicker than their neighbours. */
const INDEX_WIDTH = 1.7;

/** Contour intervals offered in the UI, in meters. */
export const CONTOUR_INTERVALS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
/** Most contour levels we will draw, to keep the SVG a sane size. */
export const MAX_LEVELS = 300;
/** Longest side of the grid we trace; bigger grids are resampled. */
const MAX_GRID = 512;

export function elevationRange(dem: DemGrid): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const v of dem.data) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return Number.isFinite(min) ? { min, max } : { min: 0, max: 0 };
}

/** Number of contour levels an interval gives, capped at MAX_LEVELS. */
export function levelCount(range: { min: number; max: number }, interval: number): number {
  const n = Math.floor(range.max / interval) - Math.ceil(range.min / interval) + 1;
  return Math.max(0, Math.min(MAX_LEVELS, n));
}

/** Interval that gives roughly `target` contours. */
export function defaultInterval(range: { min: number; max: number }, target = 25): number {
  const ideal = Math.max(1e-6, (range.max - range.min) / target);
  return CONTOUR_INTERVALS.reduce((best, s) =>
    Math.abs(Math.log(s / ideal)) < Math.abs(Math.log(best / ideal)) ? s : best,
  );
}

/** Resample to at most MAX_GRID on the long side, then smooth with a 3×3 box blur. */
function prepareGrid(dem: DemGrid) {
  const factor = Math.max(1, Math.max(dem.width, dem.height) / MAX_GRID);
  const w = Math.max(2, Math.round((dem.width - 1) / factor) + 1);
  const h = Math.max(2, Math.round((dem.height - 1) / factor) + 1);
  const raw = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      raw[y * w + x] = sample(dem, (x / (w - 1)) * (dem.width - 1), (y / (h - 1)) * (dem.height - 1));
    }
  }
  // The blur takes the stair-steps out of the elevation data so lines come out smooth.
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          sum += raw[yy * w + xx];
          n++;
        }
      }
      data[y * w + x] = sum / n;
    }
  }
  return { w, h, data };
}

/**
 * Trace one elevation level with marching squares and join the pieces into
 * polylines. Returns flat [x0, y0, x1, y1, ...] arrays in grid coordinates,
 * plus whether each line closes on itself.
 */
function traceLevel(w: number, h: number, data: Float32Array, level: number) {
  // Each crossing sits on a grid edge. Horizontal edge (x,y)-(x+1,y) has id
  // y*w+x; vertical edge (x,y)-(x,y+1) has id w*h + y*w+x.
  const vOff = w * h;
  const points = new Map<number, [number, number]>();
  const links = new Map<number, number[]>();

  const link = (e1: number, e2: number) => {
    let l = links.get(e1);
    if (!l) links.set(e1, (l = []));
    l.push(e2);
    l = links.get(e2);
    if (!l) links.set(e2, (l = []));
    l.push(e1);
  };

  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const a = data[y * w + x]; // top left
      const b = data[y * w + x + 1]; // top right
      const c = data[(y + 1) * w + x + 1]; // bottom right
      const d = data[(y + 1) * w + x]; // bottom left
      const code = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (c >= level ? 2 : 0) | (d >= level ? 1 : 0);
      if (code === 0 || code === 15) continue;

      const T = y * w + x;
      const B = (y + 1) * w + x;
      const L = vOff + y * w + x;
      const R = vOff + y * w + x + 1;
      const at = (edge: number) => {
        if (!points.has(edge)) {
          if (edge === T) points.set(edge, [x + (level - a) / (b - a), y]);
          else if (edge === B) points.set(edge, [x + (level - d) / (c - d), y + 1]);
          else if (edge === L) points.set(edge, [x, y + (level - a) / (d - a)]);
          else points.set(edge, [x + 1, y + (level - b) / (c - b)]);
        }
        return edge;
      };
      const seg = (e1: number, e2: number) => link(at(e1), at(e2));

      switch (code) {
        case 1: case 14: seg(L, B); break;
        case 2: case 13: seg(B, R); break;
        case 3: case 12: seg(L, R); break;
        case 4: case 11: seg(T, R); break;
        case 6: case 9: seg(T, B); break;
        case 7: case 8: seg(T, L); break;
        case 5: // b and d above; the cell centre decides which pairs connect
          if ((a + b + c + d) / 4 >= level) { seg(T, L); seg(B, R); }
          else { seg(T, R); seg(L, B); }
          break;
        case 10: // a and c above
          if ((a + b + c + d) / 4 >= level) { seg(T, R); seg(L, B); }
          else { seg(T, L); seg(B, R); }
          break;
      }
    }
  }

  // Join segments: open lines start at an edge with one link, loops anywhere.
  const visited = new Set<number>();
  const lines: { coords: number[]; closed: boolean }[] = [];
  const walk = (start: number) => {
    const coords: number[] = [];
    let prev = -1;
    let cur = start;
    let closed = false;
    for (;;) {
      visited.add(cur);
      const p = points.get(cur)!;
      coords.push(p[0], p[1]);
      const next = links.get(cur)!.find((e) => e !== prev && !visited.has(e));
      if (next === undefined) {
        closed = coords.length > 4 && links.get(cur)!.includes(start) && cur !== start;
        break;
      }
      prev = cur;
      cur = next;
    }
    lines.push({ coords, closed });
  };
  for (const [edge, l] of links) if (l.length === 1 && !visited.has(edge)) walk(edge);
  for (const edge of links.keys()) if (!visited.has(edge)) walk(edge);
  return lines;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const lerp = ([a, b]: [number, number], t: number) => a + (b - a) * t;

/**
 * Drop points that sit within `tolerance` px of the line through their
 * neighbours (Ramer–Douglas–Peucker). Contours carry many nearly collinear
 * points, so this cuts file size a lot without a visible change.
 */
function simplify(pts: number[], tolerance: number): number[] {
  const n = pts.length / 2;
  if (n < 3) return pts;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  const tol2 = tolerance * tolerance;
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = pts[a * 2], ay = pts[a * 2 + 1];
    const dx = pts[b * 2] - ax, dy = pts[b * 2 + 1] - ay;
    const len2 = dx * dx + dy * dy;
    let worst = -1;
    let worstD = tol2;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i * 2] - ax, py = pts[i * 2 + 1] - ay;
      // Squared distance to the segment (or to point a if the ends coincide).
      let d: number;
      if (len2 === 0) d = px * px + py * py;
      else {
        const cross = px * dy - py * dx;
        d = (cross * cross) / len2;
      }
      if (d > worstD) {
        worstD = d;
        worst = i;
      }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]);
  return out;
}

/** Render contour lines as an SVG that covers exactly the DEM's area. */
export function renderContourSvg(dem: DemGrid, options: ContourOptions): string {
  const width = options.outputWidth;
  const height = options.outputHeight;
  const strokeWidth = options.strokeWidth ?? Math.max(0.5, width / 900);
  const indexEvery = options.indexEvery ?? 5;
  const ramp = options.elevationRamp ?? DEFAULT_RAMP;
  const { w, h, data } = prepareGrid(dem);

  const range = elevationRange({ ...dem, width: w, height: h, data });
  let interval = options.intervalMeters;
  // Widen the interval rather than draw an unreadable number of lines.
  while (levelCount(range, interval) >= MAX_LEVELS) interval *= 2;

  const sx = width / (w - 1);
  const sy = height / (h - 1);
  const paths: string[] = [];
  const first = Math.ceil(range.min / interval);
  const last = Math.floor(range.max / interval);
  for (let k = first; k <= last; k++) {
    const level = k * interval;
    // Normalized elevation of this contour: 0 at the lowest, 1 at the highest.
    const t = last > first ? (k - first) / (last - first) : 1;
    let d = "";
    for (const { coords, closed } of traceLevel(w, h, data, level)) {
      if (coords.length < 4) continue;
      for (let i = 0; i < coords.length; i += 2) {
        coords[i] *= sx;
        coords[i + 1] *= sy;
      }
      const pts = simplify(coords, 0.3);
      d += `M${r1(pts[0])} ${r1(pts[1])}`;
      for (let i = 2; i < pts.length; i += 2) d += `L${r1(pts[i])} ${r1(pts[i + 1])}`;
      if (closed) d += "Z";
    }
    if (!d) continue;
    const isIndex = indexEvery > 0 && k % indexEvery === 0;
    const sw = strokeWidth * lerp(ramp.width, t) * (isIndex ? INDEX_WIDTH : 1);
    const opacity = Math.min(1, lerp(ramp.opacity, t ** (ramp.opacityCurve ?? 1)));
    // Overall line opacity still applies on top, via the group in wrapSvg.
    paths.push(
      `<path d="${d}" stroke-width="${r2(sw)}"${opacity < 1 ? ` stroke-opacity="${r2(opacity)}"` : ""}/>`,
    );
  }

  return wrapSvg(width, height, { ...options, strokeWidth }, paths.join(""));
}
