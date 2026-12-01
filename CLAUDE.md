# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

TopoGen generates topographic line art for climbers, hikers and outdoor enthusiasts, in the style of the Joy Division "Unknown Pleasures" cover: stacked, horizontally offset elevation profiles where lines in front hide the ones behind them. Users export the art as JPEG, PNG or SVG for t-shirts, album covers and posters. `README.md` is the product spec; check it before making UI or flow changes.

## Current state

No source code, `package.json` or tests exist yet. Once the app is scaffolded, add build, lint and test commands here (including how to run a single test).

## Planned stack and constraints

- Next.js with Tailwind CSS.
- **Minimize dependencies.** The one dependency the README names is `react-before-after-slider-component`, used for the landing-page hero. Ask before adding anything else that isn't clearly necessary, such as a map library or an elevation data client.
- Dark theme, with accent colors and font inspired by Mountain Project.

## App flow

Landing → Map → Art → Export modal.

- **Landing page:** hero is a before/after slider (raw map vs. line-art map), plus a feature list and a **Start** button that goes to the Map page.
- **Map page:** full-screen map that the user can search, pan and zoom to pick an area. The Search, Previous and Next controls sit above the map (z-index 1).
- **Art page:** renders the line art for the selected area. Controls:
  - **Spacing:** dropdown, line spacing in meters
  - **Color:** line color
  - **Background:** background color, including transparent
- **Export modal:** download as JPEG, PNG or SVG.

The Map and Art pages work as a multi-step form: **Previous** at the bottom left, **Next**/**Export** at the bottom right. The area chosen on the Map page has to persist into the Art page, and back again when the user clicks Previous.

## Rendering notes

- The art needs a raw elevation grid (a DEM, or digital elevation model), not rendered map tiles. Each line is one row of elevation samples. The Spacing control sets the distance in meters between rows.
- Generate the art as SVG first, then rasterize it for PNG and JPEG. JPEG has no alpha channel, so a transparent background needs a fallback fill.
- onX Maps doesn't appear to offer a public API (not confirmed). Prefer open elevation sources such as AWS Terrain Tiles, OpenTopography, USGS 3DEP or Copernicus DEM, and confirm the license allows commercial use, since the output is meant for merchandise.
