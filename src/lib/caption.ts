// Poster-style caption strip added under the art on export: elevation in
// feet on the left, the place name centred (split onto two lines at the first
// comma), GPS coordinates on the right.

export interface Caption {
  /** e.g. "Half Dome, California". Text after the first comma goes on line two. */
  name: string;
  /** Highest point in the frame, in meters. */
  elevationMeters: number;
  lat: number;
  lng: number;
}

export interface CaptionStyle {
  lineColor: string;
  lineOpacity: number;
  background: string;
  backgroundOpacity: number;
}

const FEET_PER_METER = 3.28084;
const FONT_URL = "/fonts/jost-light-latin.woff2";

export function formatFeet(meters: number): string {
  return `${Math.round(meters * FEET_PER_METER).toLocaleString("en-US")} ft`;
}

/** Degrees, minutes, seconds, e.g. 37° 44′ 24″ N. */
export function formatDms(value: number, positive: string, negative: string): string {
  const abs = Math.abs(value);
  let deg = Math.floor(abs);
  let min = Math.floor((abs - deg) * 60);
  let sec = Math.round(((abs - deg) * 60 - min) * 60);
  if (sec === 60) {
    sec = 0;
    min += 1;
  }
  if (min === 60) {
    min = 0;
    deg += 1;
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${deg}° ${pad(min)}′ ${pad(sec)}″ ${value >= 0 ? positive : negative}`;
}

export const formatLat = (lat: number) => formatDms(lat, "N", "S");
export const formatLng = (lng: number) => formatDms(lng, "E", "W");

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;
const color = (c: string, fallback: string) => (HEX_COLOR.test(c) ? c : fallback);
const r1 = (n: number) => Math.round(n * 10) / 10;

let fontPromise: Promise<string> | null = null;

/**
 * The caption font as a data URL. SVGs drawn into a canvas (for PNG/JPEG)
 * can't load web fonts, and a downloaded SVG may be opened anywhere, so the
 * font is embedded in the file.
 */
function loadFontDataUrl(): Promise<string> {
  fontPromise ??= fetch(FONT_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Caption font failed to load (${res.status})`);
      return res.blob();
    })
    .then(
      (blob) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        }),
    )
    .catch((err) => {
      fontPromise = null;
      throw err;
    });
  return fontPromise;
}

/** Return a new SVG with the caption strip added below the art. */
export async function addCaption(svg: string, caption: Caption, style: CaptionStyle): Promise<string> {
  const size = /<svg[^>]*\swidth="([\d.]+)"[^>]*\sheight="([\d.]+)"/.exec(svg);
  if (!size) throw new Error("Could not read the art's size");
  const width = Number(size[1]);
  const height = Number(size[2]);
  const font = await loadFontDataUrl();

  // Proportions taken from the reference poster.
  const strip = width * 0.15;
  const total = height + strip;
  const margin = width * 0.06;
  const mid = height + strip / 2;
  const small = strip * 0.11;
  const title = strip * 0.2;

  const ink = color(style.lineColor, "#ffffff");
  const textOpacity = Math.min(1, Math.max(0, style.lineOpacity));
  const bgOpacity = Math.min(1, Math.max(0, style.backgroundOpacity));
  const bg = style.background === "transparent" ? null : color(style.background, "#000000");

  const [first, ...rest] = caption.name.split(",");
  const lines = [first, rest.join(",")].map((l) => l.trim().toUpperCase()).filter(Boolean);
  const titleTop = mid - ((lines.length - 1) * title * 1.15) / 2;
  const titleText = lines
    .map((line, i) => `<tspan x="${r1(width / 2)}" y="${r1(titleTop + i * title * 1.15)}">${escapeXml(line)}</tspan>`)
    .join("");

  const text = (x: number, y: number, anchor: string, fontSize: number, body: string, spacing = 0.12) =>
    `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" dominant-baseline="middle" font-size="${r1(fontSize)}" letter-spacing="${r1(fontSize * spacing)}">${body}</text>`;

  // Nest the art as-is in the top part, then draw the strip underneath.
  const art = svg.replace("<svg ", `<svg x="0" y="0" `);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${r1(width)}" height="${r1(total)}" viewBox="0 0 ${r1(width)} ${r1(total)}">` +
    `<defs><style>@font-face{font-family:"Jost Caption";font-weight:300;src:url(${font}) format("woff2");}</style></defs>` +
    (bg && bgOpacity > 0
      ? `<rect y="${r1(height)}" width="${r1(width)}" height="${r1(strip)}" fill="${bg}"${bgOpacity < 1 ? ` fill-opacity="${bgOpacity}"` : ""}/>`
      : "") +
    art +
    `<g font-family="'Jost Caption', Jost, Futura, 'Helvetica Neue', Arial, sans-serif" font-weight="300" fill="${ink}"${textOpacity < 1 ? ` fill-opacity="${textOpacity}"` : ""}>` +
    text(margin, mid, "start", small, escapeXml(formatFeet(caption.elevationMeters))) +
    (lines.length ? text(width / 2, mid, "middle", title, titleText, 0.06) : "") +
    text(width - margin, mid - small * 0.75, "end", small, escapeXml(formatLat(caption.lat))) +
    text(width - margin, mid + small * 0.75, "end", small, escapeXml(formatLng(caption.lng))) +
    `</g></svg>`
  );
}
