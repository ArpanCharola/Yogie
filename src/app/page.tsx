import { About } from "@/components/About";
import { HomeStage } from "@/components/HomeStage";
import { HomeVideos } from "@/components/HomeVideos";
import { Reels } from "@/components/Reels";
import { catalog, toPlates } from "@/content";
import { SITE_URL } from "@/lib/site";

const { releases, videos, reels, links } = catalog;
const newestSong = videos[0].song;
const heroTrack = releases[0].tracks.find((t) => t.title === newestSong) ?? releases[0].tracks[0];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "MusicGroup",
  name: "Yogie",
  url: SITE_URL,
  genre: "Hip-Hop",
  sameAs: Object.values(links),
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <HomeStage releases={releases} heroTrackId={heroTrack.id} />
      <HomeVideos plates={toPlates(videos).slice(0, 12)} total={videos.length} />
      <Reels reels={reels} profile={links.instagram} />
      <About links={links} />
    </>
  );
}
