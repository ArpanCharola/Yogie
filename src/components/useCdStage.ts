"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Release, Track } from "@/content/types";
import { player } from "@/lib/player";
import { fallBackToFlat, useViewMode } from "@/lib/view-mode";
import type { CdAnchor, CdStage, StageState } from "@/three/cd-stage";

type StageSetup = {
  root: RefObject<HTMLElement | null>;
  host: RefObject<HTMLElement | null>;
  hero: RefObject<CdAnchor | null>;
  held?: RefObject<CdAnchor | null>;
  slots?: () => HTMLElement[];
  releases: Release[];
  release: Release;
  track: Track;
  onState: (s: StageState) => void;
  onReady?: (stage: CdStage) => void;
};

const whenIdle = (fn: () => void) => {
  if ("requestIdleCallback" in window) {
    const id = window.requestIdleCallback(fn, { timeout: 300 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 200);
  return () => clearTimeout(id);
};

/** Loads Three.js after first paint, mounts one stage, and disposes it with the component. */
export function useCdStage(setup: StageSetup) {
  const mode = useViewMode();
  const stage = useRef<CdStage | null>(null);
  const latest = useRef(setup);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    latest.current = setup;
  });

  useEffect(() => {
    if (mode !== "3d") return;
    let gone = false;
    const cancel = whenIdle(async () => {
      const { CdStage } = await import("@/three/cd-stage").catch(() => ({ CdStage: null }));
      const { root, host, hero, held, slots, releases, release, track } = latest.current;
      if (gone || !root.current || !host.current || !hero.current) return;
      if (!CdStage) return fallBackToFlat();
      try {
        const made = new CdStage({
          root: root.current, host: host.current, hero: hero.current, releases, heroRelease: release, heroTrack: track,
          ...(held?.current && slots ? { shelf: { held: held.current, slots: slots() } } : {}),
          getRatio: () => {
            const slug = player.getState().loaded?.release.slug;
            return slug && slug === stage.current?.currentRelease.slug ? player.ratio : 0;
          },
          isMoving: () => player.moving && player.getState().loaded?.release.slug === stage.current?.currentRelease.slug,
          onReady: () => {
            setReady(true);
            latest.current.onReady?.(made);
          },
          onState: (s) => latest.current.onState(s),
          onFail: fallBackToFlat,
        });
        stage.current = made;
        // For automated checks: frames drawn so far.
        (window as Window & { __stage?: CdStage }).__stage = made;
      } catch {
        fallBackToFlat();
      }
    });
    return () => {
      gone = true;
      cancel();
      stage.current?.dispose();
      stage.current = null;
      setReady(false);
    };
  }, [mode]);

  // Seeking while paused moves the disc without the player being "in motion".
  useEffect(() => player.subscribe(() => stage.current?.wake()), []);

  const getStage = useCallback(() => stage.current, []);
  return { getStage, ready, mode };
}
