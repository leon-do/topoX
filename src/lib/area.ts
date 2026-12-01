"use client";

// State that must survive a reload or a trip back to the Landing page:
// the area picked on the map and the art style. Kept in sessionStorage.

import { useSyncExternalStore } from "react";
import type { Bounds } from "./geo";

function sessionStore<T>(key: string) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedValue: T | null = null;

  function read(): T | null {
    const raw = sessionStorage.getItem(key);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cachedValue = raw ? (JSON.parse(raw) as T) : null;
      } catch {
        cachedValue = null;
      }
    }
    return cachedValue;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return {
    get: (): T | null => (typeof window === "undefined" ? null : read()),
    set(value: T) {
      sessionStorage.setItem(key, JSON.stringify(value));
      listeners.forEach((l) => l());
    },
    /** Current value, or null if never set (and during SSR). */
    use: (): T | null => useSyncExternalStore(subscribe, read, () => null),
  };
}

/**
 * The selection frame on screen, relative to the area it can move in:
 * centre and size as fractions (0–1) of that area, angle in degrees clockwise.
 */
export interface FrameRect {
  cx: number;
  cy: number;
  w: number;
  h: number;
  angle: number;
}

/** Default frame: fills the available area, upright. */
export const DEFAULT_FRAME: FrameRect = { cx: 0.5, cy: 0.5, w: 1, h: 1, angle: 0 };

export interface Area {
  /** Bounding box of the selection frame (covers it even when rotated). */
  bounds: Bounds;
  /** Frame position, size and rotation. Missing in areas saved before frames could change. */
  frame?: FrameRect;
  /** Map view, so the Map page can restore exactly where the user was. */
  center: [number, number];
  zoom: number;
}

export interface ArtStyle {
  /** Elevation between contour lines in meters, or "auto". */
  interval: number | "auto";
  lineColor: string;
  /** 0–1 */
  lineOpacity: number;
  background: string;
  /** 0–1. 0 means a transparent background. */
  backgroundOpacity: number;
}

const areaStore = sessionStore<Area>("topogen:area");
const styleStore = sessionStore<ArtStyle>("topogen:style");

export const getArea = areaStore.get;
export const setArea = areaStore.set;
export const useArea = areaStore.use;

export const DEFAULT_STYLE: ArtStyle = {
  interval: "auto",
  lineColor: "#000000",
  lineOpacity: 1,
  background: "#14181b",
  // Fully transparent, so the map shows through the art.
  backgroundOpacity: 0,
};

export const setArtStyle = styleStore.set;

/** The saved style, with defaults filled in for fields it doesn't have. */
export function useArtStyle(): ArtStyle {
  const saved = styleStore.use();
  return saved ? { ...DEFAULT_STYLE, ...saved } : DEFAULT_STYLE;
}

/** Default view: Yosemite Valley. */
export const DEFAULT_VIEW: Pick<Area, "center" | "zoom"> = {
  center: [37.735, -119.585],
  zoom: 13,
};

/** Export caption settings. */
export interface CaptionSettings {
  enabled: boolean;
  /** Place name; text after the first comma goes on the caption's second line. */
  name: string;
}

const captionStore = sessionStore<CaptionSettings>("topogen:caption");
export const DEFAULT_CAPTION: CaptionSettings = { enabled: true, name: "" };
export const setCaption = captionStore.set;
export const getCaption = (): CaptionSettings => ({ ...DEFAULT_CAPTION, ...captionStore.get() });
export function useCaption(): CaptionSettings {
  const saved = captionStore.use();
  return saved ? { ...DEFAULT_CAPTION, ...saved } : DEFAULT_CAPTION;
}
