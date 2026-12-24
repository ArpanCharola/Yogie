import data from "./catalog.json";
import type { Catalog, Release, Video } from "./types";

export const catalog = data as Catalog;
export const allReleases: Release[] = [...catalog.releases, ...catalog.appearsOn];

const videoById = new Map([...catalog.videos, ...catalog.shorts].map((v) => [v.id, v]));

export const getRelease = (slug: string) => allReleases.find((r) => r.slug === slug);
export const getVideos = (ids: string[]) => ids.map((id) => videoById.get(id)).filter((v): v is Video => Boolean(v));

/** Neighbours on the shelf. Guest releases are not on it, so they lead to its two ends. */
export function getNeighbours(slug: string): Release[] {
  const shelf = catalog.releases;
  const i = shelf.findIndex((r) => r.slug === slug);
  if (i < 0) return [shelf[shelf.length - 1], shelf[0]];
  return [shelf[(i - 1 + shelf.length) % shelf.length], shelf[(i + 1) % shelf.length]];
}

/** One strip of the film wall: a video, or a release whose songs each have one. */
export type Plate = { id: string; title: string; videos: Video[] };

/** Videos uploaded on one day, one for every song of a release, become a single plate in track order. */
export function toPlates(videos: Video[]): Plate[] {
  const plates: Plate[] = [];
  for (const v of videos) {
    const album = catalog.releases.find((r) => r.tracks.length > 1 && r.videoIds.length === r.tracks.length && r.videoIds.includes(v.id));
    const together = album ? getVideos(album.videoIds) : [];
    if (!album || together.some((t) => t.date !== v.date)) plates.push({ id: v.id, title: v.song, videos: [v] });
    else if (!plates.some((p) => p.id === album.slug)) {
      const order = album.tracks.map((t) => t.title.toLowerCase());
      const place = (x: Video) => order.indexOf(x.song.toLowerCase());
      plates.push({ id: album.slug, title: album.title, videos: together.sort((a, b) => place(a) - place(b)) });
    }
  }
  return plates;
}
