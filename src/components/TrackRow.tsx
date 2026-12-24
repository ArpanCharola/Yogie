"use client";
import type { Track } from "@/content/types";
import { clock } from "@/lib/format";
import { usePlayer } from "@/lib/hooks";
import type { Loaded } from "@/lib/player";
import { PlayDisc } from "./PlayDisc";
import { Title } from "./Title";
import s from "./TrackRow.module.css";

type TrackRowProps = { track: Track; release: Loaded["release"]; onPlay?: () => void };

export function TrackRow({ track, release, onPlay }: TrackRowProps) {
  const { loaded, status } = usePlayer();
  const active = loaded?.track.id === track.id;
  const failed = active && status === "error";
  return (
    <li className={s.row} data-active={(active && !failed) || undefined}>
      {failed ? <span className={s.failed} aria-hidden="true" /> : <PlayDisc track={track} release={release} onPlay={onPlay} />}
      <span className={s.text}>
        <span className={s.title} lang="hi-Latn">
          <Title>{track.title}</Title>
          {track.explicit && (
            <span className={s.explicit} role="img" aria-label="Explicit">
              E
            </span>
          )}
        </span>
        <span className={s.artists}>{failed ? "Preview unavailable" : track.artists}</span>
      </span>
      <span className={`${s.time} num`}>{clock(track.durationMs / 1000)}</span>
      <span className={s.stores}>
        <a href={track.spotify} target="_blank" rel="noreferrer" aria-label={`${track.title} on Spotify`}>
          Spotify
        </a>
        <a href={track.apple} target="_blank" rel="noreferrer" aria-label={`${track.title} on Apple Music`}>
          Apple
        </a>
      </span>
    </li>
  );
}

export function TrackList({ tracks, release, onPlay }: { tracks: Track[]; release: Loaded["release"]; onPlay?: (t: Track) => void }) {
  return (
    <ol className={s.list}>
      {tracks.map((t) => (
        <TrackRow key={t.id} track={t} release={release} onPlay={onPlay && (() => onPlay(t))} />
      ))}
    </ol>
  );
}
