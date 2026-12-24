import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { PlayerBar } from "@/components/PlayerBar";
import { StageCanvas } from "@/components/StageCanvas";
import { SiteEffects } from "@/components/SiteEffects";
import { catalog } from "@/content";
import { SITE_URL } from "@/lib/site";
import { VIEW_MODE_SCRIPT } from "@/lib/view-mode";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

const [release] = catalog.releases;
const newest = { release: { slug: release.slug, title: release.title }, track: release.tracks[0] };

const description =
  "Yogie is a rapper, composer and songwriter from Mumbai. Take the CDs off the shelf, turn a disc and hear the song move.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Yogie. Rapper, Mumbai.", template: "%s" },
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Yogie", title: "Yogie. Rapper, Mumbai.", description, images: ["/img/share/site.jpg"] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0a0a0a", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={archivo.variable} data-view="flat" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: VIEW_MODE_SCRIPT }} />
      </head>
      <body>
        <a className="skip button" href="#main">
          Skip to content
        </a>
        <Header links={catalog.links} />
        <main id="main" tabIndex={-1} style={{ outline: "none" }}>
          {children}
        </main>
        <Footer links={catalog.links} newest={newest} />
        <StageCanvas />
        <PlayerBar />
        <SiteEffects />
      </body>
    </html>
  );
}
