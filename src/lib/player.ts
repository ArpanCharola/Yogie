import type { Release, Track } from "@/content/types";
import { videoStore } from "./video-store";

export type Loaded = { track: Track; release: Pick<Release, "slug" | "title"> };
export type Status = "idle" | "loading" | "playing" | "paused" | "error";
export type PlayerState = { loaded: Loaded | null; status: Status; duration: number };

const GIVE_UP_MS = 10_000;
const SEEK_EVERY_MS = 90;
const REWIND_MS = 600;
const EMPTY: PlayerState = { loaded: null, status: "idle", duration: 0 };

/**
 * The one audio source of the site. React reads it through usePlayer(); the WebGL stage and the
 * tick rulers read `ratio` every frame without causing renders.
 */
class Player {
  private audio: HTMLAudioElement | null = null;
  private state = EMPTY;
  private listeners = new Set<() => void>();
  private usingFallback = false;
  /** Position asked for before the length is known, as a share of the whole preview. */
  private pendingRatio: number | null = null;
  /** Where the hand holds the disc. Shown at once, while the audio follows in steps. */
  private grip: number | null = null;
  private lastSeek = 0;
  private rewind: { from: number; start: number } | null = null;
  private giveUp = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getState = () => this.state;
  getServerState = () => EMPTY;

  /** Position from 0 to 1. After the preview ends it eases back to 0 so the disc is seen to return. */
  get ratio(): number {
    if (this.grip !== null) return this.grip;
    if (this.rewind) {
      const p = (performance.now() - this.rewind.start) / REWIND_MS;
      if (p < 1) return this.rewind.from * Math.pow(1 - p, 3);
      this.rewind = null;
    }
    if (this.pendingRatio !== null) return this.pendingRatio;
    const d = this.state.duration;
    return this.audio && d ? Math.min(1, this.audio.currentTime / d) : 0;
  }

  get moving() {
    return this.state.status === "playing" || this.rewind !== null;
  }

  isLoaded(trackId: string) {
    return this.state.loaded?.track.id === trackId;
  }

  attach(audio: HTMLAudioElement) {
    this.audio = audio;
    const on = (type: string, fn: () => void) => audio.addEventListener(type, fn);
    on("loadedmetadata", () => {
      this.set({ duration: audio.duration });
      if (this.pendingRatio !== null) {
        audio.currentTime = this.pendingRatio * audio.duration;
        this.pendingRatio = null;
      }
    });
    on("playing", () => this.settle("playing"));
    on("pause", () => {
      if (this.state.status === "playing" || this.state.status === "loading") this.settle("paused");
    });
    on("waiting", () => {
      if (this.state.status === "playing") this.set({ status: "loading" });
    });
    on("ended", () => {
      if (this.grip !== null) return this.settle("paused");
      this.rewind = { from: 1, start: performance.now() };
      audio.currentTime = 0;
      this.settle("paused");
    });
    on("error", () => this.sourceFailed());
  }

  toggle(loaded: Loaded) {
    if (this.isLoaded(loaded.track.id) && this.state.status !== "error") {
      if (this.state.status === "playing" || this.state.status === "loading") this.pause();
      else this.start();
      return;
    }
    this.load(loaded);
    this.start();
  }

  load(loaded: Loaded) {
    if (!this.audio) return;
    this.usingFallback = false;
    this.pendingRatio = null;
    this.grip = null;
    this.rewind = null;
    this.set({ loaded, status: "loading", duration: 0 });
    this.audio.src = loaded.track.preview;
    this.announceToSystem(loaded);
  }

  start() {
    const { audio } = this;
    if (!audio || !this.state.loaded) return;
    videoStore.stop();
    this.rewind = null;
    this.set({ status: "loading" });
    window.clearTimeout(this.giveUp);
    this.giveUp = window.setTimeout(() => {
      if (this.state.status === "loading") this.fail();
    }, GIVE_UP_MS);
    audio.play().catch((e: DOMException) => {
      if (e.name === "NotAllowedError") this.settle("paused");
    });
  }

  pause() {
    this.audio?.pause();
    if (this.state.status === "loading") this.settle("paused");
  }

  /** `final` writes the exact position; otherwise writes are spaced out so seeks do not pile up. */
  seekRatio(ratio: number, final = false) {
    const { audio } = this;
    const d = this.state.duration;
    if (!audio) return;
    this.rewind = null;
    this.grip = final ? null : Math.max(0, Math.min(1, ratio));
    if (!d) {
      this.pendingRatio = Math.max(0, Math.min(1, ratio));
      return;
    }
    const target = Math.max(0, Math.min(d - 0.05, ratio * d));
    const now = performance.now();
    if (!final && (audio.seeking || now - this.lastSeek < SEEK_EVERY_MS)) return;
    this.lastSeek = now;
    audio.currentTime = target;
    this.emit();
  }

  /** The pointer was taken away in the middle of a turn. */
  letGo() {
    if (this.grip !== null) this.seekRatio(this.grip, true);
  }

  seekBy(seconds: number) {
    const d = this.state.duration;
    if (d) this.seekRatio(this.ratio + seconds / d, true);
  }

  close() {
    window.clearTimeout(this.giveUp);
    this.audio?.pause();
    this.set(EMPTY);
  }

  private sourceFailed() {
    const loaded = this.state.loaded;
    if (!this.audio || !loaded) return;
    if (this.usingFallback) return this.fail();
    this.usingFallback = true;
    this.audio.src = loaded.track.fallback;
    this.start();
  }

  private fail() {
    this.audio?.pause();
    this.settle("error");
  }

  private settle(status: Status) {
    window.clearTimeout(this.giveUp);
    this.set({ status });
  }

  private announceToSystem({ track, release }: Loaded) {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artists,
      album: release.title,
      artwork: [{ src: `/img/cover/${release.slug}-640.webp`, sizes: "640x640", type: "image/webp" }],
    });
    navigator.mediaSession.setActionHandler("play", () => this.start());
    navigator.mediaSession.setActionHandler("pause", () => this.pause());
  }

  private set(patch: Partial<PlayerState>) {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }
}

export const player = new Player();
