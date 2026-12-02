import type { Metadata } from "next";
import MapPage from "./MapPage";

const description =
  "Search for a peak, crag or park, frame the terrain and turn it into contour line art. Style the lines and export SVG, PNG or JPEG.";

export const metadata: Metadata = {
  title: "topoX",
  description,
  alternates: { canonical: "/map" },
  openGraph: { url: "/map", title: "Make topographic line art · topoX", description },
  twitter: { title: "Make topographic line art · topoX", description },
};

export default function Page() {
  return <MapPage />;
}
