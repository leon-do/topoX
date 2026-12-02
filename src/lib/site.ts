// Site-wide constants for SEO metadata.

/**
 * Public URL of the site, used for canonical links, Open Graph, the sitemap
 * and robots.txt. Set NEXT_PUBLIC_SITE_URL in production (e.g.
 * https://topox.example). On Vercel the production domain is used
 * automatically.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/+$/, "");

export const SITE_NAME = "topoX";
export const SITE_TITLE = "topoX · Topographic line art generator";
export const SITE_DESCRIPTION =
  "Turn any mountain, crag or trail into minimal topographic contour line art. Pick a place on the map, style the lines and download a print-ready SVG, PNG or JPEG for posters, shirts and album covers. Free, built on open elevation data.";
export const GITHUB_URL = "https://github.com/leon-do/topogen";
