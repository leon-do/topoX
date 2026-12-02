import type { Metadata, Viewport } from "next";
import { Jost } from "next/font/google";
import { GITHUB_URL, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";
import "./globals.css";

// Light geometric sans, close to the lettering on classic topo posters.
const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // The browser tab shows just the brand name; search engines and link
  // previews get the descriptive title from Open Graph and the description.
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "topographic map art",
    "contour line art",
    "topo poster",
    "mountain poster",
    "climbing gift",
    "hiking poster",
    "elevation map",
    "map art generator",
    "SVG map",
  ],
  authors: [{ name: "topoX", url: GITHUB_URL }],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: { index: true, follow: true },
  category: "design",
};

export const viewport: Viewport = {
  themeColor: "#14181b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${jost.variable} h-full antialiased`}>
      <body suppressHydrationWarning className="min-h-full flex flex-col font-sans font-light">{children}</body>
    </html>
  );
}
