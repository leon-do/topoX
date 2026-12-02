# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

topoX generates topographic line art for climbers, hikers and outdoor enthusiasts: contour lines (lines of equal elevation) that line up with the contours on the map. Contours are the only style; an earlier Joy Division style "ridgelines" mode was removed on purpose, so don't bring it back. The README's Inspiration section still mentions *Unknown Pleasures* as the project's origin. Users export the art as JPEG, PNG or SVG for t-shirts, album covers and posters. `README.md` is the product spec; check it before making UI or flow changes.

## Commands

- `npm run dev`: dev server at http://localhost:3000
- `npm run build`: production build (also type-checks)
- `npm run lint`: ESLint
- `npm run hero`: regenerate `public/hero-before.svg` (grayscale map) and `public/hero-after.svg` (off-white contours on charcoal) from live tile data. Node 23.6+ runs the TypeScript directly, which is why `contours.ts` imports `./art.ts` with its extension (`allowImportingTsExtensions` is on). The hero is Reimers Ranch, Texas (30° 21′ 42″ N, 98° 07′ 31″ W, about 1.6 × 1.35 km, set by `CENTER`/`SIZE_KM` in the script). The landing page caption hard-codes its name, elevation (965 ft) and coordinates, so update `src/app/page.tsx` when the area changes.
- There is no test runner yet.
- Vercel builds log `npm warn Unknown env config "cache-dir"`. Vercel's build environment sets it, not this project; ignore it.

Next.js here is v16 with `cacheComponents` enabled; read `AGENTS.md` and the bundled docs in `node_modules/next/dist/docs/` before relying on older Next.js knowledge. With Cache Components, hidden routes are kept in React `<Activity>`, so effects clean up and re-run when you navigate between pages (the Leaflet map is torn down and rebuilt from the saved area).

## Code map

- `src/lib/geo.ts`: Web Mercator math, tile layout, Terrarium decoding. No runtime imports, so `scripts/make-hero.mts` can share it.
- `src/lib/art.ts`: shared rendering pieces: the `DemGrid` type, bilinear `sample`, and `wrapSvg`, which applies line color/opacity and background color/opacity. No runtime imports.
- `src/lib/contours.ts`: `renderContourSvg(dem, options)`. Resamples the DEM to at most 512 px and blurs it slightly, traces each elevation level with marching squares, and joins the pieces into polylines. Each contour's stroke width and opacity are interpolated by its normalized elevation (`DEFAULT_RAMP`: 0.5→1.3× width and 0.12→1 opacity from lowest to highest, with opacity following t^1.6 so lower contours stay faint), so low ground is fine and faint and high ground bold and bright, like the reference poster. Every 5th level is an index contour, 1.7× thicker on top of the ramp. The ramp works through opacity, so it suits any line color and transparent backgrounds. Paths are simplified (Ramer–Douglas–Peucker, 0.3 px) to keep SVGs small. Always map-aligned to the frame.
- `src/lib/dem.ts`: browser-only loader that fetches AWS Terrain Tiles for the frame's bounding box and decodes them into a `PlacedDem` (a `DemGrid` plus its Mercator origin). `resampleToFrame` then samples it onto an upright grid along the frame's (possibly rotated) corners, which is what the renderers draw.
- `src/lib/frame.ts`: frame geometry (resize from any handle with the opposite side fixed, rotate with snapping to 45°).
- `src/lib/area.ts`: selected area (including the frame's position, size and angle as fractions of the stage) and art style, kept in `sessionStorage` (`useArea`/`setArea`, `useArtStyle`/`setArtStyle`).
- `src/lib/export.ts`: SVG download, plus PNG/JPEG via canvas.
- `src/lib/caption.ts`: `addCaption` wraps the art SVG with the poster caption strip (feet left, name centred and split at the first comma, DMS coordinates right). It embeds `public/fonts/jost-light-latin.woff2` (SIL OFL, see `public/fonts/OFL.txt`) as a data URL, because SVGs drawn into a canvas can't load web fonts. Caption settings (on/off, name) persist in `sessionStorage` via `useCaption`/`setCaption`; picking a search result sets the name.
- `src/lib/site.ts`: SEO constants. `SITE_URL` comes from `NEXT_PUBLIC_SITE_URL` (falls back to Vercel's production URL, then localhost); set it in production or canonical/OG URLs will point at localhost. Metadata lives in `src/app/layout.tsx` (site-wide: description, Open Graph, Twitter, theme color) and `src/app/map/page.tsx`. The landing page's tab title stays just `topoX` on purpose (user request); the descriptive title is in Open Graph/Twitter. `/map` uses `Make topographic line art · topoX` so the two pages don't share a title. A page that sets its own `openGraph`/`twitter` replaces the layout's and loses the share image, so spread `BASE_OPEN_GRAPH`/`BASE_TWITTER` from `site.ts` into it. The Map page has a screen-reader-only h1 because the map renders only in the browser. `src/app/robots.ts` and `sitemap.ts` generate `/robots.txt` and `/sitemap.xml`; the landing page has WebApplication JSON-LD. `src/app/opengraph-image.png`/`twitter-image.png` (1200×630) were rendered from `public/hero-after.svg`, so regenerate them if the hero changes. The favicon is `src/app/icon.svg`.
- `src/components/buttons.ts`: shared `primaryButton`/`secondaryButton` class strings.
- `src/components/MapView.tsx`: the whole Map page. Leaflet + OpenTopoMap, Nominatim search (submit only, because Nominatim's policy forbids autocomplete), the dashed selection frame (drag corners/edges to resize, top handle to rotate, Reset frame to restore) with the before/after slider, and the Export modal.
- `src/components/StyleControls.tsx`: Spacing (including Auto), Color and Background controls. Color and Background each have an opacity slider; line opacity is applied to the whole stroke group so overlapping lines don't build up darker spots.

## Planned stack and constraints

- Next.js with Tailwind CSS.
- **Minimize dependencies.** Runtime dependencies are `react-before-after-slider-component` (landing hero and Map page preview) and `leaflet` (map, used directly, without react-leaflet). Ask before adding anything else.
- Design follows the minimal topo poster in the README's UI section (https://raw.githubusercontent.com/0x130N/gitimg/main/1796166965994-Screenshot2026-12-01at5.13.14PM.png): charcoal background (`#14181b`), off-white type and lines (`#ecebe7`), no accent color. Its caption strip (elevation left; two-line uppercase title centred with the range name below; coordinates right) is the model for captions, as on the landing hero. Check new UI against that image. All corners are square: don't add `rounded-*` classes. A global rule in `globals.css` also squares off third-party and native controls (the slider knob, color swatches, range thumbs). The font is Jost (light weight, a Futura-style geometric sans), with headings and buttons in wide-tracked uppercase. Theme tokens live in `src/app/globals.css` (`ink`, `panel`, `raised`, `line`, `muted`, `paper`, `brand`). On the Map page the frame and handles are charcoal, because the map underneath is light grayscale.

## App flow

Landing → Map → Export modal. There is no separate Art page: the line art is previewed and styled on the Map page.

- **Landing page:** a header with just the topoX wordmark (no nav links), then the hero: a before/after slider (raw map vs. line-art map) with its caption strip, and a **Start** button that goes to the Map page. Below are the feature list, a three-step "How it works" (Frame, Style, Export) and a footer with the GitHub link and data credits (Terrain Tiles, OpenStreetMap/OpenTopoMap, Nominatim).
- **Map page:** full-screen map that the user can search, pan and zoom to pick an area. The selection frame can be resized and rotated; the art is drawn upright with the frame's top edge as up, and the export takes the frame's shape. The selection frame shows a `react-before-after-slider-component` comparing the raw map (before) with the line art (after) for the framed area, so the user can drag between the two. The map opens on Yosemite Valley (`DEFAULT_VIEW` in `area.ts`). While the elevation data for the frame downloads, a "Loading elevation…" overlay covers the frame (hidden while the map or frame is being dragged) and the label above the frame says "Loading…"; it says "Rendering…" while the map or frame moves, or shows the error if loading fails. The art updates as the user moves the map or changes the style controls:
  - **Spacing:** dropdown, elevation in meters between contour lines, with an Auto option (about 25 lines)
  - **Color:** line color, with an opacity slider (default white, `#ffffff`)
  - **Background:** background color, with an opacity slider (0% = transparent; default charcoal `#14181b` at 100%, so the map doesn't show through the art until the user lowers it). Defaults are `DEFAULT_STYLE` in `area.ts`; a style saved in `sessionStorage` overrides them.
- **Export modal:** download as JPEG, PNG or SVG, optionally with the caption strip. PNG and JPEG come in 1200, 2400 or 4800 px wide. Files are named after the caption (e.g. `grand-teton-wyoming.png`), or `topox` when the caption is off. If the background isn't fully opaque, JPEG blends it onto black or white, whichever contrasts with the line color. In dev, React runs effects twice, so the `<dialog>` close handler ignores stale close events (see the comment in `ExportModal.tsx`).

A square **Home** button (house icon, back to Landing) sits left of the Search bar; there is no Previous button. Search, style controls and **Export** (top right, after the style controls) sit above the map (z-index 1). There is no bottom bar.

Responsive layout (Map page): the toolbar is one flex-wrap row whose items use `order` to rearrange. On phones (below `sm`), Home, search and Export share the top row at 48px tall and the style panel takes a full-width row below, with Spacing on its own line and Color/Background splitting the next. From `sm` up everything is 76px tall (`TOOLBAR_HEIGHT` in `MapView.tsx`), with Home and search on the left and the style panel and Export on the right, wrapping to a second row on tablets. The style controls only use fixed widths from `sm` up (see the comment in `StyleControls.tsx` about the right-aligned panel shaking). Frame handles have an invisible ~24px larger touch area. The Export modal scrolls if it's taller than the screen. Check changes at 390px, 820px and 1440px wide. The chosen area and style persist in `sessionStorage`, so they survive a reload or a trip back to Landing.

## Rendering notes

- The art needs a raw elevation grid (a DEM, or digital elevation model), not rendered map tiles. Each contour line is one elevation level.
- The slider library takes its height from `firstImage` and shows `secondImage` clipped on the **left**. On the Map page, `firstImage` is a transparent SVG the size of the frame, so the live map shows through as the "before", and `secondImage` is the art. That puts the art on the left and the map on the right; the landing hero uses the same order. The slider is `pointer-events: none` so the map can still be panned and zoomed through the frame; a custom handle in `MapView.tsx` drives `currentPercentPosition`. The art is hidden while the map moves and re-rendered on `moveend`.
- `scripts/make-hero.mts` renders the landing hero as contours, plus a grayscale OpenTopoMap image of exactly the same area.
- Generate the art as SVG first, then rasterize it for PNG and JPEG. JPEG has no alpha channel, so a transparent background needs a fallback fill.
- onX Maps doesn't appear to offer a public API (not confirmed). Prefer open elevation sources such as AWS Terrain Tiles, OpenTopography, USGS 3DEP or Copernicus DEM, and confirm the license allows commercial use, since the output is meant for merchandise.
