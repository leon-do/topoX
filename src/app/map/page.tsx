import type { Metadata } from "next";
import MapPage from "./MapPage";

export const metadata: Metadata = { title: "TOPOGEN" };

export default function Page() {
  return <MapPage />;
}
