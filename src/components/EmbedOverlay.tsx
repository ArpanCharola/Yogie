"use client";
import { useEffect, useRef } from "react";
import { useLayer } from "@/lib/layers";
import { player } from "@/lib/player";
import { videoStore } from "@/lib/video-store";
import { useYouTube } from "@/lib/youtube";
import { PlayIcon } from "./icons";
import s from "./EmbedOverlay.module.css";

export type EmbedItem = { id: string; label: string; url: string; poster: string; youtubeId?: string };

type EmbedOverlayProps = {
  items: EmbedItem[];
  index: number | null;
  service: "Instagram" | "YouTube";
  noun: "reel" | "Short";
  onIndex: (i: number | null) => void;
};

/** One modal for vertical clips. The browser's own dialog traps focus and hands it back on close. */
export function EmbedOverlay({ items, index, service, noun, onIndex }: EmbedOverlayProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const open = index !== null;
  useLayer(open, () => onIndex(null));
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      player.pause();
      videoStore.stop();
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  // An embed that takes the focus for itself would swallow Esc. Only a Tab press may move it in there.
  useEffect(() => {
    if (!open) return;
    let tabbedAt = -Infinity;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") tabbedAt = performance.now();
    };
    // Checked on a timer: no event is reliable when another site's frame focuses itself.
    const id = window.setInterval(() => {
      const el = document.activeElement;
      if (el?.tagName === "IFRAME" && dialog.current?.contains(el) && performance.now() - tabbedAt > 400) close.current?.focus();
    }, 300);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  // Changing the clip can remove the focused frame, and the arrow keys would stop working with it.
  useEffect(() => {
    if (index !== null && document.activeElement === document.body) close.current?.focus();
  }, [index]);

  const item = index === null ? null : items[index];
  const step = (by: number) => index !== null && onIndex((index + by + items.length) % items.length);

  return (
    <dialog
      ref={dialog}
      className={s.overlay}
      aria-label={item?.label ?? noun}
      data-lenis-prevent=""
      onClose={() => onIndex(null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        else if (e.key === "ArrowLeft") step(-1);
      }}
      onClick={(e) => e.target === e.currentTarget && onIndex(null)}
    >
      {item && (
        <>
          <Clip item={item} service={service} noun={noun} />
          <div className={s.controls}>
            <button type="button" className="link ui" onClick={() => step(-1)}>
              Previous
            </button>
            <button type="button" className="link ui" onClick={() => step(1)}>
              Next
            </button>
            {item.youtubeId && (
              <a className="link ui" href={item.url} target="_blank" rel="noreferrer">
                Open on {service}
              </a>
            )}
            <button ref={close} type="button" className="link ui" onClick={() => onIndex(null)}>
              Close
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

/** A Short plays here. A reel is shown whole; Instagram's own frame crops it, so its button leads there. */
function Clip({ item, service, noun }: { item: EmbedItem; service: string; noun: string }) {
  return (
    <div className={s.clip}>
      <img src={item.poster} alt="" />
      {item.youtubeId ? (
        <Short key={item.youtubeId} id={item.youtubeId} label={item.label} />
      ) : (
        <a className={`${s.watch} button`} href={item.url} target="_blank" rel="noreferrer">
          <PlayIcon />
          Watch this {noun} on {service}
        </a>
      )}
    </div>
  );
}

function Short({ id, label }: { id: string; label: string }) {
  const { state, frame } = useYouTube(id);
  if (state === "failed")
    return (
      <p className={s.failed} role="alert">
        YouTube did not load this Short.
      </p>
    );
  return (
    <>
      <iframe {...frame} title={label} data-on={state === "playing" || undefined} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
      {state === "loading" && (
        <span className={`${s.watch} button`} role="status">
          Loading
        </span>
      )}
    </>
  );
}
