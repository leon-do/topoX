import type { Metadata } from "next";

type OpenGraph = NonNullable<Metadata["openGraph"]>;
type Twitter = NonNullable<Metadata["twitter"]>;

// Site-wide constants for SEO metadata.

/**
 * Public URL of the site, used for canonical links, Open Graph, the sitemap
 * and robots.txt. Set NEXT_PUBLIC_SITE_URL in production (e.g.
 * https://topox.example). On Vercel the production domain is used
 * automatically. A value without a scheme ("topox.example") gets https://,
 * since `new URL()` in the layout's metadataBase would otherwise fail the build.
 */
function siteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || "").trim();
  if (!raw) return "http://localhost:3000";
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withScheme.replace(/\/+$/, "");
}

export const SITE_URL = siteUrl();

export const SITE_NAME = "topoX";
export const SITE_TITLE = "topoX · Topographic line art generator";
export const SITE_DESCRIPTION =
  "Turn any mountain, crag or trail into minimal topographic contour line art. Pick a place on the map, style the lines and download a print-ready SVG, PNG or JPEG for posters, shirts and album covers. Free, built on open elevation data.";
export const GITHUB_URL = "https://github.com/leon-do/topogen";

/**
 * Share image for link previews. A page that sets its own `openGraph` or
 * `twitter` metadata replaces the root layout's, which drops the image from
 * `src/app/opengraph-image.png`, so such pages spread these in.
 */
const SHARE_IMAGE = {
  url: "/opengraph-image.png",
  width: 1200,
  height: 630,
  alt: "topoX: white topographic contour lines on a charcoal background",
};

export const BASE_OPEN_GRAPH: OpenGraph = {
  type: "website",
  siteName: SITE_NAME,
  locale: "en_US",
  images: [SHARE_IMAGE],
};

export const BASE_TWITTER: Twitter = {
  card: "summary_large_image",
  images: [SHARE_IMAGE],
};
