export type ReleaseType = "Album" | "EP" | "Single";

export type Track = {
  id: string;
  title: string;
  artists: string;
  explicit: boolean;
  durationMs: number;
  /** Spotify MP3, tried first because every browser can decode it. */
  preview: string;
  /** Apple AAC, used when the MP3 fails. */
  fallback: string;
  spotify: string;
  apple: string;
};

export type Credits = {
  /** Empty where a video has only one song and needs no heading. */
  song: string;
  lines: string[];
  /** Set when the YouTube description holds the lyrics. The site links there and never prints them. */
  lyricsUrl?: string;
};

export type Release = {
  slug: string;
  title: string;
  type: ReleaseType;
  date: string;
  artist: string;
  withYogie: boolean;
  dateLabel: string;
  dateNote?: string;
  /** True when Spotify's date is a re-upload, so it must not be presented as the release date. */
  reissue: boolean;
  spotify: string;
  apple: string;
  tracks: Track[];
  credits: Credits[];
  videoIds: string[];
  shortIds: string[];
};

export type Video = {
  id: string;
  title: string;
  song: string;
  artists: string;
  date: string;
  dateLabel: string;
  ratio: number;
  durationSeconds: number;
  credits: Credits[];
  short: boolean;
};

export type Reel = { code: string; url: string; date: string; dateLabel: string; caption: string };

export type Catalog = {
  releases: Release[];
  appearsOn: Release[];
  videos: Video[];
  shorts: Video[];
  reels: Reel[];
  links: { spotify: string; apple: string; youtube: string; instagram: string };
};
