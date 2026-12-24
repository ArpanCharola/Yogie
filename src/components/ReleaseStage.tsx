"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Release } from "@/content/types";
import { plural } from "@/lib/format";
import { useIsLoadedRelease, usePlayer } from "@/lib/hooks";
import { player } from "@/lib/player";
import type { CdAnchor } from "@/three/cd-stage";
import { CdObject } from "./CdObject";
import { CopyLink } from "./CopyLink";
import { Title } from "./Title";
import { TrackList } from "./TrackRow";
import { useCdStage } from "./useCdStage";
import s from "./ReleaseStage.module.css";

export function ReleaseStage({ release }: { release: Release }) {
  const [index, setIndex] = useState(0);
  const [time, setTime] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const cd = useRef<CdAnchor>(null);
  const { loaded } = usePlayer();
  const isLoaded = useIsLoadedRelease(release.slug);
  const playingIndex = isLoaded ? release.tracks.findIndex((t) => t.id === loaded?.track.id) : -1;
  const track = release.tracks[playingIndex >= 0 ? playingIndex : index];

  const { getStage, ready } = useCdStage({
    root, host, hero: cd, releases: [release], release, track,
    onState: () => undefined,
    // Arrival is the moment the cover is first held: it opens and gains its colour together.
    onReady: (st) => st.setColour(true),
  });
  useEffect(() => getStage()?.setTrack(track), [getStage, track, ready]);

  const choose = useCallback((id: string) => setIndex(release.tracks.findIndex((t) => t.id === id)), [release]);

  return (
    <div className={`${s.layout} wrap`}>
      <div className={s.visual}>
        <div ref={root} className={s.stage}>
          <div className={s.cd}>
            <CdObject ref={cd} release={release} track={track} covered={ready} held interactive onScrub={setTime} />
          </div>
          <div ref={host} className={s.canvas} />
        </div>
      </div>
      <div className={s.text}>
        <Link href="/#shelf" className={`${s.back} link ui`}>
          The shelf
        </Link>
        <h1 className={`${s.title} subtitle`} lang="hi-Latn" data-long={release.title.length > 24 || undefined}>
          {time ? (
            <>
              <span className="sr">{release.title}</span>
              <span className="num" aria-hidden="true">
                {time}
              </span>
            </>
          ) : (
            <Title>{release.title}</Title>
          )}
        </h1>
        <p className={s.by}>
          {release.artist}
          {release.withYogie && <span className="muted"> with Yogie</span>}
        </p>
        <p className={`${s.meta} small muted`}>
          {release.type}, {plural(release.tracks.length, "track")}. {release.dateLabel}. {release.dateNote}
        </p>
        <TrackList tracks={release.tracks} release={{ slug: release.slug, title: release.title }} onPlay={(t) => choose(t.id)} />
        <div className={s.actions}>
          <a className="button" href={release.spotify} target="_blank" rel="noreferrer" onClick={() => player.pause()}>
            Listen on Spotify
          </a>
          <a className="button ghost" href={release.apple} target="_blank" rel="noreferrer" onClick={() => player.pause()}>
            Listen on Apple Music
          </a>
          <CopyLink />
        </div>
      </div>
    </div>
  );
}
