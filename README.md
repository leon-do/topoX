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
- Map Page: Allow the user to preview a map. User can search, move and resize the map to find the topographic area they're interested in. Once completed, click Next.
- Art Page: Preview the map with line art, filters. If the user is not satisfied, they can click Previous. Once completed, click Export.
- Export modal: The modal allows the user to download the image as JPEG, PNG or SVG.

# UI

- Dark theme with Mountain Project accent colors and font
- Landing page
  - Hero image is a react-before-after-slider-component with before and after image. Before is the raw map. After image is the line art map.
  - Have a Start button that will direct to Map page
  - Describe the different features
- Map Page
  - Map is full screen
  - Search, Previous and Next buttons are z index 1
  - ![](https://raw.githubusercontent.com/0x130N/gitimg/main/1796163635689-ff.png)
- Art Page
  - Spacing: dropdown line spacing in meters
  - Color: Color of line
  - Background: Color of background (include transparent)

# UX

The Map and Art page has a multi-step form experience with Previous on the bottom left and Next buttons on the bottom right.
