"use client";
import { useEffect, useRef } from "react";
import type { Video } from "@/content/types";
import { useYouTube } from "@/lib/youtube";
import { CloseIcon } from "./icons";
import s from "./VideoEmbed.module.css";

/** YouTube is only contacted once this is mounted. The still behind it stays until the video moves. */
export function VideoEmbed({ video, onClose }: { video: Video; onClose: () => void }) {
  const { state, frame } = useYouTube(video.id);
  const close = useRef<HTMLButtonElement>(null);
  const stop = useRef(onClose);
  useEffect(() => {
    stop.current = onClose;
  });

  useEffect(() => {
    close.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      e.stopImmediatePropagation();
      stop.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div className={s.stage} data-on={state === "playing" || undefined}>
      <div className={s.bar}>
        <button ref={close} type="button" className="ui" onClick={onClose}>
          Close video
          <CloseIcon size={14} />
        </button>
      </div>
      {state === "failed" ? (
        <div className={s.failed} role="alert">
          <p>This video did not load.</p>
          <a className="link ui" href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer">
            Watch on YouTube
          </a>
        </div>
      ) : (
        <iframe {...frame} title={video.title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
      )}
      {state === "loading" && (
        <span className={`${s.loading} button`} role="status">
          Loading
        </span>
      )}
    </div>
  );
}
