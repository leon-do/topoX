"use client";

import "leaflet/dist/leaflet.css";
import "react-before-after-slider-component/dist/build.css";
import L from "leaflet";
import Link from "next/link";
import BeforeAfterSlider from "react-before-after-slider-component";
import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent } from "react";
import {
  DEFAULT_FRAME,
  DEFAULT_VIEW,
  getArea,
  getCaption,
  setArea,
  setArtStyle,
  setCaption,
  useArtStyle,
  type FrameRect,
} from "@/lib/area";
import { defaultInterval, elevationRange, renderContourSvg } from "@/lib/contours";
import { loadDem, resampleToFrame, type LatLng, type PlacedDem } from "@/lib/dem";
import { corners, resize, rotateTo, toFraction, toLocal, toPx, type Point, type PxFrame } from "@/lib/frame";
import type { Bounds } from "@/lib/geo";
import { ExportModal } from "./ExportModal";
import { primaryButton } from "./buttons";
import { StyleControls } from "./StyleControls";

interface SearchResult {
  place_id: number;
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  boundingbox: [string, string, string, string]; // south, north, west, east
  address?: Record<string, string>;
}

/** Caption name for a search result, e.g. "Half Dome, California". */
function placeName(r: SearchResult): string {
  const name = r.name || r.display_name.split(",")[0];
  const a = r.address ?? {};
  const region = a.state || a.region || a.province || a.county || a.country;
  return region && region !== name ? `${name}, ${region}` : name;
}

/** What the selection frame currently covers. */
interface FrameView {
  key: string;
  /** Bounding box of the (possibly rotated) frame; elevation is loaded for this. */
  bounds: Bounds;
  corners: { topLeft: LatLng; topRight: LatLng; bottomLeft: LatLng };
  /** Frame size in CSS pixels; the art is rendered at this size. */
  width: number;
  height: number;
  /** Frame size on the ground. */
  widthMeters: number;
  heightMeters: number;
}

type DemState = { key: string; dem?: PlacedDem; error?: string };

/** Resize handles: which side of the frame each is on, along the frame's own axes. */
const HANDLES: { sx: number; sy: number; cursor: string }[] = [
  { sx: -1, sy: -1, cursor: "nwse-resize" },
  { sx: 0, sy: -1, cursor: "ns-resize" },
  { sx: 1, sy: -1, cursor: "nesw-resize" },
  { sx: 1, sy: 0, cursor: "ew-resize" },
  { sx: 1, sy: 1, cursor: "nwse-resize" },
  { sx: 0, sy: 1, cursor: "ns-resize" },
  { sx: -1, sy: 1, cursor: "nesw-resize" },
  { sx: -1, sy: 0, cursor: "ew-resize" },
];

/**
 * Home, search, the style panel and Export share one height so the toolbar
 * lines up: 76px from `sm` up (fits the style panel's label plus a 36px
 * control). On phones the style panel gets its own row, so the top row can
 * be a more compact 48px.
 */
const TOOLBAR_HEIGHT = "h-12 sm:h-19";
const TOOLBAR_SIZE = "size-12 sm:size-19";

type Drag = { kind: "resize"; sx: number; sy: number; start: PxFrame } | { kind: "rotate"; start: PxFrame };

function formatDistance(m: number) {
  return m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.round(m)} m`;
}

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export default function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  // The frame's shape, as fractions of the stage. Mirrored in a ref so map
  // event handlers (set up once) always see the latest value.
  const [frame, setFrameState] = useState<FrameRect>(() => getArea()?.frame ?? DEFAULT_FRAME);
  const frameStateRef = useRef(frame);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const dragRef = useRef<Drag | null>(null);
  const [editing, setEditing] = useState(false);

  const [view, setView] = useState<FrameView | null>(null);
  const [moving, setMoving] = useState(false);
  const [demState, setDemState] = useState<DemState>({ key: "" });
  const [slider, setSlider] = useState(50);
  const [exporting, setExporting] = useState(false);
  const style = useArtStyle();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  function setFrame(f: FrameRect) {
    frameStateRef.current = f;
    setFrameState(f);
  }

  /** Stage size and the frame in stage pixels, measured now. */
  function measure() {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return { rect, px: toPx(frameStateRef.current, rect.width, rect.height) };
  }

  /** Pointer position relative to the stage. */
  function stagePoint(e: { clientX: number; clientY: number }): Point | null {
    const rect = stageRef.current?.getBoundingClientRect();
    return rect ? { x: e.clientX - rect.left, y: e.clientY - rect.top } : null;
  }

  // Read the frame's position on the map, save it, and trigger a re-render of the art.
  function refreshView() {
    const map = mapRef.current;
    const container = containerRef.current;
    const m = measure();
    if (!map || !container || !m || m.px.w < 2 || m.px.h < 2) return;
    const c = container.getBoundingClientRect();
    const toLatLng = (p: Point) => {
      const ll = map.containerPointToLatLng([m.rect.left - c.left + p.x, m.rect.top - c.top + p.y]);
      return { lat: ll.lat, lng: ll.lng };
    };
    const k = corners(m.px);
    const tl = toLatLng(k.topLeft);
    const tr = toLatLng(k.topRight);
    const br = toLatLng(k.bottomRight);
    const bl = toLatLng(k.bottomLeft);
    const lats = [tl.lat, tr.lat, br.lat, bl.lat];
    const lngs = [tl.lng, tr.lng, br.lng, bl.lng];
    const bounds = {
      north: Math.max(...lats),
      south: Math.min(...lats),
      east: Math.max(...lngs),
      west: Math.min(...lngs),
    };
    const width = Math.round(m.px.w);
    const height = Math.round(m.px.h);
    const frameCorners = { topLeft: tl, topRight: tr, bottomLeft: bl };
    setView({
      key: JSON.stringify([frameCorners, width, height]),
      bounds,
      corners: frameCorners,
      width,
      height,
      widthMeters: map.distance(tl, tr),
      heightMeters: map.distance(tl, bl),
    });
    const center = map.getCenter();
    setArea({ bounds, frame: frameStateRef.current, center: [center.lat, center.lng], zoom: map.getZoom() });
  }

  useEffect(() => {
    const container = containerRef.current;
    const stageEl = stageRef.current;
    if (!container || !stageEl) return;
    const saved = getArea();
    const start = saved ?? DEFAULT_VIEW;

    const map = L.map(container, {
      zoomControl: false,
      worldCopyJump: true,
      minZoom: 3,
      maxZoom: 17,
    }).setView(start.center, start.zoom);
    L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
      maxZoom: 17,
      subdomains: "abc",
      // Black and white, so the colored line art stands out against the map.
      className: "grayscale",
      attribution:
        'Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Style &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
    }).addTo(map);

    mapRef.current = map;
    map.on("movestart", () => setMoving(true));
    map.on("moveend", () => {
      setMoving(false);
      refreshView();
    });
    // The stage changes size when the window resizes or the toolbar wraps.
    const observer = new ResizeObserver(() => {
      const rect = stageEl.getBoundingClientRect();
      setStage({ w: rect.width, h: rect.height });
      refreshView();
    });
    observer.observe(stageEl);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // Runs once; refreshView reads everything it needs from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load elevation data for the framed area.
  const boundsKey = view?.key ?? "";
  useEffect(() => {
    if (!view) return;
    let cancelled = false;
    loadDem(view.bounds).then(
      (dem) => !cancelled && setDemState({ key: view.key, dem }),
      (err: unknown) =>
        !cancelled && setDemState({ key: view.key, error: err instanceof Error ? err.message : String(err) }),
    );
    return () => {
      cancelled = true;
    };
    // boundsKey captures every change to the bounds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundsKey]);

  // Ignore results for a previous area while the new one loads.
  const placedDem = view && demState.key === view.key ? demState.dem : undefined;
  // Elevation on an upright grid matching the frame, however it's rotated.
  const dem = useMemo(
    () => (placedDem && view ? resampleToFrame(placedDem, view.corners) : undefined),
    // view.key changes whenever the corners do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [placedDem, view?.key],
  );
  const demError = view && demState.key === view.key ? demState.error : undefined;
  const range = useMemo(() => (dem ? elevationRange(dem) : undefined), [dem]);
  const autoInterval = range ? defaultInterval(range) : undefined;
  const interval = style.interval === "auto" ? autoInterval : style.interval;

  const svg = useMemo(() => {
    if (!dem || !view || !interval) return "";
    return renderContourSvg(dem, {
      lineColor: style.lineColor,
      lineOpacity: style.lineOpacity,
      background: style.background,
      backgroundOpacity: style.backgroundOpacity,
      intervalMeters: interval,
      outputWidth: view.width,
      outputHeight: view.height,
    });
  }, [dem, view, interval, style.lineColor, style.lineOpacity, style.background, style.backgroundOpacity]);

  // The slider takes its height from the first image, so use a transparent
  // image the size of the frame. The live map shows through it as the
  // "before"; the art is the clipped second image.
  const spacerUrl = view
    ? svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="${view.width}" height="${view.height}"/>`)
    : "";
  const artUrl = useMemo(() => (svg ? svgUrl(svg) : ""), [svg]);
  const busy = moving || editing;
  const showArt = Boolean(artUrl) && !busy;

  // Elevation data for the framed area is still downloading.
  const loading = Boolean(view) && !dem && !demError;
  const status = demError ? `Could not load elevation data: ${demError}` : loading ? "Loading…" : busy ? "Rendering…" : null;

  const px = toPx(frame, stage.w, stage.h);
  const isDefaultFrame = (Object.keys(DEFAULT_FRAME) as (keyof FrameRect)[]).every(
    (k) => Math.abs(frame[k] - DEFAULT_FRAME[k]) < 1e-6,
  );

  function dragSlider(e: PointerEvent<HTMLDivElement>) {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const m = measure();
    const p = stagePoint(e);
    if (!m || !p) return;
    // Measure along the frame's own x axis, which may be rotated.
    const x = toLocal(m.px, p).x;
    setSlider(Math.min(99, Math.max(1, ((x + m.px.w / 2) / m.px.w) * 100)));
  }

  function startFrameDrag(e: PointerEvent<HTMLElement>, drag: (start: PxFrame) => Drag) {
    const m = measure();
    if (!m) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = drag(m.px);
    setEditing(true);
  }

  function moveFrameDrag(e: PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    const m = measure();
    const p = stagePoint(e);
    if (!drag || !m || !p) return;
    const next = drag.kind === "rotate" ? rotateTo(drag.start, p) : resize(drag.start, drag.sx, drag.sy, p);
    setFrame(toFraction(next, m.rect.width, m.rect.height));
  }

  function endFrameDrag() {
    if (!dragRef.current) return;
    dragRef.current = null;
    setEditing(false);
    refreshView();
  }

  function resetFrame() {
    setFrame(DEFAULT_FRAME);
    refreshView();
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setSearchError(null);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`Search failed (${res.status})`);
      const data = (await res.json()) as SearchResult[];
      setResults(data);
      if (data.length === 1) goTo(data[0]);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Search failed");
      setResults(null);
    } finally {
      setSearching(false);
    }
  }

  function goTo(r: SearchResult) {
    const map = mapRef.current;
    if (!map) return;
    const [south, north, west, east] = r.boundingbox.map(Number);
    const bounds = L.latLngBounds([south, west], [north, east]);
    // Peaks and crags come back as tiny boxes; keep enough terrain in view.
    if (map.getBoundsZoom(bounds) > 14) map.setView([Number(r.lat), Number(r.lon)], 14);
    else map.fitBounds(bounds, { padding: [80, 80] });
    setResults(null);
    setCaption({ ...getCaption(), name: placeName(r) });
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden">
      {/* `isolate` keeps Leaflet's high z-indexes inside the map so the z-[1] controls sit on top. */}
      <div ref={containerRef} className="absolute inset-0 isolate z-0 bg-ink" />

      <div className="pointer-events-none absolute inset-0 z-[1] flex flex-col">
        {/*
          Toolbar. Phones: Home, search and Export on one row, style controls
          on a full-width row below. From `sm` up: Home and search on the
          left, style controls and Export on the right (wrapping to a second
          row when there isn't room). `order` does the rearranging.
        */}
        <div className="relative z-10 flex flex-wrap items-start gap-2 p-3 sm:gap-3 sm:p-4 sm:px-6">
          <Link
            href="/"
            aria-label="Home"
            title="Home"
            className={`pointer-events-auto order-1 flex ${TOOLBAR_SIZE} shrink-0 items-center justify-center bg-panel/95 text-paper shadow-lg ring-1 ring-line hover:bg-raised`}
          >
            <svg
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="square"
              aria-hidden
            >
              <path d="M3 11 12 4l9 7" />
              <path d="M5.5 9.5V20h13V9.5" />
              <path d="M10 20v-6h4v6" />
            </svg>
          </Link>
          <div className="pointer-events-auto relative order-2 min-w-0 flex-1 sm:w-[22.75rem] sm:flex-none">
            <form
              onSubmit={search}
              className={`flex ${TOOLBAR_HEIGHT} overflow-hidden bg-panel/95 shadow-lg ring-1 ring-line`}
            >
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a place"
                aria-label="Search for a place"
                className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm tracking-wide text-paper placeholder:text-muted focus:outline-none sm:px-4"
              />
              <button
                type="submit"
                disabled={searching}
                className="bg-brand px-3 text-xs uppercase tracking-[0.15em] text-ink hover:bg-brand-hover disabled:opacity-60 sm:px-5 sm:tracking-[0.25em]"
              >
                {searching ? "…" : "Search"}
              </button>
            </form>
            {searchError && <p className="mt-2 bg-panel px-3 py-2 text-sm text-red-300">{searchError}</p>}
            {results && (
              <ul className="absolute inset-x-0 top-full z-10 mt-2 max-h-72 overflow-auto bg-panel text-sm shadow-lg ring-1 ring-line">
                {results.length === 0 && <li className="px-4 py-2.5 text-muted">No places found.</li>}
                {results.map((r) => (
                  <li key={r.place_id}>
                    <button
                      type="button"
                      onClick={() => goTo(r)}
                      className="w-full px-4 py-2.5 text-left hover:bg-raised"
                    >
                      {r.display_name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Style controls: own row on phones, then top right before Export. */}
          <div className="pointer-events-auto order-4 flex basis-full items-center bg-panel/95 px-3 py-2 shadow-lg ring-1 ring-line sm:order-3 sm:ml-auto sm:h-19 sm:basis-auto sm:px-4 sm:py-0">
            <StyleControls style={style} onChange={setArtStyle} range={range} autoInterval={autoInterval} />
          </div>
          <button
            type="button"
            className={`${primaryButton} order-3 ${TOOLBAR_HEIGHT} shrink-0 px-4 py-0 sm:order-4 sm:px-6`}
            disabled={!svg}
            onClick={() => setExporting(true)}
          >
            Export
          </button>
        </div>

        {/* Stage: the area the selection frame lives in. The framed area becomes the art. */}
        {/* Bottom padding keeps the frame clear of the map attribution. */}
        <div className="relative min-h-0 flex-1 px-4 pt-10 pb-12 sm:px-16 sm:pb-8">
          <div ref={stageRef} className="relative h-full w-full">
            <div
              className="absolute shadow-[0_0_0_9999px_rgba(20,24,27,0.45)] outline-2 outline-dashed outline-ink"
              style={{
                left: px.cx - px.w / 2,
                top: px.cy - px.h / 2,
                width: px.w,
                height: px.h,
                transform: `rotate(${px.angle}deg)`,
                visibility: stage.w ? "visible" : "hidden",
              }}
            >
              <div className="absolute -top-7 left-0 flex gap-2 text-[11px] tracking-[0.15em] whitespace-nowrap">
                {view && (
                  <span className=" bg-ink/90 px-2 py-0.5 text-paper">
                    {formatDistance(view.widthMeters)} × {formatDistance(view.heightMeters)}
                    {px.angle !== 0 && ` · ${px.angle}°`}
                  </span>
                )}
                {!isDefaultFrame && (
                  <button
                    type="button"
                    onClick={resetFrame}
                    className="pointer-events-auto bg-ink/90 px-2 py-0.5 text-muted uppercase hover:text-paper"
                  >
                    Reset frame
                  </button>
                )}
                {status && (
                  <span className={` bg-ink/90 px-2 py-0.5 ${demError ? "text-red-300" : "animate-pulse text-muted"}`}>
                    {status}
                  </span>
                )}
              </div>

              {loading && !busy && (
                <div
                  role="status"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/60"
                >
                  <span className="animate-pulse bg-ink px-4 py-2 text-xs tracking-[0.3em] text-paper uppercase">
                    Loading elevation…
                  </span>
                </div>
              )}

              {view && artUrl && (
                <div
                  className={`absolute inset-0 transition-opacity duration-150 ${showArt ? "opacity-100" : "opacity-0"}`}
                >
                  {/* Pointer events pass through to the map so it can still be panned and zoomed. */}
                  <BeforeAfterSlider
                    firstImage={{ imageUrl: spacerUrl, alt: "" }}
                    secondImage={{ imageUrl: artUrl, alt: "Line art of the framed area" }}
                    currentPercentPosition={slider}
                    feelsOnlyTheDelimiter
                    delimiterColor="#000000"
                    className={style.backgroundOpacity === 1 ? "shadow-2xl" : ""}
                  />
                  {/* Our own drag handle, since the slider itself ignores the pointer. */}
                  <div
                    role="slider"
                    aria-label="Compare map and line art"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(slider)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft") setSlider((s) => Math.max(1, s - 5));
                      if (e.key === "ArrowRight") setSlider((s) => Math.min(99, s + 5));
                    }}
                    onPointerDown={dragSlider}
                    onPointerMove={dragSlider}
                    className="pointer-events-auto absolute inset-y-0 w-8 -translate-x-1/2 cursor-ew-resize touch-none focus:outline-none"
                    style={{ left: `${slider}%` }}
                  />
                </div>
              )}

              {/* Resize handles on corners and edges. */}
              {HANDLES.map((h) => (
                <div
                  key={`${h.sx},${h.sy}`}
                  aria-hidden
                  onPointerDown={(e) => startFrameDrag(e, (start) => ({ kind: "resize", sx: h.sx, sy: h.sy, start }))}
                  onPointerMove={moveFrameDrag}
                  onPointerUp={endFrameDrag}
                  onPointerCancel={endFrameDrag}
                  className="pointer-events-auto absolute size-3.5 -translate-x-1/2 -translate-y-1/2 touch-none border-2 border-ink bg-paper after:absolute after:-inset-3 after:content-['']"
                  style={{ left: `${(h.sx + 1) * 50}%`, top: `${(h.sy + 1) * 50}%`, cursor: h.cursor }}
                />
              ))}

              {/* Rotate handle above the top edge. */}
              <div className="absolute bottom-full left-1/2 h-6 w-0.5 -translate-x-1/2 bg-ink" />
              <div
                role="button"
                aria-label="Rotate frame"
                title="Drag to rotate"
                onPointerDown={(e) => startFrameDrag(e, (start) => ({ kind: "rotate", start }))}
                onPointerMove={moveFrameDrag}
                onPointerUp={endFrameDrag}
                onPointerCancel={endFrameDrag}
                className="pointer-events-auto absolute bottom-full left-1/2 mb-6 size-5 -translate-x-1/2 translate-y-1/2 cursor-grab touch-none border-2 border-ink bg-paper after:absolute after:-inset-3 after:content-[''] active:cursor-grabbing"
              />
            </div>
          </div>
        </div>
      </div>

      {exporting && svg && (
        <ExportModal
          svg={svg}
          style={style}
          captionData={
            view && range
              ? {
                  elevationMeters: range.max,
                  // Frame centre: halfway between opposite corners.
                  lat: (view.corners.topRight.lat + view.corners.bottomLeft.lat) / 2,
                  lng: (view.corners.topRight.lng + view.corners.bottomLeft.lng) / 2,
                }
              : null
          }
          onClose={() => setExporting(false)}
        />
      )}
    </main>
  );
}
