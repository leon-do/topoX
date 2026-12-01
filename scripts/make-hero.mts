// Generates the landing-page hero images from real data:
//   public/hero-after.svg  – contour art rendered by src/lib/contours.ts
//   public/hero-before.svg – grayscale OpenTopoMap tiles covering the same area
//
// Run with: npm run hero   (Node 23.6+ runs TypeScript directly)

import { writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import type { DemGrid } from "../src/lib/art.ts";
import { defaultInterval, elevationRange, levelCount, renderContourSvg } from "../src/lib/contours.ts";
import {
  TILE_SIZE,
  chooseDemZoom,
  latToY,
  lonToX,
  metersPerPixel,
  terrariumToMeters,
  tileLayout,
  type Bounds,
} from "../src/lib/geo.ts";

// Reimers Ranch on the Pedernales River, Texas, centred on 30° 21′ 42″ N,
// 98° 07′ 31″ W. The landing page caption quotes the name, elevation and
// centre, so update src/app/page.tsx if you change this.
const CENTER = { lat: 30 + 21 / 60 + 42 / 3600, lng: -(98 + 7 / 60 + 31 / 3600) };
const SIZE_KM = { width: 1.6, height: 1.35 };
const KM_PER_DEG_LAT = 111.32;
const BOUNDS: Bounds = {
  north: CENTER.lat + SIZE_KM.height / 2 / KM_PER_DEG_LAT,
  south: CENTER.lat - SIZE_KM.height / 2 / KM_PER_DEG_LAT,
  west: CENTER.lng - SIZE_KM.width / 2 / (KM_PER_DEG_LAT * Math.cos((CENTER.lat * Math.PI) / 180)),
  east: CENTER.lng + SIZE_KM.width / 2 / (KM_PER_DEG_LAT * Math.cos((CENTER.lat * Math.PI) / 180)),
};
const WIDTH = 1200;
const MAP_ZOOM = 16;
// Poster look: off-white lines on charcoal, matching the site theme.
const LINE = "#ecebe7";
const BACKGROUND = "#14181b";
const USER_AGENT = "TopoGen hero generator (one-off build script)";

async function get(url: string): Promise<Buffer> {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Minimal PNG decoder for 8-bit, non-interlaced RGB/RGBA images. */
function decodePng(buf: Buffer) {
  let pos = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat: Buffer[] = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data[8];
      colorType = data[9];
      if (bitDepth !== 8 || data[12] !== 0 || (colorType !== 2 && colorType !== 6)) {
        throw new Error(`Unsupported PNG (depth ${bitDepth}, color ${colorType}, interlace ${data[12]})`);
      }
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[dst + x - bpp] : 0;
      const b = y > 0 ? out[dst + x - stride] : 0;
      const c = x >= bpp && y > 0 ? out[dst + x - stride - bpp] : 0;
      let v = raw[src + x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[dst + x] = v & 0xff;
    }
  }
  return { width, height, bpp, pixels: out };
}

async function loadDem(b: Bounds): Promise<DemGrid> {
  const z = chooseDemZoom(b);
  const t = tileLayout(b, z);
  const mosaicW = (t.maxTx - t.minTx + 1) * TILE_SIZE;
  const mosaic = new Float32Array(mosaicW * (t.maxTy - t.minTy + 1) * TILE_SIZE);
  for (let ty = t.minTy; ty <= t.maxTy; ty++) {
    for (let tx = t.minTx; tx <= t.maxTx; tx++) {
      const png = decodePng(await get(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${tx}/${ty}.png`));
      for (let y = 0; y < TILE_SIZE; y++) {
        for (let x = 0; x < TILE_SIZE; x++) {
          const p = (y * TILE_SIZE + x) * png.bpp;
          const mx = (tx - t.minTx) * TILE_SIZE + x;
          const my = (ty - t.minTy) * TILE_SIZE + y;
          mosaic[my * mosaicW + mx] = terrariumToMeters(png.pixels[p], png.pixels[p + 1], png.pixels[p + 2]);
        }
      }
    }
  }
  const data = new Float32Array(t.cropW * t.cropH);
  for (let y = 0; y < t.cropH; y++) {
    for (let x = 0; x < t.cropW; x++) {
      data[y * t.cropW + x] = mosaic[(y + t.cropY) * mosaicW + x + t.cropX];
    }
  }
  console.log(`DEM zoom ${z}: ${t.cropW}×${t.cropH}`);
  return { width: t.cropW, height: t.cropH, data, metersPerPixel: metersPerPixel((b.north + b.south) / 2, z) };
}

async function main() {
  const dem = await loadDem(BOUNDS);
  const x0 = lonToX(BOUNDS.west, MAP_ZOOM);
  const x1 = lonToX(BOUNDS.east, MAP_ZOOM);
  const y0 = latToY(BOUNDS.north, MAP_ZOOM);
  const y1 = latToY(BOUNDS.south, MAP_ZOOM);
  const scale = WIDTH / (x1 - x0); // SVG px per map px
  const height = Math.round((y1 - y0) * scale);

  const range = elevationRange(dem);
  const interval = defaultInterval(range, 60);
  const art = renderContourSvg(dem, {
    intervalMeters: interval,
    lineColor: LINE,
    background: BACKGROUND,
    outputWidth: WIDTH,
    outputHeight: height,
    strokeWidth: 1,
  });
  writeFileSync("public/hero-after.svg", art);
  console.log(`Art: ${interval} m interval, ${levelCount(range, interval)} contours, ${(art.length / 1024).toFixed(0)} KB`);
  console.log(`Elevation: ${Math.round(range.min * 3.28084)}–${Math.round(range.max * 3.28084)} ft`);

  // Map tiles covering exactly the same area, in grayscale like the Map page.
  const tiles: string[] = [];
  for (let ty = Math.floor(y0 / TILE_SIZE); ty <= Math.floor(y1 / TILE_SIZE); ty++) {
    for (let tx = Math.floor(x0 / TILE_SIZE); tx <= Math.floor(x1 / TILE_SIZE); tx++) {
      const sub = "abc"[(tx + ty) % 3];
      const png = await get(`https://${sub}.tile.opentopomap.org/${MAP_ZOOM}/${tx}/${ty}.png`);
      const x = (tx * TILE_SIZE - x0) * scale;
      const y = (ty * TILE_SIZE - y0) * scale;
      const s = TILE_SIZE * scale + 0.5;
      tiles.push(
        `<image x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" href="data:image/png;base64,${png.toString("base64")}"/>`,
      );
    }
  }
  const before =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">` +
    `<filter id="gray"><feColorMatrix type="saturate" values="0"/></filter>` +
    `<g filter="url(#gray)">${tiles.join("")}</g>` +
    `<text x="${WIDTH - 8}" y="${height - 8}" text-anchor="end" font-family="Arial, sans-serif" font-size="11" fill="#333" paint-order="stroke" stroke="#fff" stroke-width="3">© OpenStreetMap contributors, SRTM | © OpenTopoMap (CC-BY-SA)</text>` +
    `</svg>`;
  writeFileSync("public/hero-before.svg", before);
  console.log(`Map: ${tiles.length} tiles, ${(before.length / 1024).toFixed(0)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
