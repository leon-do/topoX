"use client";

import dynamic from "next/dynamic";

// Leaflet touches `window` on import, so it only loads in the browser.
const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="flex h-dvh items-center justify-center text-muted">Loading map…</div>,
});

export default function MapPage() {
  return <MapView />;
}
