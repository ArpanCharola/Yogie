"use client";
import Link from "next/link";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type RefObject } from "react";
import type { Release } from "@/content/types";
import { coverSrc } from "@/lib/format";
import { usePlayer, useTicker } from "@/lib/hooks";
import { player } from "@/lib/player";
import { spineTone } from "@/lib/spine";
import s from "./Shelf.module.css";

type ShelfProps = {
  ref: RefObject<(HTMLAnchorElement | null)[]>;
  releases: Release[];
  /** WebGL has printed the spines, so the HTML ones become invisible. They stay the controls. */
  drawn: boolean;
  /** A case is open in front of the shelf. */
  away: boolean;
  onHover: (index: number | null) => void;
  onPull: (index: number) => void;
};

export function Shelf({ ref, releases, drawn, away, onHover, onPull }: ShelfProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [entry, setEntry] = useState(0);
  const { loaded, status } = usePlayer();
  const list = useRef<HTMLOListElement>(null);
  // In 3D the stage draws this line itself.
  useTicker(() => list.current?.style.setProperty("--played", player.ratio.toFixed(3)), !drawn && status === "playing");
  const heading = hovered === null ? "The shelf" : releases[hovered].title;

  const hover = (i: number | null) => {
    setHovered(i);
    onHover(i);
  };

  const click = (e: MouseEvent, i: number) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setHovered(null);
    setEntry(i);
    onPull(i);
  };

  const key = (e: KeyboardEvent, i: number) => {
    const last = releases.length - 1;
    const next = Math.min(last, i + 1);
    const previous = Math.max(0, i - 1);
    const to: Record<string, number> = { ArrowRight: next, ArrowDown: next, ArrowLeft: previous, ArrowUp: previous, Home: 0, End: last };
    if (!(e.key in to)) return;
    e.preventDefault();
    setEntry(to[e.key]);
    ref.current[to[e.key]]?.focus();
  };

  return (
    <div className={s.shelf} data-drawn={drawn || undefined} data-shelf="" data-away={away || undefined} inert={away}>
      <div className={s.top}>
        <h2 className={s.title} data-long={heading.length > 22 || undefined} aria-label="The shelf">
          {heading}
        </h2>
        <div className={s.info}>
          <p className="small">
            {releases.length} releases<span className={s.order}>, newest first</span>. <span className={s.mouseOnly}>Pull one out.</span>
            <span className={s.touchOnly}>Tap one.</span>
          </p>
          <Link href="/music" className="link ui">
            All songs as a list
          </Link>
        </div>
      </div>
      <ol ref={list} className={s.spines} onPointerLeave={() => hover(null)}>
        {releases.map((r, i) => {
          const tone = spineTone(i);
          return (
            <li key={r.slug}>
              <a
                ref={(el) => {
                  ref.current[i] = el;
                }}
                href={`/music/${r.slug}`}
                className={s.spine}
                data-playing={r.slug === loaded?.release.slug || undefined}
                style={{ "--paper-tone": tone.paper, "--ink-tone": tone.ink } as CSSProperties}
                tabIndex={i === entry ? 0 : -1}
                onClick={(e) => click(e, i)}
                onPointerEnter={(e) => e.pointerType === "mouse" && hover(i)}
                onFocus={(e) => {
                  setEntry(i);
                  if (e.currentTarget.matches(":focus-visible")) hover(i);
                }}
                onBlur={() => hover(null)}
                onKeyDown={(e) => key(e, i)}
              >
                <img src={coverSrc(r.slug, 96)} alt="" loading="lazy" width={96} height={96} />
                <span className={s.spineTitle} lang="hi-Latn" data-long={r.title.length > 24 || undefined}>
                  {r.title}
                </span>
                <span className={s.spineArtist}>{r.artist}</span>
                {r.slug === loaded?.release.slug && <span className="sr">{status === "playing" ? "Playing now" : "In the player"}</span>}
                {!r.reissue && <span className={s.spineYear}>{r.date.slice(0, 4)}</span>}
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
