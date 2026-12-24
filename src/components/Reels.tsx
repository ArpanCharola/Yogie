"use client";
import { useState } from "react";
import type { Reel } from "@/content/types";
import { EmbedOverlay } from "./EmbedOverlay";
import s from "./Reels.module.css";

const poster = (code: string, w: 360 | 720) => `/img/reel/${code}-${w}.webp`;

export function Reels({ reels, profile }: { reels: Reel[]; profile: string }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section id="reels" className="section" data-tone="paper" aria-labelledby="reels-title">
      <div className="wrap">
        <div className={s.top}>
          <h2 id="reels-title" className="heading">
            Reels
          </h2>
          <p className={s.helper}>
            The latest ten from Instagram.{" "}
            <a className="link ui" href={profile} target="_blank" rel="noreferrer">
              @yogiemusic
            </a>
          </p>
        </div>
      </div>
      <ol className={s.sheet}>
        {reels.map((r, i) => (
          <li key={r.code} className={s.cell} data-reveal="rise" style={{ "--i": i } as React.CSSProperties}>
            <button type="button" className={s.frame} onClick={() => setOpen(i)} aria-label={`Open reel ${i + 1}, ${r.dateLabel}${r.caption ? `: ${r.caption}` : ""}`}>
              <img
                src={poster(r.code, 720)}
                srcSet={`${poster(r.code, 360)} 360w, ${poster(r.code, 720)} 720w`}
                sizes="(min-width: 1200px) 19vw, (min-width: 768px) 28vw, 66vw"
                alt=""
                loading="lazy"
                data-wide={r.wide || undefined}
              />
              <svg className={s.ring} viewBox="0 0 100 178" preserveAspectRatio="none" aria-hidden="true">
                <path pathLength="1" d="M52 7C20 5 5 36 6 88c1 54 16 84 46 83 32-1 43-36 42-86C93 36 76 4 40 11" />
              </svg>
            </button>
            <div className={s.edge}>
              <span className="num">{i + 1}</span>
              <span>{r.dateLabel}</span>
            </div>
            {r.caption && <p className={s.caption}>{r.caption}</p>}
          </li>
        ))}
      </ol>
      <EmbedOverlay
        service="Instagram"
        noun="reel"
        index={open}
        onIndex={setOpen}
        items={reels.map((r) => ({
          id: r.code, label: `Reel from ${r.dateLabel}`, url: r.url, src: `https://www.instagram.com/reel/${r.code}/embed/`, poster: poster(r.code, 720),
        }))}
      />
    </section>
  );
}
