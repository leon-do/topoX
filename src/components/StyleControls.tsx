"use client";

import type { ArtStyle } from "@/lib/area";
import { CONTOUR_INTERVALS, levelCount } from "@/lib/contours";

// tabular-nums + nowrap keep labels from changing width as values change.
const label =
  "mb-1 block whitespace-nowrap text-[10px] uppercase tracking-[0.15em] text-muted tabular-nums sm:tracking-[0.25em]";
const field =
  "h-9 border border-line bg-ink px-2 text-sm text-paper focus:border-paper focus:outline-none";

const percent = (n: number) => `${Math.round(n * 100)}%`;

/** Spacing, Color and Background controls. */
export function StyleControls({
  style,
  onChange,
  range,
  autoInterval,
}: {
  style: ArtStyle;
  onChange: (style: ArtStyle) => void;
  /** Elevation range of the framed area, used to show how many lines each option gives. */
  range?: { min: number; max: number };
  /** Interval that "Auto" resolves to for the current area. */
  autoInterval?: number;
}) {
  const update = (patch: Partial<ArtStyle>) => onChange({ ...style, ...patch });
  const lines = (interval: number) => (range ? ` (${levelCount(range, interval)} lines)` : "");

  return (
    <div className="flex w-full flex-wrap items-end gap-x-4 gap-y-2 sm:w-auto sm:gap-x-5">
      {/* Phones: Spacing on its own row, Color and Background sharing the next. */}
      <div className="basis-full sm:basis-auto">
        <label htmlFor="spacing" className={label}>
          Spacing · elevation
        </label>
        <select
          id="spacing"
          className={`${field} w-full sm:w-auto`}
          value={String(style.interval)}
          onChange={(e) => update({ interval: e.target.value === "auto" ? "auto" : Number(e.target.value) })}
        >
          <option value="auto">Auto{autoInterval ? ` · ${autoInterval} m${lines(autoInterval)}` : ""}</option>
          {CONTOUR_INTERVALS.map((s) => (
            <option key={s} value={s}>
              {s} m{lines(s)}
            </option>
          ))}
        </select>
      </div>

      {/* Fixed widths from sm up: the panel is right-aligned there, so any change
          in width would shift the slider under the cursor while dragging. On
          phones the panel is full width and these split it evenly instead. */}
      <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
        <span className={label}>Color · {percent(style.lineOpacity)}</span>
        <div className="flex items-center gap-2">
          <input
            aria-label="Line color"
            type="color"
            value={style.lineColor}
            onChange={(e) => update({ lineColor: e.target.value })}
            className={`${field} w-12 cursor-pointer p-1`}
          />
          <input
            aria-label="Line opacity"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={style.lineOpacity}
            onChange={(e) => update({ lineOpacity: Number(e.target.value) })}
            className="block h-9 min-w-0 flex-1 accent-paper"
          />
        </div>
      </div>

      <div className="min-w-0 flex-1 sm:w-48 sm:flex-none">
        <span className={label}>
          Background ·{" "}
          {style.backgroundOpacity === 0 ? (
            <>
              {/* "Transparent" doesn't fit the narrow phone layout. */}
              <span className="hidden sm:inline">Transparent</span>
              <span className="sm:hidden">0%</span>
            </>
          ) : (
            percent(style.backgroundOpacity)
          )}
        </span>
        <div className="flex items-center gap-2">
          <input
            aria-label="Background color"
            type="color"
            value={style.background}
            onChange={(e) => update({ background: e.target.value })}
            className={`${field} w-12 cursor-pointer p-1`}
          />
          <input
            aria-label="Background opacity"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={style.backgroundOpacity}
            onChange={(e) => update({ backgroundOpacity: Number(e.target.value) })}
            className="block h-9 min-w-0 flex-1 accent-paper"
          />
        </div>
      </div>
    </div>
  );
}
