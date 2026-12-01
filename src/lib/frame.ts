// Geometry for the selection frame: a rectangle that can be moved, resized
// and rotated. All values here are in CSS pixels relative to the stage (the
// area the frame lives in); angles are degrees, clockwise.

import type { FrameRect } from "./area";

export interface PxFrame {
  cx: number;
  cy: number;
  w: number;
  h: number;
  angle: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Smallest the frame can be resized to. */
export const MIN_FRAME_PX = 48;
/** Rotation snaps to multiples of 45° when within this many degrees. */
const SNAP_DEGREES = 4;

const rad = (deg: number) => (deg * Math.PI) / 180;

function rotate(p: Point, deg: number): Point {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

export function toPx(f: FrameRect, stageW: number, stageH: number): PxFrame {
  return { cx: f.cx * stageW, cy: f.cy * stageH, w: f.w * stageW, h: f.h * stageH, angle: f.angle };
}

export function toFraction(f: PxFrame, stageW: number, stageH: number): FrameRect {
  return { cx: f.cx / stageW, cy: f.cy / stageH, w: f.w / stageW, h: f.h / stageH, angle: f.angle };
}

/** A point in frame-local coordinates (origin at the centre, unrotated). */
export function toLocal(f: PxFrame, p: Point): Point {
  return rotate({ x: p.x - f.cx, y: p.y - f.cy }, -f.angle);
}

/** Stage position of a frame-local point. */
export function fromLocal(f: PxFrame, p: Point): Point {
  const r = rotate(p, f.angle);
  return { x: f.cx + r.x, y: f.cy + r.y };
}

/** The frame's corners on the stage. */
export function corners(f: PxFrame) {
  const hw = f.w / 2;
  const hh = f.h / 2;
  return {
    topLeft: fromLocal(f, { x: -hw, y: -hh }),
    topRight: fromLocal(f, { x: hw, y: -hh }),
    bottomRight: fromLocal(f, { x: hw, y: hh }),
    bottomLeft: fromLocal(f, { x: -hw, y: hh }),
  };
}

/**
 * Resize by dragging a handle. `sx`/`sy` say which side the handle is on
 * (-1, 0 or 1 along the frame's own axes); the opposite side stays put.
 */
export function resize(start: PxFrame, sx: number, sy: number, pointer: Point): PxFrame {
  const local = toLocal(start, pointer);
  const anchor = { x: (-sx * start.w) / 2, y: (-sy * start.h) / 2 };
  const w = sx ? Math.max(MIN_FRAME_PX, sx * (local.x - anchor.x)) : start.w;
  const h = sy ? Math.max(MIN_FRAME_PX, sy * (local.y - anchor.y)) : start.h;
  const centre = fromLocal(start, {
    x: sx ? anchor.x + (sx * w) / 2 : 0,
    y: sy ? anchor.y + (sy * h) / 2 : 0,
  });
  return { ...start, cx: centre.x, cy: centre.y, w, h };
}

/** Rotate so the handle above the top edge points at `pointer`. */
export function rotateTo(start: PxFrame, pointer: Point): PxFrame {
  let angle = (Math.atan2(pointer.y - start.cy, pointer.x - start.cx) * 180) / Math.PI + 90;
  const nearest = Math.round(angle / 45) * 45;
  if (Math.abs(angle - nearest) < SNAP_DEGREES) angle = nearest;
  angle = ((((angle + 180) % 360) + 360) % 360) - 180; // keep in [-180, 180)
  return { ...start, angle: Math.round(angle * 10) / 10 };
}
