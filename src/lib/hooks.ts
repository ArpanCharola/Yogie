"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { player } from "./player";
import { videoStore } from "./video-store";

export const usePlayer = () => useSyncExternalStore(player.subscribe, player.getState, player.getServerState);

export const useActiveVideo = () => useSyncExternalStore(videoStore.subscribe, videoStore.get, videoStore.getServer);

/** True when this release is the one in the player, which is what puts its cover in colour. */
export const useIsLoadedRelease = (slug: string) => usePlayer().loaded?.release.slug === slug;

/** Runs every frame while `active`, and once whenever `active` changes. */
export function useTicker(fn: () => void, active: boolean) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => {
    const tick = () => latest.current();
    tick();
    if (!active) return;
    let frame = requestAnimationFrame(function loop() {
      tick();
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [active]);
}
