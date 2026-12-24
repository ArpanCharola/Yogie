"use client";
import Link from "next/link";
import { useEffect, useRef, type Ref } from "react";
import type { Release, Track } from "@/content/types";
import { lockScroll } from "@/lib/scroll";
import type { CdAnchor } from "@/three/cd-stage";
import { CdObject } from "./CdObject";
import { Title } from "./Title";
import { TrackList } from "./TrackRow";
import s from "./HeldCase.module.css";

/** Where there is no room beside the shelf, the open case takes the whole screen. HeldCase.module.css has the same query. */
export const SHEET = "(max-width: 1023px), (max-height: 520px)";

type HeldCaseProps = {
  ref: Ref<CdAnchor>;
  release: Release;
  track: Track;
  open: boolean;
  arrived: boolean;
  covered: boolean;
  sheet: boolean;
  time: string | null;
  onScrub: (time: string | null) => void;
  onChoose: (track: Track) => void;
  onSkip: () => void;
  onClose: () => void;
};

/** The case that was pulled out: the CD on one side, its songs on the other. */
export function HeldCase({ ref, release, track, open, arrived, covered, sheet, time, onScrub, onChoose, onSkip, onClose }: HeldCaseProps) {
  const close = useRef(onClose);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [release, open]);

  // As a sheet it covers the page, so nothing behind it may scroll or take focus.
  useEffect(() => {
    if (!open || !sheet) return;
    const unlock = lockScroll();
    const behind = document.querySelectorAll("#main > :not([data-music]), footer, [data-site-header]");
    behind.forEach((el) => el.toggleAttribute("inert", true));
    document.documentElement.toggleAttribute("data-sheet", true);
    return () => {
      behind.forEach((el) => el.toggleAttribute("inert", false));
      document.documentElement.toggleAttribute("data-sheet", false);
      unlock();
    };
  }, [open, sheet]);

  return (
    <div className={s.held} data-held="" data-open={open || undefined} data-arrived={arrived || undefined} inert={!open} onClick={() => !arrived && onSkip()}>
      <div className={s.cd}>
        <CdObject ref={ref} release={release} track={track} covered={covered} held={open} interactive={open && arrived} onScrub={onScrub} />
      </div>
      <button type="button" className={`${s.close} button ghost`} onClick={onClose}>
        Put it back
      </button>
      <div ref={panel} className={s.panel} role="group" aria-label={release.title}>
        <h3 className="subtitle" lang="hi-Latn" data-long={release.title.length > 24 || undefined}>
          {time ? <span className="num">{time}</span> : <Title>{release.title}</Title>}
        </h3>
        <p className={s.by}>
          {release.artist}
          {release.withYogie && <span className="muted"> with Yogie</span>}
        </p>
        <p className="small muted">
          {release.type}. {release.dateLabel}.
        </p>
        <div className={s.tracks}>
          <TrackList tracks={release.tracks} release={{ slug: release.slug, title: release.title }} onPlay={onChoose} />
        </div>
        <Link href={`/music/${release.slug}`} className={`${s.more} button`}>
          Open release
        </Link>
      </div>
    </div>
  );
}
