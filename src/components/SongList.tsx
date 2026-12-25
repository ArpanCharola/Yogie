"use client";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import type { Release, ReleaseType } from "@/content/types";
import { fold, plural } from "@/lib/format";
import { Cover } from "./Cover";
import { Title } from "./Title";
import { TrackList } from "./TrackRow";
import s from "./SongList.module.css";

const FILTERS: { label: string; type: ReleaseType | null }[] = [
  { label: "All", type: null },
  { label: "Albums", type: "Album" },
  { label: "EPs", type: "EP" },
  { label: "Singles", type: "Single" },
];

/** Keeps a release when its title matches, otherwise only its matching tracks. */
function search(releases: Release[], matches: (text: string) => boolean, type: ReleaseType | null) {
  return releases.flatMap((r) => {
    if (type && r.type !== type) return [];
    if (matches(r.title)) return [r];
    const tracks = r.tracks.filter((t) => matches(`${t.title} ${t.artists}`));
    return tracks.length ? [{ ...r, tracks }] : [];
  });
}

/** The whole query as one string first; if nothing holds it, every word of it in any order. */
function searchAll(lists: [Release[], Release[]], query: string, type: ReleaseType | null) {
  const whole = fold(query);
  const run = (matches: (text: string) => boolean) => lists.map((l) => search(l, matches, type));
  const exact = run((text) => fold(text).includes(whole));
  if (!whole || exact.some((l) => l.length)) return exact;
  const words = query.split(/\s+/).map(fold).filter(Boolean);
  return run((text) => words.every((w) => fold(text).includes(w)));
}

export function SongList({ releases, appearsOn }: { releases: Release[]; appearsOn: Release[] }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<ReleaseType | null>(null);
  const wanted = useDeferredValue(query);
  const [shown, guests] = useMemo(() => searchAll([releases, appearsOn], wanted, type), [releases, appearsOn, wanted, type]);
  const count = [...shown, ...guests].reduce((n, r) => n + r.tracks.length, 0);

  return (
    <>
      <div className={s.tools}>
        <div className={s.field}>
          <label htmlFor="song-search" className="small">
            Find a song or artist
          </label>
          <input id="song-search" type="search" autoComplete="off" spellCheck={false} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className={s.filters} role="group" aria-label="Show">
          {FILTERS.map((f) => (
            <button key={f.label} type="button" className="ui" aria-pressed={type === f.type} onClick={() => setType(f.type)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <p className="sr" role="status">
        {wanted || type ? `${plural(count, "track")} shown` : ""}
      </p>
      {count === 0 && (
        <div className={s.empty}>
          <p className="subtitle">No song matches “{wanted}”.</p>
          <button
            type="button"
            className="button"
            onClick={() => {
              setQuery("");
              setType(null);
            }}
          >
            Clear search
          </button>
        </div>
      )}
      {shown.map((r) => (
        <ReleaseGroup key={r.slug} release={r} />
      ))}
      {guests.length > 0 && (
        <>
          <h2 className={s.guests}>On other artists’ releases</h2>
          {guests.map((r) => (
            <ReleaseGroup key={r.slug} release={r} />
          ))}
        </>
      )}
    </>
  );
}

function ReleaseGroup({ release }: { release: Release }) {
  const { slug, title } = release;
  return (
    <section className={s.release} aria-labelledby={`r-${slug}`}>
      <div className={s.info}>
        <Link href={`/music/${slug}`} className={s.cover} tabIndex={-1} aria-hidden="true">
          <Cover slug={slug} title={title} sizes="(min-width: 1200px) 200px, (min-width: 768px) 160px, 96px" decorative />
        </Link>
        <div className={s.about}>
          <h3 id={`r-${slug}`} className={s.title} lang="hi-Latn">
            <Link href={`/music/${slug}`}>
              <Title>{title}</Title>
            </Link>
          </h3>
          <p className="small muted">
            {release.withYogie && `${release.artist} with Yogie. `}
            {release.type}. {release.dateLabel}
          </p>
        </div>
      </div>
      <TrackList tracks={release.tracks} release={{ slug, title }} />
    </section>
  );
}
