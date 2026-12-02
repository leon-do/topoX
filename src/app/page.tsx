import Link from "next/link";
import { HeroSlider } from "@/components/HeroSlider";
import { primaryButton } from "@/components/buttons";
import { GITHUB_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

// Structured data so search engines know this is a free web app.
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  sameAs: [GITHUB_URL],
};

const FEATURES = [
  {
    title: "Anywhere on Earth",
    body: "Search for a peak, crag, park or trail, then pan, zoom, resize and rotate the frame around the terrain you love.",
  },
  {
    title: "Real elevation data",
    body: "Every line is a contour of equal height, traced from open global terrain data.",
  },
  {
    title: "Make it yours",
    body: "Choose the line spacing in meters, the line color and the background, from solid to fully transparent.",
  },
  {
    title: "Ready to print",
    body: "Download as SVG for print shops and pen plotters, or as PNG or JPEG for shirts, posters and album covers.",
  },
];

const STEPS = [
  ["Frame", "Search the map and fit the frame around your area."],
  ["Style", "Drag the slider to compare map and art while you tune spacing, color and background."],
  ["Export", "Download a high-resolution SVG, PNG or JPEG."],
];

const eyebrow = "text-[11px] uppercase tracking-[0.35em] text-muted";
const heading = "font-display font-light uppercase tracking-[0.2em]";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <script
        type="application/ld+json"
        // JSON.stringify output with "<" escaped, so it can't close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <span className={`${heading} text-lg normal-case`}>topoX</span>
          <Link href="/map" className="text-xs uppercase tracking-[0.25em] text-muted hover:text-paper">
            Open the map
          </Link>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-6 py-14 lg:grid-cols-[1fr_1.8fr] lg:py-20">
        <div>
          <p className={eyebrow}>For climbers, hikers &amp; dirtbags</p>
          <h1 className={`${heading} mt-5 text-4xl leading-tight sm:text-5xl`}>
            Your mountain,
            <br />
            in lines
          </h1>
          <p className="mt-6 max-w-prose text-lg leading-relaxed text-muted">
            Turn real terrain into minimal topographic line art. Pick a place, style the lines, and print it
            on a poster, a shirt or an album cover.
          </p>
          <Link href="/map" className={`${primaryButton} mt-10 inline-block px-10 py-3.5`}>
            Start
          </Link>
        </div>

        {/* The hero is styled like a finished poster: art on top, caption strip below. */}
        <figure className="shadow-2xl ring-1 ring-line">
          <HeroSlider />
          <figcaption className="grid grid-cols-[auto_1fr_auto] items-center gap-3 bg-ink px-3 py-4 text-paper sm:grid-cols-[1fr_auto_1fr] sm:gap-4 sm:px-5 sm:py-5">
            <span className="text-[10px] whitespace-nowrap tracking-[0.1em] text-paper/80 sm:text-xs sm:tracking-[0.15em]">
              965 ft
            </span>
            <span className="text-center">
              <span className={`${heading} block text-sm leading-snug sm:text-xl`}>
                Reimers Ranch
              </span>
            </span>
            <span className="text-right text-[10px] leading-relaxed whitespace-nowrap tracking-[0.1em] text-paper/80 sm:text-xs sm:tracking-[0.15em]">
              30° 21′ 42″ N
              <br />
              98° 07′ 31″ W
            </span>
          </figcaption>
        </figure>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title}>
              <div className="mb-4 h-px w-10 bg-paper/60" />
              <h2 className={`${heading} text-sm`}>{f.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto max-w-7xl px-6 py-16">
          <h2 className={`${heading} text-sm`}>How it works</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-3">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="border border-line p-6">
                <span className={`${heading} text-3xl text-paper/60`}>0{i + 1}</span>
                <h3 className={`${heading} mt-3 text-sm`}>{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="mt-auto border-t border-line px-6 py-8 text-center text-[11px] tracking-wide text-muted">
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-paper/80 hover:text-paper"
        >
          <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
          GitHub
        </a>
        <p className="mt-4">
          Elevation: Mapzen Terrain Tiles on AWS (SRTM, USGS 3DEP, GMTED2010, ETOPO1 and others). Map: ©
          OpenStreetMap contributors, © OpenTopoMap (CC-BY-SA). Search: Nominatim.
        </p>
      </footer>
    </main>
  );
}
