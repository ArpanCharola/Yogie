"use client";
import { useState } from "react";
import type { Video } from "@/content/types";
import { EmbedOverlay } from "./EmbedOverlay";
import { PlayIcon } from "./icons";
import s from "./ShortsGrid.module.css";

const poster = (id: string, w: 480 | 960) => `/img/video/${id}-${w}.webp`;

export function ShortsGrid({ shorts }: { shorts: Video[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className={s.grid}>
        {shorts.map((v, i) => (
          <li key={v.id}>
            <button type="button" className={s.frame} onClick={() => setOpen(i)} aria-label={`Play Short: ${v.title}`}>
              <img
                src={poster(v.id, 480)}
                alt=""
                loading="lazy"
              />
              <span className={s.badge}>
                <PlayIcon size={14} />
              </span>
            </button>
            <h3 className={s.title} lang="hi-Latn">
              {v.title}
            </h3>
            <p className="small muted">{v.dateLabel}</p>
          </li>
        ))}
      </ul>
      <EmbedOverlay
        service="YouTube"
        noun="Short"
        index={open}
        onIndex={setOpen}
        items={shorts.map((v) => ({
          id: v.id, label: v.title, url: `https://www.youtube.com/shorts/${v.id}`,
          src: `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&playsinline=1`, poster: poster(v.id, 960),
        }))}
      />
    </>
  );
}
