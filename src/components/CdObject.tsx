"use client";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from "react";
import type { Release, Track } from "@/content/types";
import { clock } from "@/lib/format";
import { usePlayer, useTicker } from "@/lib/hooks";
import { player } from "@/lib/player";
import type { CdAnchor } from "@/three/cd-stage";
import { Cover } from "./Cover";
import s from "./CdObject.module.css";

const TURN = Math.PI * 2;
const DEAD_ZONE = 0.12; // share of the radius where the pointer angle is meaningless
const CLICK_MS = 250;
const CLICK_PX = 6;
const TURNED_KEY = "yogie-turned";

type CdObjectProps = {
  ref?: Ref<CdAnchor>;
  release: Release;
  track: Track;
  /** The WebGL version is on screen: keep the controls, hide the drawing. */
  covered: boolean;
  held: boolean;
  interactive: boolean;
  onScrub?: (time: string | null) => void;
};

/**
 * The CD as plain HTML: cover, disc and the round slider that turns it. In the 3D view this is the
 * measuring frame and the control surface; in the flat view it is also the picture.
 */
export function CdObject({ ref, release, track, covered, held, interactive, onScrub }: CdObjectProps) {
  const { loaded, status, duration } = usePlayer();
  const active = loaded?.track.id === track.id;
  const caseEl = useRef<HTMLDivElement>(null);
  const discEl = useRef<HTMLDivElement>(null);
  const print = useRef<SVGSVGElement>(null);
  const [turned, setTurned] = useState(true);
  const drag = useRef<{ id: number; angle: number; from: number; sum: number; target: number; x: number; y: number; at: number; moved: boolean; wasPlaying: boolean } | null>(null);
  const scrubEnd = useRef(0);

  useImperativeHandle(ref, () => {
    if (!caseEl.current || !discEl.current) throw new Error("CdObject is not mounted");
    return { case: caseEl.current, disc: discEl.current };
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => setTurned(localStorage.getItem(TURNED_KEY) === "1"));
    return () => cancelAnimationFrame(id);
  }, []);

  const showRatio = useCallback(() => {
    const ratio = active ? player.ratio : 0;
    if (print.current) print.current.style.transform = `rotate(${ratio * 360}deg)`;
    const el = discEl.current;
    if (el && !active) {
      el.setAttribute("aria-valuenow", "0");
      el.setAttribute("aria-valuetext", "Not playing");
    } else if (el && duration) {
      const now = Math.round(ratio * duration);
      if (el.getAttribute("aria-valuenow") !== String(now)) {
        el.setAttribute("aria-valuenow", String(now));
        el.setAttribute("aria-valuetext", `${now} of ${Math.round(duration)} seconds`);
      }
    }
  }, [active, duration]);
  useTicker(showRatio, active);

  const say = (ratio: number) => {
    window.clearTimeout(scrubEnd.current);
    onScrub?.(clock(ratio * (player.getState().duration || 0)));
  };
  const hush = () => {
    scrubEnd.current = window.setTimeout(() => onScrub?.(null), 600);
  };
  const loadedTrack = { track, release: { slug: release.slug, title: release.title } };

  const angleAt = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - b.left - b.width / 2;
    const y = e.clientY - b.top - b.height / 2;
    return { angle: Math.atan2(y, x), usable: Math.hypot(x, y) > (b.width / 2) * DEAD_ZONE };
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const ratio = active ? player.ratio : 0;
    drag.current = {
      id: e.pointerId, angle: angleAt(e).angle, from: ratio, sum: 0, target: ratio, x: e.clientX, y: e.clientY,
      at: performance.now(), moved: false, wasPlaying: active && status === "playing",
    };
    if (e.pointerType === "mouse" || active) e.currentTarget.setPointerCapture(e.pointerId);
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      const across = Math.abs(e.clientX - d.x);
      const down = Math.abs(e.clientY - d.y);
      if (Math.hypot(across, down) < CLICK_PX) return;
      // A finger turns only the disc of the song in the player, and only sideways: up and down is the page.
      if (e.pointerType !== "mouse" && (!active || down > across)) return;
      d.moved = true;
      d.angle = angleAt(e).angle;
      if (!active) player.load(loadedTrack);
      if (e.pointerType === "mouse" && !d.wasPlaying) player.start();
      return;
    }
    const { angle, usable } = angleAt(e);
    if (!usable) return;
    const step = Math.atan2(Math.sin(angle - d.angle), Math.cos(angle - d.angle));
    d.angle = angle;
    d.sum += step;
    const wanted = d.from + d.sum / TURN;
    d.target = Math.max(0, Math.min(0.998, wanted));
    // At either end forget the overshoot, so turning back answers at once.
    if (d.target !== wanted) {
      d.from = d.target;
      d.sum = 0;
    }
    player.seekRatio(d.target);
    say(d.target);
  };

  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) {
      player.seekRatio(d.target, true);
      if (player.getState().status !== "playing") player.start();
      hush();
      localStorage.setItem(TURNED_KEY, "1");
      setTurned(true);
      return;
    }
    const still = Math.hypot(e.clientX - d.x, e.clientY - d.y) < CLICK_PX;
    if (still && performance.now() - d.at < CLICK_MS * 3) {
      player.toggle(loadedTrack);
    }
  };

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const jumps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 };
    if (e.key === " " || e.key === "Enter") player.toggle(loadedTrack);
    else if (active && e.key in jumps) player.seekBy(jumps[e.key]);
    else if (active && e.key === "Home") player.seekRatio(0, true);
    else if (active && e.key === "End") player.seekRatio(1, true);
    else return;
    e.preventDefault();
    e.stopPropagation();
    if (active && e.key !== " " && e.key !== "Enter") {
      say(player.ratio);
      hush();
    }
  };

  return (
    <div className={s.cd} data-covered={covered || undefined} data-active={active || undefined}>
      <div ref={caseEl} className={s.case}>
        <Cover slug={release.slug} title={release.title} sizes="(min-width: 768px) 480px, 312px" held={held} eager />
      </div>
      <div
        ref={discEl}
        className={s.disc}
        role="slider"
        tabIndex={interactive ? 0 : -1}
        aria-label={`Position in ${track.title}. Space plays and pauses.`}
        aria-valuemin={0}
        aria-valuemax={active && duration ? Math.round(duration) : 30}
        aria-valuenow={0}
        aria-valuetext="Not playing"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          drag.current = null;
          player.letGo();
        }}
        onKeyDown={key}
      >
        <FlatDisc ref={print} title={track.title} artists={track.artists} />
      </div>
      {interactive && !turned && (
        <p className={`${s.hint} small`} aria-hidden="true">
          {active && status === "playing" ? (
            "Turn the disc"
          ) : (
            <>
              <span className={s.mouse}>Click the disc, then turn it</span>
              <span className={s.touch}>Tap the disc, then turn it</span>
            </>
          )}
        </p>
      )}
    </div>
  );
}

function FlatDisc({ ref, title, artists }: { ref: Ref<SVGSVGElement>; title: string; artists: string }) {
  const size = Math.min(13, 150 / title.length);
  return (
    <>
      <span className={s.metal} aria-hidden="true" />
      <svg ref={ref} className={s.print} viewBox="-60 -60 120 120" aria-hidden="true">
        <path d="M-58 0A58 58 0 0 0 58 0H22A22 22 0 0 1-22 0Z" fill="#0a0a0a" />
        <rect x="-0.6" y="-58" width="1.2" height="34" fill="#0a0a0a" />
        <text y="37" textAnchor="middle" fill="#fff" fontSize={size} fontWeight="700" letterSpacing={-0.055 * size}>
          {title}
        </text>
        <text y="49" textAnchor="middle" fill="#fff" fontSize={Math.min(4, 90 / artists.length)} fontWeight="500">
          {artists}
        </text>
      </svg>
    </>
  );
}
