"use client";
import { useSyncExternalStore } from "react";

export type ViewMode = "3d" | "flat";

/**
 * Runs before first paint. Without JavaScript the attribute stays "flat", so the plain layout is the
 * default and nothing depends on this script. The GPU name is deliberately not looked at. It also saves
 * the depth of a layer that was open at a reload (see layers.ts), before the router rewrites that state.
 */
export const VIEW_MODE_SCRIPT = `(function(){var h=document.documentElement,q=new URLSearchParams(location.search).get("view"),v;h.dataset.js="";if(q==="3d"||q==="flat")v=q;else if(matchMedia("(prefers-reduced-motion: reduce)").matches)v="flat";else{try{var g=document.createElement("canvas").getContext("webgl2");v=g?"3d":"flat";var l=g&&g.getExtension("WEBGL_lose_context");if(l)l.loseContext()}catch(e){v="flat"}}h.dataset.view=v;h.dataset.forced=q||"";if(history.state&&history.state.layer)h.dataset.layer=history.state.layer+" "+history.state.y})()`;

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const read = (): ViewMode => (document.documentElement.dataset.view === "3d" ? "3d" : "flat");

export const useViewMode = () => useSyncExternalStore(subscribe, read, (): ViewMode => "flat");

export function fallBackToFlat() {
  const root = document.documentElement;
  if (root.dataset.forced === "3d") return;
  root.dataset.view = "flat";
  listeners.forEach((fn) => fn());
}
