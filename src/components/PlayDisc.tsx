"use client";
import { useRef } from "react";
import type { Track } from "@/content/types";
import { usePlayer, useTicker } from "@/lib/hooks";
import { player, type Loaded } from "@/lib/player";
import { PauseIcon, PlayIcon } from "./icons";
import s from "./PlayDisc.module.css";

const R = 18.5;
const LENGTH = 2 * Math.PI * R;

type PlayDiscProps = { track: Track; release: Loaded["release"]; onPlay?: () => void };

/** Round play button whose ring fills as the preview runs. */
export function PlayDisc({ track, release, onPlay }: PlayDiscProps) {
  const { loaded, status } = usePlayer();
  const ring = useRef<SVGCircleElement>(null);
  const active = loaded?.track.id === track.id;
  const playing = active && status === "playing";
  const loading = active && status === "loading";
  useTicker(() => {
    if (ring.current) ring.current.style.strokeDashoffset = String(LENGTH * (1 - (active ? player.ratio : 0)));
  }, active);

  return (
    <button
      type="button"
      className={s.disc}
      data-loading={loading || undefined}
      aria-label={`${playing || loading ? "Pause" : "Play"} ${track.title}`}
      onClick={() => {
        player.toggle({ track, release });
        onPlay?.();
      }}
    >
      <svg className={s.ring} viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r={R} className={s.rail} />
        <circle ref={ring} cx="20" cy="20" r={R} className={s.fill} strokeDasharray={LENGTH} strokeDashoffset={LENGTH} />
      </svg>
      {playing || loading ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
    </button>
  );
}
