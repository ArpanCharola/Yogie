// Turns the private research catalog into the one public data file the site is built from.
// research/ is not in git, so the generated file is committed and this only runs when the data changes.
import { readFileSync, writeFileSync } from "node:fs";
import type { Catalog, Credits, Release, ReleaseType, Track, Video } from "../src/content/types";

type RawTrack = {
  id: string; title: string; url: string; durationMs: number; explicit: boolean;
  artists: { name: string }[]; previewUrl: string; itunesPreviewUrl: string; itunesUrl: string; videoIds: string[];
};
type RawRelease = {
  slug: string; title: string; url: string; type: string; releaseDate: string;
  primaryArtist: string; itunesUrl: string; tracks: RawTrack[];
};
type RawVideo = {
  id: string; title: string; publishDate: string; durationSeconds: number; width: number; height: number;
  description: string | null; songTitle: string | null; releaseSlug: string | null;
};
type RawReel = { shortcode: string; url: string; caption: string; date: string };
type Raw = {
  artist: { spotify: { url: string; bio: string }; itunes: { url: string }; youtube: { url: string }; instagram: { url: string } };
  releases: RawRelease[]; appearsOn: RawRelease[]; videos: RawVideo[]; shorts: RawVideo[]; reels: RawReel[];
};

const OUT = "src/content/catalog.json";
const raw = JSON.parse(readFileSync("research/catalog.json", "utf8")) as Raw;

const DUPLICATE = "aadat-modd-ep";
const ARTIST_SAYS_EP = "deewane-ki-hadd";
const REISSUE_DATE = "2025-08-29";
const REISSUES = new Set(["the-mean-emcee", "kya-wajah-hai"]);
const DATE_NOTES: Record<string, string> = {
  "for-the-sake-of-rhymes-mixtape-2019": "A mixtape from 2019, by its title.",
  "kya-wajah-hai": "Its videos carry the year 2020.",
  "the-mean-emcee": "Apple Music has some of these songs from March 2021.",
};
// Captions whose first line quotes a song. Lyrics stay off the site, so use the line that is not one.
const CAPTION_OVERRIDE: Record<string, string> = {
  DhLrkqQtteO: "e.g.e.a link in my bio",
  DfUkj4: "a.n.s.f music video out on youtube‼️",
  DeV7c5JNMc_: "Full music video link in my bio ‼️",
  DeM880ntT: "",
};

const formatDate = (iso: string) =>
  new Date(iso.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).replace("Sept", "Sep");

const CREDIT =
  /^(written|performed|composed|produced?|mixed|directed|shot|cinematography|assisted|production design|edit|colour|photography|styled|guitars|keys|backing|artwork|visuals|3d|bike|executive producer|line producer|bts)/i;

function cleanLine(line: string) {
  return line
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\(@[^)]*\)/g, "")
    .replace(/@[\w.]+/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,&])/g, " $1")
    .trim();
}

/** Credit lines of a description, never reading past the point where the lyrics start. */
function creditLines(description: string | null, song: string | null) {
  const head = (description ?? "").split(/^\s*lyrics\b/im)[0];
  return head
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => {
      if (/^follow/i.test(l)) return false;
      const own = song && l.toLowerCase().startsWith(song.toLowerCase()) ? l.slice(song.length).trim() : l;
      return CREDIT.test(own) && !/^(edit|shot) on/i.test(own);
    })
    .map(cleanLine)
    .filter((l) => l.length > 6);
}

const hasLyrics = (v: RawVideo) => /^\s*lyrics\s*:\s*$/im.test(v.description ?? "");

/** The jukebox video lists its credits under "01. Song" headings. */
function creditsBySong(v: RawVideo): Credits[] {
  const audio = (v.description ?? "").split(/^Audio Credits\s*:/im)[1] ?? "";
  const groups: Credits[] = [];
  let current: Credits | null = null;
  for (const line of audio.split("\n").map((l) => l.trim())) {
    const heading = line.match(/^\d\d\.\s+(.+)$/);
    if (heading) groups.push((current = { song: heading[1], lines: [] }));
    else if (/^visual credits/i.test(line)) groups.push((current = { song: "Visuals", lines: [] }));
    else if (current && CREDIT.test(line)) current.lines.push(cleanLine(line));
  }
  return groups;
}

function toTrack(t: RawTrack): Track {
  return {
    id: t.id, title: t.title, artists: t.artists.map((a) => a.name).join(", "), explicit: t.explicit,
    durationMs: t.durationMs, preview: t.previewUrl, fallback: t.itunesPreviewUrl, spotify: t.url, apple: t.itunesUrl,
  };
}

const TYPES: Record<string, ReleaseType> = { album: "Album", ep: "EP", single: "Single" };

function toRelease(r: RawRelease): Release {
  const ids = new Set(r.tracks.flatMap((t) => t.videoIds));
  const own = (v: RawVideo) => ids.has(v.id) || v.releaseSlug === r.slug;
  const videos = raw.videos.filter(own);
  const reissue = r.releaseDate === REISSUE_DATE || REISSUES.has(r.slug);

  const credits: Credits[] = [];
  for (const v of videos.filter((v) => v.releaseSlug === r.slug)) credits.push(...creditsBySong(v));
  for (const t of r.tracks) {
    for (const v of videos.filter((v) => t.videoIds.includes(v.id))) {
      const lines = creditLines(v.description, v.songTitle);
      if (!lines.length) continue;
      const entry: Credits = { song: t.title, lines };
      if (hasLyrics(v)) entry.lyricsUrl = `https://www.youtube.com/watch?v=${v.id}`;
      credits.push(entry);
    }
  }

  const guest = r.primaryArtist !== "Yogie";
  return {
    slug: r.slug, title: r.title, type: r.slug === ARTIST_SAYS_EP ? "EP" : TYPES[r.type], date: r.releaseDate,
    artist: guest ? r.primaryArtist : "Yogie", withYogie: guest,
    dateLabel: `${reissue ? "On Spotify since" : "Released"} ${formatDate(r.releaseDate)}`,
    ...(DATE_NOTES[r.slug] ? { dateNote: DATE_NOTES[r.slug] } : {}),
    reissue, spotify: r.url, apple: r.itunesUrl.split("?")[0], tracks: r.tracks.map(toTrack), credits,
    videoIds: videos.map((v) => v.id), shortIds: raw.shorts.filter(own).map((v) => v.id),
  };
}

function toVideo(v: RawVideo, short: boolean): Video {
  // Titles are either "song - artists" (2026 singles) or "artists - song".
  const parts = v.title.split(" - ");
  const song = v.songTitle ?? v.title;
  const groups = creditsBySong(v);
  const lines = creditLines(v.description, v.songTitle);
  const credits = groups.length ? groups : lines.length ? [{ song: "", lines }] : [];
  return {
    id: v.id, title: v.title, song,
    artists: parts.length === 2 && parts[0] === song ? parts[1] : (parts[0] ?? ""),
    date: v.publishDate, dateLabel: formatDate(v.publishDate),
    ratio: Math.round((v.width / v.height) * 1000) / 1000, durationSeconds: v.durationSeconds,
    credits: short ? [] : credits, short,
  };
}

function reelCaption(r: RawReel) {
  const key = Object.keys(CAPTION_OVERRIDE).find((k) => r.shortcode.startsWith(k));
  if (key !== undefined) return CAPTION_OVERRIDE[key];
  return r.caption.split("\n")[0].split(/[#[]/)[0].trim();
}

const byNewest = <T extends { date: string }>(items: T[]) =>
  items.map((v, i) => ({ v, i })).sort((a, b) => b.v.date.localeCompare(a.v.date) || a.i - b.i).map((x) => x.v);

const catalog: Catalog = {
  releases: byNewest(raw.releases.filter((r) => r.slug !== DUPLICATE).map(toRelease)),
  appearsOn: byNewest(raw.appearsOn.map(toRelease)),
  videos: byNewest(raw.videos.map((v) => toVideo(v, false))),
  shorts: byNewest(raw.shorts.map((v) => toVideo(v, true))),
  reels: raw.reels.map((r) => ({
    code: r.shortcode, url: r.url, date: r.date, dateLabel: formatDate(r.date), caption: reelCaption(r),
  })),
  links: {
    spotify: raw.artist.spotify.url, apple: raw.artist.itunes.url,
    youtube: raw.artist.youtube.url, instagram: raw.artist.instagram.url,
  },
};

const json = JSON.stringify(catalog, null, 1);
const fail = (why: string): never => {
  throw new Error(`build-content: ${why}`);
};

const trackCount = catalog.releases.reduce((n, r) => n + r.tracks.length, 0);
if (catalog.releases.length !== 23 || trackCount !== 67) fail(`expected 23 releases and 67 tracks, got ${catalog.releases.length} and ${trackCount}`);
if (/[\u0900-\u097F]/.test(json)) fail("Devanagari text in the output");
if (/monthlyListeners|followers|subscribers|playCount|"views"|"likes"/i.test(json)) fail("audience numbers in the output");
// The biography names the artist; the site must not. The name is read here, never written down.
const legalName = raw.artist.spotify.bio.match(/(\S+) (\S+) aka /) ?? fail("could not find the name to check for");
for (const word of legalName.slice(1)) if (json.toLowerCase().includes(word.toLowerCase())) fail("the legal name is in the output");
// A run of lyric lines would show up as the text that follows "Lyrics :" in a description.
for (const v of raw.videos.filter(hasLyrics)) {
  const lyric = (v.description ?? "").split(/^\s*lyrics\s*:\s*$/im)[1] ?? "";
  for (const line of lyric.split("\n").map((l) => l.trim()).filter((l) => l.length > 18))
    if (json.includes(JSON.stringify(line).slice(1, -1))) fail(`lyric text from ${v.id} is in the output`);
}

writeFileSync(OUT, json + "\n");
console.log(`${OUT}: ${catalog.releases.length} releases, ${trackCount} tracks, ${catalog.videos.length} videos, ${catalog.shorts.length} shorts, ${catalog.reels.length} reels, ${Math.round(json.length / 1024)} KB`);
