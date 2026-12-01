# TopoGen

TopoGen generates topographic line art for climbers, hikers and outoor enthusists.

# Inspiration

![](https://raw.githubusercontent.com/0x130N/gitimg/main/1796162057358-unknownpleasures.jpg)

Inspired by Joy Divison album Unknown Pleasures stacked data plot of radio pulses (above), TopoGen aims to generate similar style line art for topographic maps. This art can be exported as PNG or SVG for t-shirts, album covers, posters etc.

# Project

- NextJS
- tailwindJS
- Minimize dependencies
- Landing Page: Describe the purpose of the website with previews. Clicking Start will redirect to Map Page
- Map Page: Allow the user to preview a map. User can search, move and resize the map to find the topographic area they're interested in. A before/after slider over the selected area compares the map with the line art, and the filters update the art live. Once completed, click Export.
- Export modal: The modal allows the user to download the image as JPEG, PNG or SVG. An "Add caption" checkbox adds a poster-style caption strip under the art: elevation in feet (highest point in the frame) on the left, the place name in the center (editable, filled in from the last search; text after the first comma goes on a second line), and GPS coordinates of the frame's center on the right.

# UI

- Style: minimal topographic poster (reference below). The whole website follows it.
  - Charcoal background, off-white contour lines and type, no accent colors
  - Thin geometric sans (Jost, light weight), uppercase for titles, headings and buttons
  - Square corners on every border, button, control and handle
  - Contour lines get thicker and brighter with elevation: fine, faint lines in valleys and bold lines on high ground
  - Caption strip under the art: elevation on the left, two-line uppercase title in the center with the range name below it, coordinates on the right
  - ![](https://raw.githubusercontent.com/0x130N/gitimg/main/1796166965994-Screenshot2026-12-01at5.13.14PM.png)
- Landing page
  - Hero image is a react-before-after-slider-component with before and after image. Before is the raw map. After image is the line art map.
  - Have a Start button that will direct to Map page
  - Describe the different features
- Map Page
  - Map is full screen
  - Home button, search, filters and Export button are z index 1
  - The selected area shows a react-before-after-slider-component. Before is the raw map. After is the line art.
  - Filters
    - Spacing: dropdown, elevation in meters between contour lines (the art is contour lines only, matching the map's contours)
    - Color: Color of line
    - Background: Color of background (include transparent)
  - ![](https://raw.githubusercontent.com/0x130N/gitimg/main/1796163635689-ff.png)

# UX

The Map page has a Home button (back to the Landing page) to the left of the search bar and the Export button at the top right, next to the filters. There is no Previous button and no bottom bar.
