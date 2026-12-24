"use client";
import { useEffect, useRef, useState } from "react";
import { player } from "@/lib/player";
import { videoStore } from "@/lib/video-store";
import s from "./EmbedOverlay.module.css";

export type EmbedItem = { id: string; label: string; src: string; url: string; poster: string };

type EmbedOverlayProps = {
  items: EmbedItem[];
  index: number | null;
  service: "Instagram" | "YouTube";
  noun: "reel" | "Short";
  onIndex: (i: number | null) => void;
};

const GIVE_UP_MS = 8000;

/** One modal for vertical clips. The browser's own dialog traps focus and hands it back on close. */
export function EmbedOverlay({ items, index, service, noun, onIndex }: EmbedOverlayProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const open = index !== null;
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
          <Clip key={item.id} item={item} service={service} noun={noun} />
          <div className={s.controls}>
            <button type="button" className="link ui" onClick={() => step(-1)}>
              Previous
            </button>
            <button type="button" className="link ui" onClick={() => step(1)}>
              Next
            </button>
            <a className="link ui" href={item.url} target="_blank" rel="noreferrer">
              Open on {service}
            </a>
            <button ref={close} type="button" className="link ui" onClick={() => onIndex(null)}>
              Close
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

function Clip({ item, service, noun }: { item: EmbedItem; service: string; noun: string }) {
  const [state, setState] = useState<"loading" | "on" | "failed">("loading");
  useEffect(() => {
    if (state !== "loading") return;
    const id = setTimeout(() => setState("failed"), GIVE_UP_MS);
    return () => clearTimeout(id);
  }, [state]);
  return (
    <div className={s.clip}>
      <img src={item.poster} alt="" />
      {state === "failed" ? (
        <p className={s.failed} role="alert">
          {service} did not load this {noun}.
        </p>
      ) : (
        <iframe
          src={item.src}
          title={item.label}
          data-on={state === "on" || undefined}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          onLoad={() => setState("on")}
        />
      )}
    </div>
  );
}
