"use client";
import { useEffect, useRef } from "react";

type Layer = { close: () => void };

const TRAVERSAL_TIMEOUT_MS = 600;
const SETTLE_MS = 40;

/**
 * Whatever opens over a page (a case, the menu, a reel) is one step in the browser's history, so Back
 * closes it. The entries keep the address of the page and carry only their depth. `sync` brings the
 * real history in line with what is open; it is the only place that touches it.
 */
class Layers {
  private stack: Layer[] = [];
  private travelling = 0;
  private whenFlat: (() => void) | null = null;

  add(close: () => void): Layer {
    const layer = { close };
    this.stack.push(layer);
    this.sync();
    return layer;
  }

  /** Closed by a button or a key: its step goes too, so that Back never needs two presses. */
  remove(layer: Layer) {
    const at = this.stack.indexOf(layer);
    if (at < 0) return;
    this.stack.splice(at, 1);
    this.sync();
  }

  get open() {
    return this.stack.length > 0;
  }

  /** For a link inside a layer: the next page must follow the page itself, not the layer on it. */
  leave(then: () => void, stay: boolean) {
    const left = this.stack.splice(0);
    if (stay) left.reverse().forEach((l) => l.close());
    this.whenFlat = then;
    this.sync();
  }

  /**
   * After a reload nothing is open, but the step may still be there. The browser measures its place from
   * what was open on top, so the page goes back to where it was itself.
   */
  restore(depth: number, y: number) {
    if (!depth) return;
    window.scrollTo({ top: y, behavior: "instant" });
    history.replaceState({ ...history.state, layer: depth }, "");
    this.sync();
  }

  onPopState = () => {
    const depth = this.depth;
    const ours = this.travelling !== 0;
    window.clearTimeout(this.travelling);
    this.travelling = 0;
    if (!ours) while (this.stack.length > depth) this.stack.pop()?.close();
    // Wait until the browser is done with this step, and with the scroll position it might restore.
    window.setTimeout(() => {
      if (this.travelling) return;
      if (this.depth === 0) history.scrollRestoration = "auto";
      this.sync();
    }, SETTLE_MS);
  };

  private get depth(): number {
    return (history.state as { layer?: number } | null)?.layer ?? 0;
  }

  private sync() {
    if (this.travelling) return;
    const { depth } = this;
    const wanted = this.stack.length;
    if (depth > wanted) {
      // Also true for Forward to a layer that was closed long ago.
      this.travelling = window.setTimeout(() => {
        this.travelling = 0;
      }, TRAVERSAL_TIMEOUT_MS);
      return history.go(wanted - depth);
    }
    for (let d = depth + 1; d <= wanted; d++) {
      // Closing must leave the page where it is; the browser would jump to where it was opened.
      history.scrollRestoration = "manual";
      history.pushState({ layer: d, y: Math.round(window.scrollY) }, "");
      history.scrollRestoration = "auto";
    }
    if (wanted > 0 || !this.whenFlat) return;
    const then = this.whenFlat;
    this.whenFlat = null;
    then();
  }
}

export const layers = new Layers();

/** Gives something that is open its step in the history. `onBack` closes it. */
export function useLayer(open: boolean, onBack: () => void) {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    if (!open) return;
    const layer = layers.add(() => latest.current());
    return () => layers.remove(layer);
  }, [open]);
}
