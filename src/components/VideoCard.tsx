"use client";
import { useEffect, useState } from "react";
import type { Video } from "@/content/types";
import { useActiveVideo } from "@/lib/hooks";
import { player } from "@/lib/player";
import { videoStore } from "@/lib/video-store";
import { PlayIcon } from "./icons";
import { Title } from "./Title";
import s from "./VideoCard.module.css";

const GIVE_UP_MS = 8000;

type VideoCardProps = { video: Video; sizes: string; heading?: "h2" | "h3"; feature?: boolean };

/** Poster first; YouTube is only contacted after the click, and the poster stays until it has loaded. */
export function VideoCard({ video, sizes, heading: Heading = "h3", feature = false }: VideoCardProps) {
  const active = useActiveVideo() === video.id;
  return (
    <article className={s.card} data-feature={feature || undefined}>
      <div className={s.frame} style={{ aspectRatio: video.ratio }} data-reveal="clip">
        <img
          src={`/img/video/${video.id}-960.webp`}
          srcSet={`/img/video/${video.id}-480.webp 480w, /img/video/${video.id}-960.webp 960w`}
          sizes={sizes}
          alt=""
          loading="lazy"
          decoding="async"
        />
        {active ? (
          <Embed video={video} />
        ) : (
          <button
            type="button"
            className={s.play}
            aria-label={`Play video: ${video.title}`}
            onClick={() => {
              player.pause();
              videoStore.play(video.id);
            }}
          >
            <span className={feature ? "button" : s.badge}>
              <PlayIcon />
              {feature && "Play video"}
            </span>
          </button>
        )}
      </div>
      <Heading className={feature ? "subtitle" : s.title} lang="hi-Latn">
        <Title>{feature ? video.song : video.title}</Title>
      </Heading>
      <p className={`${s.meta} small muted`}>{feature ? video.artists : `Uploaded ${video.dateLabel}`}</p>
    </article>
  );
}

function Embed({ video }: { video: Video }) {
  const [state, setState] = useState<"loading" | "playing" | "failed">("loading");
  useEffect(() => {
    if (state !== "loading") return;
    const id = setTimeout(() => setState("failed"), GIVE_UP_MS);
    return () => clearTimeout(id);
  }, [state]);

  if (state === "failed")
    return (
      <div className={s.failed} role="alert">
        <p>This video did not load.</p>
        <a className="link ui" href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer">
          Watch on YouTube
        </a>
      </div>
    );
  return (
    <>
      <iframe
        className={s.embed}
        data-on={state === "playing" || undefined}
        src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1`}
        title={video.title}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        onLoad={() => setState("playing")}
      />
      {state === "loading" && (
        <span className={s.loading} role="status">
          <span className="button">Loading</span>
        </span>
      )}
    </>
  );
}
