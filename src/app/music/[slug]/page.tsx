import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinerNotes } from "@/components/LinerNotes";
import { NextOnShelf } from "@/components/NextOnShelf";
import { ReleaseStage } from "@/components/ReleaseStage";
import { ReleaseVideos } from "@/components/ReleaseVideos";
import { allReleases, catalog, getNeighbours, getRelease, getVideos } from "@/content";
import { plural } from "@/lib/format";
import { SITE_URL } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => allReleases.map((r) => ({ slug: r.slug }));

export async function generateMetadata({ params }: PageProps<"/music/[slug]">): Promise<Metadata> {
  const release = getRelease((await params).slug);
  if (!release) return {};
  const title = `${release.title} by ${release.withYogie ? `${release.artist} with Yogie` : "Yogie"}`;
  const extra = release.credits.length ? "Listen to previews and read the credits." : "Listen to previews.";
  const description = `${release.type}, ${plural(release.tracks.length, "track")}. ${extra}`;
  const path = `/music/${release.slug}`;
  return {
    title, description, alternates: { canonical: path },
    openGraph: { type: "music.album", title, description, url: path, images: [`/img/share/${release.slug}.jpg`] },
  };
}

export default async function ReleasePage({ params }: PageProps<"/music/[slug]">) {
  const release = getRelease((await params).slug);
  if (!release) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "MusicAlbum",
    name: release.title,
    url: `${SITE_URL}/music/${release.slug}`,
    image: `${SITE_URL}/img/cover/${release.slug}-1024.webp`,
    byArtist: { "@type": "MusicGroup", name: release.artist, ...(release.withYogie ? {} : { sameAs: Object.values(catalog.links) }) },
    ...(release.reissue ? {} : { datePublished: release.date }),
    numTracks: release.tracks.length,
    sameAs: [release.spotify, release.apple],
    track: release.tracks.map((t) => ({ "@type": "MusicRecording", name: t.title, url: t.spotify, duration: `PT${Math.round(t.durationMs / 1000)}S` })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section data-tone="ink">
        <ReleaseStage release={release} place={catalog.releases.indexOf(release)} count={catalog.releases.length} />
      </section>
      <LinerNotes credits={release.credits} />
      <ReleaseVideos videos={getVideos(release.videoIds)} shorts={getVideos(release.shortIds)} />
      <NextOnShelf releases={getNeighbours(release.slug)} />
    </>
  );
}
