"use client";
import { useCallback, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Reel } from "@/content/types";
import { EmbedOverlay } from "./EmbedOverlay";
import { Mark } from "./Mark";
import { PICTURES } from "@/lib/format";
import s from "./Reels.module.css";

const poster = (code: string, w: 360 | 720) => `/img/reel/${code}-${w}.webp${PICTURES}`;
/** The same still, fitted to a page of the booklet. */
const page = (code: string, w: 360 | 720) => `/img/reel/${code}-page-${w}.webp${PICTURES}`;
const DRAG_PX = 6;

/** The reels are the pages of a CD booklet folded like a concertina, which opens as the page scrolls. */
export function Reels({ reels, profile }: { reels: Reel[]; profile: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const table = useRef<HTMLDivElement>(null);
  const pages = useRef<(HTMLButtonElement | null)[]>([]);
  /** The booklet comes back open at the reel that was seen last. */
  const turnTo = useCallback((i: number) => {
    const leaf = pages.current[i]?.parentElement;
    if (!leaf || !table.current) return;
    table.current.scrollLeft = leaf.offsetLeft + leaf.offsetWidth / 2 - table.current.clientWidth / 2;
    pages.current[i]?.focus({ preventScroll: true });
  }, []);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button === 0) drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.buttons === 0) return;
    const by = e.clientX - d.x;
    if (!d.moved && Math.abs(by) < DRAG_PX) return;
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
    d.moved = true;
    e.currentTarget.scrollLeft = d.left - by;
  };

  return (
    <section id="reels" className={`${s.section} section`} data-tone="paper" aria-labelledby="reels-title">
      <div className="wrap">
        <h2 id="reels-title" className={`${s.heading} heading`}>
          Reels
        </h2>
      </div>
      <div
        ref={table}
        className={s.table}
        onPointerDown={down}
        onPointerMove={move}
        // A drag ends in a click on whatever lies under the pointer.
        onClickCapture={(e) => {
          if (drag.current?.moved && e.detail > 0) {
            e.preventDefault();
            e.stopPropagation();
          }
          drag.current = null;
        }}
      >
        <ol className={s.booklet} data-fold="">
          <li className={s.leaf} style={{ "--i": 0 } as CSSProperties}>
            <a className={`${s.page} ${s.front}`} href={profile} target="_blank" rel="noreferrer" draggable={false}>
              <Mark className={s.mark} />
              <span>
                The latest ten from Instagram.
                <b>@yogiemusic</b>
              </span>
            </a>
          </li>
          {reels.map((r, i) => (
            <li key={r.code} className={s.leaf} style={{ "--i": i + 1 } as CSSProperties}>
              <button
                ref={(el) => {
                  pages.current[i] = el;
                }}
                type="button"
                className={s.page} onClick={() => setOpen(i)} aria-label={`Open reel ${i + 1}, ${r.dateLabel}${r.caption ? `: ${r.caption}` : ""}`}>
                <span className={s.picture}>
                  <img
                    src={page(r.code, 720)}
                    srcSet={`${page(r.code, 360)} 360w, ${page(r.code, 720)} 720w`}
                    sizes="(min-width: 768px) 340px, 64vw"
                    alt=""
                    loading="lazy"
                    draggable={false}
                  />
                </span>
                <span className={s.foot}>
                  <b className="num">{i + 1}</b>
                  <span className={s.caption}>{r.caption}</span>
                  <span className={s.date}>{r.dateLabel}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <EmbedOverlay
        service="Instagram"
        noun="reel"
        index={open}
        onIndex={setOpen}
        onClosed={turnTo}
        items={reels.map((r) => ({
          id: r.code, label: `Reel from ${r.dateLabel}`, url: r.url, poster: poster(r.code, 720), date: r.dateLabel, caption: r.caption,
        }))}
      />
    </section>
  );
}
