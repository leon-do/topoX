// Web Mercator helpers. Pure functions with no runtime imports so the
// hero-image script can load this file directly with Node.

export const TILE_SIZE = 256;
const EARTH_CIRCUMFERENCE_M = 40075016.686;

export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

/** Longitude to global pixel X at zoom z. */
export function lonToX(lon: number, z: number): number {
  return ((lon + 180) / 360) * TILE_SIZE * 2 ** z;
}

/** Latitude to global pixel Y at zoom z. */
export function latToY(lat: number, z: number): number {
  const rad = (lat * Math.PI) / 180;
  const merc = Math.log(Math.tan(Math.PI / 4 + rad / 2));
  return ((1 - merc / Math.PI) / 2) * TILE_SIZE * 2 ** z;
}

/** Ground meters covered by one pixel at latitude lat and zoom z. */
export function metersPerPixel(lat: number, z: number): number {
  return (EARTH_CIRCUMFERENCE_M * Math.cos((lat * Math.PI) / 180)) / (TILE_SIZE * 2 ** z);
}

/** Approximate ground size of a bounding box, in meters. */
export function boundsSizeMeters(b: Bounds): { width: number; height: number } {
  const midLat = (b.north + b.south) / 2;
  const width = ((b.east - b.west) / 360) * EARTH_CIRCUMFERENCE_M * Math.cos((midLat * Math.PI) / 180);
  const height = ((b.north - b.south) / 360) * EARTH_CIRCUMFERENCE_M;
  return { width, height };
}

/** Terrain tiles go up to zoom 15. */
export const MAX_DEM_ZOOM = 15;

/**
 * Pick the highest zoom where the area is at most `maxPixels` wide/tall and
 * needs at most `maxTiles` tiles.
 */
export function chooseDemZoom(b: Bounds, maxPixels = 1024, maxTiles = 36): number {
  for (let z = MAX_DEM_ZOOM; z > 0; z--) {
    const w = lonToX(b.east, z) - lonToX(b.west, z);
    const h = latToY(b.south, z) - latToY(b.north, z);
    const tx = Math.floor(lonToX(b.east, z) / TILE_SIZE) - Math.floor(lonToX(b.west, z) / TILE_SIZE) + 1;
    const ty = Math.floor(latToY(b.south, z) / TILE_SIZE) - Math.floor(latToY(b.north, z) / TILE_SIZE) + 1;
    if (w <= maxPixels && h <= maxPixels && tx * ty <= maxTiles) return z;
  }
  return 1;
}

/** Tile range and pixel crop for a bounding box at zoom z. */
export function tileLayout(b: Bounds, z: number) {
  const x0 = lonToX(b.west, z);
  const x1 = lonToX(b.east, z);
  const y0 = latToY(b.north, z);
  const y1 = latToY(b.south, z);
  const minTx = Math.floor(x0 / TILE_SIZE);
  const maxTx = Math.floor((x1 - 1e-9) / TILE_SIZE);
  const minTy = Math.floor(y0 / TILE_SIZE);
  const maxTy = Math.floor((y1 - 1e-9) / TILE_SIZE);
  return {
    minTx,
    maxTx,
    minTy,
    maxTy,
    // Crop rectangle inside the stitched tile mosaic.
    cropX: Math.round(x0 - minTx * TILE_SIZE),
    cropY: Math.round(y0 - minTy * TILE_SIZE),
    cropW: Math.max(2, Math.round(x1 - x0)),
    cropH: Math.max(2, Math.round(y1 - y0)),
  };
}

/** Decode one Terrarium-encoded RGB pixel to meters. */
export function terrariumToMeters(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768;
}
