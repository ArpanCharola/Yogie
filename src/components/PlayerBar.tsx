"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePlayer } from "@/lib/hooks";
import { player } from "@/lib/player";
import { Cover } from "./Cover";
import { CloseIcon, PauseIcon, PlayIcon } from "./icons";
import { PlayTime, TickRuler } from "./TickRuler";
import s from "./PlayerBar.module.css";

/** Lives in the root layout, so a preview keeps running while pages change. */
export function PlayerBar() {
  const { loaded, status, duration } = usePlayer();
  const audio = useRef<HTMLAudioElement>(null);
  const open = loaded !== null;
  useEffect(() => {
    if (audio.current) player.attach(audio.current);
  }, []);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-player", open);
  }, [open]);

  const busy = status === "playing" || status === "loading";
  const failed = status === "error";
  const live = failed ? "Preview unavailable. Listen on Spotify." : status === "playing" ? `Playing ${loaded?.track.title}` : "";

  return (
    <>
      <audio ref={audio} crossOrigin="anonymous" preload="none" />
      <p className="sr" role="status">
        {live}
      </p>
      {loaded && (
        <section className={s.bar} aria-label="Player">
          <div className={s.cover}>
            <Cover slug={loaded.release.slug} title={loaded.release.title} sizes="48px" held eager decorative />
          </div>
          <button type="button" className={s.play} data-loading={status === "loading" || undefined} aria-label={busy ? "Pause" : "Play"} onClick={() => player.toggle(loaded)} disabled={failed}>
            {busy ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
          </button>
          <div className={s.text}>
            <Link href={`/music/${loaded.release.slug}`} className={s.title} lang="hi-Latn">
              {loaded.track.title}
            </Link>
            <span className={s.artists}>{failed ? "Preview unavailable. Listen on Spotify." : `Preview. ${loaded.track.artists}`}</span>
          </div>
          <TickRuler title={loaded.track.title} duration={duration} moving={status === "playing"} />
          <PlayTime duration={duration} moving={status === "playing"} />
          <div className={s.stores}>
            <a href={loaded.track.spotify} target="_blank" rel="noreferrer">
              Spotify
            </a>
            <a href={loaded.track.apple} target="_blank" rel="noreferrer">
              Apple Music
            </a>
          </div>
          <button type="button" className={s.close} aria-label="Close player" onClick={() => player.close()}>
            <CloseIcon />
          </button>
        </section>
      )}
    </>
  );
}
