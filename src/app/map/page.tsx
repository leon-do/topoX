import type { Metadata } from "next";
import { BASE_OPEN_GRAPH, BASE_TWITTER } from "@/lib/site";
import MapPage from "./MapPage";

const title = "Make topographic line art · topoX";
const description =
  "Search for a peak, crag or park, frame the terrain and turn it into contour line art. Style the lines and export SVG, PNG or JPEG.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/map" },
  openGraph: { ...BASE_OPEN_GRAPH, url: "/map", title, description },
  twitter: { ...BASE_TWITTER, title, description },
};

export default function Page() {
  return (
    <>
      {/* The map itself only renders in the browser, so give crawlers and screen readers a heading. */}
      <h1 className="sr-only">Topographic line art maker</h1>
      <MapPage />
    </>
  );
}
