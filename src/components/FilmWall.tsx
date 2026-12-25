"use client";
import { Fragment, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import type { Plate } from "@/content";
import type { Video } from "@/content/types";
import { useActiveVideo } from "@/lib/hooks";
import { player } from "@/lib/player";
import { videoStore } from "@/lib/video-store";
import { PlayIcon } from "./icons";
import { Title } from "./Title";
import { VideoEmbed } from "./VideoEmbed";
import { PICTURES } from "@/lib/format";
import s from "./FilmWall.module.css";

/** A finger that moved further than this was scrolling. */
const TAP_PX = 10;

/** Lines of credits, song names included. */
const rows = (video: Video) => video.credits.reduce((n, c) => n + c.lines.length + (c.song ? 1 : 0), 0);

type FilmWallProps = { plates: Plate[]; label: string };

const play = (video: Video) => {
  player.pause();
  videoStore.play(video.id);
};

/**
 * Every video is a strip of film. One strip at a time opens to a full 4:3 plate, and pressing that
 * plate plays it. Only transforms move, so the whole wall can slide at once. Without JavaScript each
 * strip is a link to YouTube.
 */
export function FilmWall({ plates, label }: FilmWallProps) {
  const [open, setOpen] = useState(0);
  /** For plates that hold a whole release: which of its videos is on show, by plate. */
  const [picked, setPicked] = useState<Record<string, number>>({});
  const playing = useActiveVideo();
  const strips = useRef<(HTMLAnchorElement | null)[]>([]);
  const pressed = useRef({ open: 0, x: 0, y: 0 });
  const last = plates.length - 1;
  const running = plates.findIndex((p) => p.videos.some((v) => v.id === playing));

  const show = (i: number) => {
    if (i === open) return;
    if (running >= 0) videoStore.stop();
    setOpen(i);
  };

  const stop = () => {
    videoStore.stop();
    requestAnimationFrame(() => strips.current[open]?.focus({ preventScroll: true }));
  };

  const slide = (e: PointerEvent) => {
    // A finger or pen on its way over the wall is scrolling. A running video is only left with a press.
    if (running >= 0 || e.pointerType !== "mouse") return;
    const strip = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-strip]");
    if (strip && e.currentTarget.contains(strip)) show(Number(strip.dataset.strip));
  };

  const press = (e: MouseEvent, i: number, video: Video) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const byKey = e.detail === 0;
    if (!byKey && Math.hypot(e.clientX - pressed.current.x, e.clientY - pressed.current.y) > TAP_PX) return;
    const wasOpen = byKey ? open === i : pressed.current.open === i;
    if (wasOpen) play(video);
    else show(i);
  };

  const key = (e: KeyboardEvent, i: number, video: Video) => {
    const next = Math.min(last, i + 1);
    const previous = Math.max(0, i - 1);
    const to: Record<string, number> = { ArrowRight: next, ArrowDown: next, ArrowLeft: previous, ArrowUp: previous, Home: 0, End: last };
    if (e.key === " ") play(video);
    else if (e.key in to) {
      show(to[e.key]);
      strips.current[to[e.key]]?.focus({ preventScroll: true });
    } else return;
    e.preventDefault();
  };

  return (
    <div className={s.box} data-lone={last === 0 || undefined}>
      <div
        className={s.wall}
        role="group"
        aria-label={label}
        data-reveal="deal"
        data-album={plates[open].videos.length > 1 || undefined}
        style={{ "--n": plates.length, "--pairs": Math.ceil(plates[open].videos.length / 2), "--threes": Math.ceil(plates[open].videos.length / 3), "--lines": rows(plates[open].videos[0]), "--more": plates[open].title.length > 24 ? "22px" : "0px" } as CSSProperties}
        onPointerMove={slide}
        onPointerDown={(e) => (pressed.current = { open, x: e.clientX, y: e.clientY })}
      >
        {plates.map((p, i) => {
          const at = picked[p.id] ?? 0;
          const video = p.videos[at];
          const isOpen = i === open;
          return (
            <div key={p.id} className={s.plate} data-strip={i} data-open={isOpen || undefined} style={{ "--i": i, "--after": i > open ? 1 : 0 } as CSSProperties}>
              <div className={s.frame}>
                <img
                  src={`/img/video/${video.id}-960.webp${PICTURES}`}
                  srcSet={`/img/video/${video.id}-480.webp${PICTURES} 480w, /img/video/${video.id}-960.webp${PICTURES} 960w`}
                  sizes="(min-width: 768px) 62vw, 100vw"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
                {playing === video.id && isOpen ? (
                  <VideoEmbed key={video.id} video={video} onClose={stop} />
                ) : (
                  <a
                    ref={(el) => {
                      strips.current[i] = el;
                    }}
                    className={s.press}
                    href={`https://www.youtube.com/watch?v=${video.id}`}
                    role="button"
                    aria-label={`${isOpen ? "Play" : "Show"} video: ${video.title}`}
                    tabIndex={isOpen ? 0 : -1}
                    draggable={false}
                    onClick={(e) => press(e, i, video)}
                    onKeyDown={(e) => key(e, i, video)}
                  >
                    <span className={`${s.play} button`}>
                      <PlayIcon />
                      Play video
                    </span>
                    <span className={s.tab} lang="hi-Latn">
                      <span>{p.title}</span>
                    </span>
                  </a>
                )}
              </div>
              <Caption plate={p} picked={at} shown={isOpen} onPick={(n) => setPicked((was) => ({ ...was, [p.id]: n }))} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

type CaptionProps = { plate: Plate; picked: number; shown: boolean; onPick: (i: number) => void };

function Caption({ plate, picked, shown, onPick }: CaptionProps) {
  const [first] = plate.videos;
  const album = plate.videos.length > 1;
  // Older uploads name the artist, or only a track number, inside the title.
  const repeated = plate.title.toLowerCase().includes(first.artists.toLowerCase().replace(/^\d+\. /, ""));
  return (
    <div className={s.caption} inert={!shown}>
      <div>
        <h3 className={s.title} lang="hi-Latn" data-long={plate.title.length > 24 || undefined}>
          <Title>{plate.title}</Title>
        </h3>
        <p className={s.meta}>
          {album ? `${plate.videos.length} videos, one for each song` : !repeated && first.artists}
          <span className="muted">Uploaded {first.dateLabel}</span>
        </p>
      </div>
      {album ? (
        <ol className={s.songs}>
          {plate.videos.map((v, i) => (
            <li key={v.id}>
              <button
                type="button"
                lang="hi-Latn"
                aria-label={`Play video: ${v.title}`}
                aria-current={i === picked || undefined}
                onPointerEnter={(e) => e.pointerType === "mouse" && !videoStore.get() && onPick(i)}
                onFocus={() => !videoStore.get() && onPick(i)}
                onClick={() => {
                  onPick(i);
                  play(v);
                }}
              >
                {v.song}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        first.credits.length > 0 && (
          <ul className={s.credits} aria-label={`Credits for ${first.song}`}>
            {first.credits.map(({ song, lines }, i) => (
              <Fragment key={i}>
                {song && <li className={s.song}>{song}</li>}
                {lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </Fragment>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
