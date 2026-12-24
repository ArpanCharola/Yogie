"use client";
import { useEffect, useRef, type PointerEvent } from "react";
import { clock } from "@/lib/format";
import { useTicker } from "@/lib/hooks";
import { player } from "@/lib/player";
import s from "./PlayerBar.module.css";

const TICKS = Array.from({ length: 60 }, (_, i) => i);

/** Sixty ticks, the same ring as around the disc, laid out straight. */
export function TickRuler({ title, duration, moving }: { title: string; duration: number; moving: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const passed = useRef(-1);

  const paint = () => {
    const node = el.current;
    if (!node) return;
    const ratio = player.ratio;
    const n = Math.floor(ratio * 60);
    if (n !== passed.current) {
      passed.current = n;
      [...node.children].forEach((c, i) => c.toggleAttribute("data-on", i <= n && ratio > 0));
      node.setAttribute("aria-valuenow", String(Math.round(ratio * duration)));
      node.setAttribute("aria-valuetext", `${Math.round(ratio * duration)} of ${Math.round(duration)} seconds`);
    }
  };
  useTicker(paint, moving);
  useEffect(() => player.subscribe(paint));

  const seek = (e: PointerEvent<HTMLDivElement>, final: boolean) => {
    const b = e.currentTarget.getBoundingClientRect();
    player.seekRatio((e.clientX - b.left) / b.width, final);
  };

  return (
    <div
      ref={el}
      className={s.ruler}
      role="slider"
      tabIndex={0}
      aria-label={`Position in ${title}`}
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        seek(e, true);
      }}
      onPointerMove={(e) => e.buttons && seek(e, false)}
      onPointerUp={(e) => seek(e, true)}
      onPointerCancel={() => player.letGo()}
      onKeyDown={(e) => {
        const by: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, PageUp: 5, PageDown: -5 };
        if (!(e.key in by)) return;
        e.preventDefault();
        player.seekBy(by[e.key]);
      }}
    >
      {TICKS.map((i) => (
        <span key={i} />
      ))}
    </div>
  );
}

export function PlayTime({ duration, moving }: { duration: number; moving: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  const paint = () => {
    if (el.current) el.current.textContent = `${clock(player.ratio * duration)} / ${clock(duration)}`;
  };
  useTicker(paint, moving);
  useEffect(() => player.subscribe(paint));
  return <span ref={el} className={`${s.time} num`} />;
}
