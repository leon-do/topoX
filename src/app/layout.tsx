import type { Metadata } from "next";
import { Jost } from "next/font/google";
import "./globals.css";

// Light geometric sans, close to the lettering on classic topo posters.
const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

export const metadata: Metadata = {
  title: "TOPOGEN",
  description:
    "Turn any mountain, crag or trail into topographic line art. Export as SVG, PNG or JPEG for shirts, posters and album covers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${jost.variable} h-full antialiased`}>
      <body suppressHydrationWarning className="min-h-full flex flex-col font-sans font-light">{children}</body>
    </html>
  );
}
