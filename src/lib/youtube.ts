"use client";
import { useEffect, useRef, useState } from "react";

const NO_FRAME_MS = 10_000;
const NO_WORD_MS = 4_500;
const PLAYING = 1;
const YOUTUBE = "https://www.youtube-nocookie.com";

type PlayerMessage = { info?: number | { playerState?: number } | null };

/**
 * Tells when a YouTube frame really shows its video, so that the still can stay until then. This is
 * the message protocol of YouTube's own script, without loading that script. A player that never
 * reports is shown after a few seconds anyway: the viewer can then press play inside it.
 */
export function useYouTube(id: string) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<"loading" | "playing" | "failed">("loading");

  useEffect(() => {
    if (state !== "loading") return;
    const timer = setTimeout(() => setState(loaded ? "playing" : "failed"), loaded ? NO_WORD_MS : NO_FRAME_MS);
    return () => clearTimeout(timer);
  }, [state, loaded]);

  useEffect(() => {
    if (!loaded) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      try {
        const { info } = JSON.parse(e.data) as PlayerMessage;
        const now = typeof info === "object" ? info?.playerState : info;
        if (now === PLAYING) setState("playing");
      } catch {
        // Not a message of the player.
      }
    };
    window.addEventListener("message", onMessage);
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id, channel: "widget" }), YOUTUBE);
    return () => window.removeEventListener("message", onMessage);
  }, [loaded, id]);

  const src = `${YOUTUBE}/embed/${id}?autoplay=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`;
  return { state, frame: { ref: frame, src, onLoad: () => setLoaded(true) } };
}
