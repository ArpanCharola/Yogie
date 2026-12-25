"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef } from "react";
import { usePlayer } from "@/lib/hooks";
import { player } from "@/lib/player";
import { Cover } from "./Cover";
import { CloseIcon, NextIcon, PauseIcon, PlayIcon, PreviousIcon } from "./icons";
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
  // Everything that must stay clear of the bar uses this one number.
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    const root = document.documentElement;
    if (!open || !el) return;
    const measure = () => root.style.setProperty("--player", `${el.offsetHeight}px`);
    measure();
    const size = new ResizeObserver(measure);
    size.observe(el);
    return () => {
      size.disconnect();
      root.style.removeProperty("--player");
    };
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
        <section ref={bar} className={s.bar} data-player-bar="" aria-label="Player">
          <div className={s.cover}>
            <Cover slug={loaded.release.slug} title={loaded.release.title} sizes="48px" held eager decorative />
          </div>
          <button type="button" className={s.previous} aria-label="Previous song" onClick={() => void player.step(-1)}>
            <PreviousIcon />
          </button>
          <button type="button" className={s.play} data-loading={status === "loading" || undefined} aria-label={busy ? "Pause" : "Play"} onClick={() => player.toggle(loaded)} disabled={failed}>
            {busy ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
          </button>
          <button type="button" className={s.next} aria-label="Next song" onClick={() => void player.step(1)}>
            <NextIcon />
          </button>
          <div className={s.text}>
            <Link href={`/music/${loaded.release.slug}`} className={s.title} lang="hi-Latn">
              {loaded.track.title}
            </Link>
            {failed ? (
              <a className={s.artists} href={loaded.track.spotify} target="_blank" rel="noreferrer">
                No preview. Listen on Spotify
              </a>
            ) : (
              <span className={s.artists}>Preview. {loaded.track.artists}</span>
            )}
          </div>
          <TickRuler title={loaded.track.title} duration={duration} moving={busy} />
          <PlayTime duration={duration} moving={busy} />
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
