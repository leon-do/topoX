// Browser-only: fetch AWS Terrain Tiles (Terrarium encoding) for an area and
// decode them into an elevation grid.

import { sample, type DemGrid } from "./art";
import {
  TILE_SIZE,
  chooseDemZoom,
  latToY,
  lonToX,
  metersPerPixel,
  terrariumToMeters,
  tileLayout,
  type Bounds,
} from "./geo";

const TERRAIN_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";

async function loadTile(z: number, x: number, y: number, signal?: AbortSignal) {
  const n = 2 ** z;
  const wrappedX = ((x % n) + n) % n;
  const res = await fetch(`${TERRAIN_URL}/${z}/${wrappedX}/${y}.png`, { signal });
  if (!res.ok) throw new Error(`Elevation tile ${z}/${x}/${y} failed (${res.status})`);
  // Skip color management and alpha premultiplication, which would corrupt
  // the encoded elevation values.
  return createImageBitmap(await res.blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
}

/** A DEM plus where it sits in Web Mercator, so points can be mapped onto it. */
export interface PlacedDem extends DemGrid {
  zoom: number;
  /** Global pixel coordinates (at `zoom`) of grid sample (0, 0). */
  originX: number;
  originY: number;
}

const cache = new Map<string, Promise<PlacedDem>>();

export function loadDem(bounds: Bounds): Promise<PlacedDem> {
  const key = [bounds.north, bounds.south, bounds.east, bounds.west].map((v) => v.toFixed(6)).join(",");
  let pending = cache.get(key);
  if (!pending) {
    pending = fetchDem(bounds);
    cache.set(key, pending);
    pending.catch(() => cache.delete(key));
  }
  return pending;
}

async function fetchDem(bounds: Bounds): Promise<PlacedDem> {
  const z = chooseDemZoom(bounds);
  const t = tileLayout(bounds, z);
  const cols = t.maxTx - t.minTx + 1;
  const rows = t.maxTy - t.minTy + 1;

  const canvas = document.createElement("canvas");
  canvas.width = cols * TILE_SIZE;
  canvas.height = rows * TILE_SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is not available");

  const jobs: Promise<void>[] = [];
  for (let ty = t.minTy; ty <= t.maxTy; ty++) {
    for (let tx = t.minTx; tx <= t.maxTx; tx++) {
      jobs.push(
        loadTile(z, tx, ty).then((bmp) => {
          ctx.drawImage(bmp, (tx - t.minTx) * TILE_SIZE, (ty - t.minTy) * TILE_SIZE);
          bmp.close();
        }),
      );
    }
  }
  await Promise.all(jobs);

  const img = ctx.getImageData(t.cropX, t.cropY, t.cropW, t.cropH);
  const data = new Float32Array(t.cropW * t.cropH);
  for (let i = 0; i < data.length; i++) {
    const p = i * 4;
    data[i] = terrariumToMeters(img.data[p], img.data[p + 1], img.data[p + 2]);
  }

  return {
    width: t.cropW,
    height: t.cropH,
    data,
    metersPerPixel: metersPerPixel((bounds.north + bounds.south) / 2, z),
    zoom: z,
    originX: t.minTx * TILE_SIZE + t.cropX,
    originY: t.minTy * TILE_SIZE + t.cropY,
  };
}

export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Resample a DEM onto an upright grid covering a (possibly rotated)
 * rectangle given by its top-left, top-right and bottom-left corners.
 * Row 0 of the result runs along the rectangle's top edge.
 */
export function resampleToFrame(
  dem: PlacedDem,
  corners: { topLeft: LatLng; topRight: LatLng; bottomLeft: LatLng },
  maxSize = 1024,
): DemGrid {
  const toGrid = (p: LatLng) => [lonToX(p.lng, dem.zoom) - dem.originX, latToY(p.lat, dem.zoom) - dem.originY];
  const [x0, y0] = toGrid(corners.topLeft);
  const [x1, y1] = toGrid(corners.topRight);
  const [x2, y2] = toGrid(corners.bottomLeft);
  const across = Math.hypot(x1 - x0, y1 - y0); // frame width in DEM samples
  const down = Math.hypot(x2 - x0, y2 - y0);
  const scale = Math.min(1, maxSize / Math.max(across, down, 1));
  const width = Math.max(2, Math.round(across * scale) + 1);
  const height = Math.max(2, Math.round(down * scale) + 1);
  const data = new Float32Array(width * height);
  for (let j = 0; j < height; j++) {
    const v = j / (height - 1);
    for (let i = 0; i < width; i++) {
      const u = i / (width - 1);
      data[j * width + i] = sample(dem, x0 + (x1 - x0) * u + (x2 - x0) * v, y0 + (y1 - y0) * u + (y2 - y0) * v);
    }
  }
  return { width, height, data, metersPerPixel: (dem.metersPerPixel * across) / (width - 1) };
}
