"use client";

import { useEffect, useRef, useState } from "react";
import { setCaption, useCaption, type ArtStyle } from "@/lib/area";
import { addCaption, formatFeet, formatLat, formatLng, type Caption } from "@/lib/caption";
import { contrastFill, exportArt, type ExportFormat } from "@/lib/export";
import { primaryButton, secondaryButton } from "./buttons";

const FORMATS: { id: ExportFormat; name: string; note: string }[] = [
  { id: "svg", name: "SVG", note: "Vector. Best for print shops, laser cutters and pen plotters." },
  { id: "png", name: "PNG", note: "Raster with transparency support." },
  { id: "jpeg", name: "JPEG", note: "Raster, smallest file. No transparency." },
];

const SIZES = [1200, 2400, 4800];

const smallLabel = "mb-1 block text-[10px] uppercase tracking-[0.25em] text-muted";

/** File name from the caption name, e.g. "half-dome-california". */
const slug = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export function ExportModal({
  svg,
  style,
  captionData,
  onClose,
}: {
  svg: string;
  style: ArtStyle;
  /** Elevation and centre of the framed area, for the caption. Null while loading. */
  captionData: Omit<Caption, "name"> | null;
  onClose: () => void;
}) {
  const caption = useCaption();
  const { lineColor, backgroundOpacity } = style;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [format, setFormat] = useState<ExportFormat>("png");
  const [width, setWidth] = useState(2400);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const jpegFallback = contrastFill(lineColor);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const withCaption = caption.enabled && captionData;
      const finalSvg = withCaption ? await addCaption(svg, { ...captionData, name: caption.name }, style) : svg;
      await exportArt({
        svg: finalSvg,
        format,
        width,
        jpegFallback,
        filename: (withCaption && slug(caption.name)) || "topogen",
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      // The "close" event arrives a moment after close() is called. In dev,
      // React runs this effect twice (open, close, open again), so a stale
      // close event can arrive after the dialog has been reopened. Only treat
      // it as a real close if the dialog is actually closed.
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
      onClick={(e) => e.target === dialogRef.current && onClose()}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(92vw,28rem)] overflow-y-auto overscroll-contain border border-line bg-panel p-0 text-paper shadow-2xl backdrop:bg-black/70"
    >
      <div className="p-5 sm:p-6">
        <h2 className="font-display text-xl font-light uppercase tracking-[0.2em]">Export</h2>
        <p className="mt-1 text-sm text-muted">Download your line art.</p>

        <fieldset className="mt-5 space-y-2">
          <legend className="mb-2 text-[10px] uppercase tracking-[0.25em] text-muted">Format</legend>
          {FORMATS.map((f) => (
            <label
              key={f.id}
              className={`flex cursor-pointer gap-3 border p-3 ${
                format === f.id ? "border-paper bg-paper/5" : "border-line hover:bg-raised"
              }`}
            >
              <input
                type="radio"
                name="format"
                value={f.id}
                checked={format === f.id}
                onChange={() => setFormat(f.id)}
                className="mt-1 accent-paper"
              />
              <span>
                <span className="tracking-[0.2em]">{f.name}</span>
                <span className="block text-sm text-muted">{f.note}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="mt-5 border border-line p-3">
          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={caption.enabled}
              onChange={(e) => setCaption({ ...caption, enabled: e.target.checked })}
              className="size-4 accent-paper"
            />
            <span className="uppercase tracking-[0.2em]">Add caption</span>
          </label>
          {caption.enabled && (
            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor="caption-name" className={smallLabel}>
                  Name
                </label>
                <input
                  id="caption-name"
                  type="text"
                  value={caption.name}
                  placeholder="Grand Teton, Wyoming"
                  onChange={(e) => setCaption({ ...caption, name: e.target.value })}
                  className="h-9 w-full border border-line bg-ink px-2 text-sm text-paper placeholder:text-muted focus:border-paper focus:outline-none"
                />
                <p className="mt-1 text-xs text-muted">Text after the first comma goes on a second line.</p>
              </div>
              {captionData && (
                <p className="flex justify-between gap-3 text-xs tracking-[0.1em] text-paper/80">
                  <span>{formatFeet(captionData.elevationMeters)}</span>
                  <span className="text-right">
                    {formatLat(captionData.lat)}
                    <br />
                    {formatLng(captionData.lng)}
                  </span>
                </p>
              )}
            </div>
          )}
        </div>

        {format !== "svg" && (
          <div className="mt-4">
            <label htmlFor="export-width" className="mb-1 block text-[10px] uppercase tracking-[0.25em] text-muted">
              Width
            </label>
            <select
              id="export-width"
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
              className="h-9 border border-line bg-ink px-2 text-sm"
            >
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  {s} px
                </option>
              ))}
            </select>
          </div>
        )}

        {format === "jpeg" && backgroundOpacity < 1 && (
          <p className="mt-4 border border-line bg-ink p-3 text-sm text-paper/80">
            JPEG can&apos;t be transparent, so the background will be blended onto{" "}
            {jpegFallback === "#000000" ? "black" : "white"}.
          </p>
        )}
        {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className={secondaryButton} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={primaryButton} onClick={download} disabled={busy}>
            {busy ? "Preparing…" : "Download"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
