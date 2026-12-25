"use client";
import { useCallback, useRef, useState } from "react";
import type { Video } from "@/content/types";
import { EmbedOverlay } from "./EmbedOverlay";
import { PlayIcon } from "./icons";
import { Title } from "./Title";
import { PICTURES } from "@/lib/format";
import s from "./ShortsGrid.module.css";

const poster = (id: string, w: 480 | 960) => `/img/video/${id}-${w}.webp${PICTURES}`;

export function ShortsGrid({ shorts }: { shorts: Video[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const frames = useRef<(HTMLButtonElement | null)[]>([]);
  const focus = useCallback((i: number) => frames.current[i]?.focus(), []);
  return (
    <>
      <ul className={s.grid}>
        {shorts.map((v, i) => (
          <li key={v.id}>
            <button
              ref={(el) => {
                frames.current[i] = el;
              }}
              type="button"
              className={s.frame} onClick={() => setOpen(i)} aria-label={`Play Short: ${v.title}`}>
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
              <Title>{v.title}</Title>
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
        onClosed={focus}
        items={shorts.map((v) => ({
          id: v.id, label: v.title, url: `https://www.youtube.com/shorts/${v.id}`,
          date: v.dateLabel, caption: v.title, youtubeId: v.id, poster: poster(v.id, 960),
        }))}
      />
    </>
  );
}
