// Download helpers. The art is generated as SVG; PNG and JPEG are made by
// drawing that SVG onto a canvas.

export type ExportFormat = "svg" | "png" | "jpeg";

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Pick black or white, whichever contrasts more with the line color. */
export function contrastFill(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!m) return "#000000";
  const [r, g, b] = m.slice(1).map((v) => parseInt(v, 16));
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 140 ? "#000000" : "#ffffff";
}

async function rasterize(svg: string, width: number, type: string, fill?: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const scale = width / img.naturalWidth;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available");
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), type, 0.92),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportArt(opts: {
  svg: string;
  format: ExportFormat;
  /** Raster width in pixels (PNG/JPEG only). */
  width: number;
  /** Used for JPEG when the background is transparent. */
  jpegFallback: string;
  filename?: string;
}) {
  const name = opts.filename ?? "topogen";
  if (opts.format === "svg") {
    download(new Blob([opts.svg], { type: "image/svg+xml" }), `${name}.svg`);
  } else if (opts.format === "png") {
    download(await rasterize(opts.svg, opts.width, "image/png"), `${name}.png`);
  } else {
    download(await rasterize(opts.svg, opts.width, "image/jpeg", opts.jpegFallback), `${name}.jpg`);
  }
}
