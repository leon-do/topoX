"use client";

import "react-before-after-slider-component/dist/build.css";
import BeforeAfterSlider from "react-before-after-slider-component";

export function HeroSlider() {
  return (
    <BeforeAfterSlider
      // The second image shows on the left: art on the left, map on the right,
      // matching the Map page preview.
      firstImage={{ imageUrl: "/hero-before.svg", alt: "Topographic map of Reimers Ranch, Texas" }}
      secondImage={{ imageUrl: "/hero-after.svg", alt: "Line art of Reimers Ranch, Texas" }}
      delimiterColor="#000000"
      currentPercentPosition={50}
    />
  );
}
