"use client";
import { useEffect, useRef, type PointerEvent } from "react";
import { useLayer } from "@/lib/layers";
import { player } from "@/lib/player";
import { videoStore } from "@/lib/video-store";
import { useYouTube } from "@/lib/youtube";
import { PlayIcon } from "./icons";
import { Title } from "./Title";
import s from "./EmbedOverlay.module.css";

export type EmbedItem = { id: string; label: string; url: string; poster: string; date: string; caption?: string; youtubeId?: string };

const SWIPE_PX = 40;
/** Characters. A longer caption is set smaller. */
const LONG = 60;

type EmbedOverlayProps = {
  items: EmbedItem[];
  index: number | null;
  service: "Instagram" | "YouTube";
  noun: "reel" | "Short";
  onIndex: (i: number | null) => void;
  /** After closing, with the clip that was on show. The focus is back on whatever opened the viewer. */
  onClosed: (last: number) => void;
};

/**
 * One modal for vertical clips. A Short plays here; a reel is shown whole, because Instagram's own frame
 * crops it, and its button leads there. The browser's own dialog traps focus and hands it back on close.
 */
export function EmbedOverlay({ items, index, service, noun, onIndex, onClosed }: EmbedOverlayProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const open = index !== null;
  const shown = useRef(false);
  const last = useRef(0);
  const finger = useRef<{ x: number; y: number } | null>(null);
  useLayer(open, () => onIndex(null));
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      // A reel is only a picture here, so the music may go on.
      if (service === "YouTube") player.pause();
      videoStore.stop();
      d.showModal();
    } else if (!open && shown.current) {
      // Escape has closed it already.
      if (d.open) d.close();
      onClosed(last.current);
    }
    shown.current = open;
  }, [open, service, onClosed]);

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
    if (index === null) return;
    last.current = index;
    if (document.activeElement === document.body) close.current?.focus();
  }, [index]);

  const item = index === null ? null : items[index];
  const step = (by: number) => index !== null && onIndex((index + by + items.length) % items.length);

  const down = (e: PointerEvent) => {
    finger.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY };
  };
  const up = (e: PointerEvent) => {
    const from = finger.current;
    finger.current = null;
    if (!from) return;
    const across = e.clientX - from.x;
    if (Math.abs(across) > SWIPE_PX && Math.abs(across) > 1.5 * Math.abs(e.clientY - from.y)) step(across < 0 ? 1 : -1);
  };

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
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={() => (finger.current = null)}
      onClick={(e) => e.target === e.currentTarget && onIndex(null)}
    >
      {item && (
        <>
          <div className={s.clip}>
            <img src={item.poster} alt="" draggable={false} />
            {item.youtubeId && <Short key={item.youtubeId} id={item.youtubeId} label={item.label} />}
          </div>
          <div className={s.words}>
            <p className={s.meta}>
              <span aria-live="polite">
                {(index ?? 0) + 1} of {items.length}
              </span>
              <span className="muted">{item.date}</span>
            </p>
            {item.caption && (
              <p className={s.caption} lang="hi-Latn" data-long={item.caption.length > LONG || undefined}>
                <Title>{item.caption}</Title>
              </p>
            )}
            {!item.youtubeId && (
              <a className="button" href={item.url} target="_blank" rel="noreferrer" onClick={() => player.pause()}>
                <PlayIcon />
                Watch this {noun} on {service}
              </a>
            )}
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
          </div>
        </>
      )}
    </dialog>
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
