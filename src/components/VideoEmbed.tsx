"use client";
import { useEffect, useState } from "react";
import type { Video } from "@/content/types";
import s from "./VideoEmbed.module.css";

const GIVE_UP_MS = 8000;

/** YouTube is only contacted once this is mounted, and the still behind it stays until the player is there. */
export function VideoEmbed({ video }: { video: Video }) {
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
    <div className={s.stage} data-on={state === "playing" || undefined}>
      <iframe
        style={{ aspectRatio: video.ratio }}
        src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1`}
        title={video.title}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        onLoad={() => setState("playing")}
      />
      {state === "loading" && (
        <span className={`${s.loading} button`} role="status">
          Loading
        </span>
      )}
    </div>
  );
}
