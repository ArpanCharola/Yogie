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
