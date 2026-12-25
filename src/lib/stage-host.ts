"use client";
import { useSyncExternalStore } from "react";
import type { CdStage, EndingView, StageView } from "@/three/cd-stage";
import { player } from "./player";
import { fallBackToFlat } from "./view-mode";

const whenIdle = (fn: () => void) => {
  if ("requestIdleCallback" in window) window.requestIdleCallback(fn, { timeout: 300 });
  else setTimeout(fn, 200);
};

/**
 * Keeps the one CdStage alive while pages change. Pages hand it a view when they mount; Three.js is
 * only downloaded once somebody has something to show.
 */
class StageHost {
  private host: HTMLElement | null = null;
  private stage: CdStage | null = null;
  private view: StageView | null = null;
  private ending: EndingView | null = null;
  private loading = false;
  private listeners = new Set<() => void>();

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  get = () => this.stage;
  getServer = () => null;

  attach(host: HTMLElement) {
    this.host = host;
    if (this.view || this.ending) this.load();
    // Seeking while paused moves the disc without the player being "in motion".
    const off = player.subscribe(() => this.stage?.wake());
    return () => {
      off();
      this.host = null;
      this.stage?.dispose();
      this.set(null);
    };
  }

  show(view: StageView) {
    this.view = view;
    if (this.stage) void this.stage.show(view);
    else this.load();
    return () => {
      if (this.view === view) this.view = null;
      this.stage?.leave(view);
    };
  }

  setEnding(ending: EndingView | null) {
    this.ending = ending;
    if (this.stage) this.stage.setEnding(ending);
    else if (ending) this.load();
  }

  private load() {
    if (this.loading || !this.host) return;
    this.loading = true;
    whenIdle(async () => {
      const { CdStage } = await import("@/three/cd-stage").catch(() => ({ CdStage: null }));
      this.loading = false;
      if (!this.host) return;
      if (!CdStage) return fallBackToFlat();
      try {
        const stage = new CdStage({
          host: this.host,
          getRatio: (slug) => (player.getState().loaded?.release.slug === slug ? player.ratio : 0),
          isMoving: (s) => player.moving && s.slugs.includes(player.getState().loaded?.release.slug),
          getPlaying: () => {
            const { loaded } = player.getState();
            return loaded && { slug: loaded.release.slug, running: player.moving };
          },
          onFail: fallBackToFlat,
        });
        this.set(stage);
        // For automated checks: frames drawn so far.
        (window as Window & { __stage?: CdStage }).__stage = stage;
        if (this.view) void stage.show(this.view);
        if (this.ending) stage.setEnding(this.ending);
      } catch {
        fallBackToFlat();
      }
    });
  }

  private set(stage: CdStage | null) {
    this.stage = stage;
    this.listeners.forEach((fn) => fn());
  }
}

export const stageHost = new StageHost();
export const useStage = () => useSyncExternalStore(stageHost.subscribe, stageHost.get, stageHost.getServer);
