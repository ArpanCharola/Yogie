"use client";
import Lenis from "lenis";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { layers } from "@/lib/layers";
import { player } from "@/lib/player";
import { setLenis } from "@/lib/scroll";
import { videoStore } from "@/lib/video-store";

/** After a page change the browser may still restore a scroll position; that is not the reader scrolling. */
const ARRIVE_MS = 500;

const isControl = (el: EventTarget | null) =>
  el instanceof Element && el.closest("a, button, input, textarea, select, summary, [role=slider], dialog") !== null;

/** Page-wide behaviour that belongs to no single component. Renders nothing. */
export function SiteEffects() {
  const path = usePathname();
  const lastPath = useRef(path);
  const router = useRouter();

  useEffect(() => {
    const root = document.documentElement;
    window.addEventListener("popstate", layers.onPopState);
    const [depth, y] = (root.dataset.layer ?? "0 0").split(" ").map(Number);
    layers.restore(depth, y);
    delete root.dataset.layer;
    // Before React sees it, so that the link itself still closes the menu but leaves the way to us.
    const onLink = (e: MouseEvent) => {
      if (!layers.open || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target || link.origin !== location.origin || link.closest("[data-shelf]")) return;
      e.preventDefault();
      layers.leave(() => router.push(link.pathname + link.search + link.hash), link.pathname === location.pathname);
    };
    document.addEventListener("click", onLink, true);
    return () => {
      window.removeEventListener("popstate", layers.onPopState);
      document.removeEventListener("click", onLink, true);
    };
  }, [router]);

  // Smooth wheel scrolling. Touch keeps the native feel; reduced motion turns it off.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.12, anchors: true, stopInertiaOnNavigate: true, allowNestedScroll: true });
    setLenis(lenis);
    let frame = requestAnimationFrame(function loop(time) {
      lenis.raf(time);
      frame = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(frame);
      setLenis(null);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " || isControl(e.target) || !player.getState().loaded) return;
      e.preventDefault();
      const { loaded } = player.getState();
      if (loaded) player.toggle(loaded);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (lastPath.current !== path) {
      lastPath.current = path;
      videoStore.stop();
      document.getElementById("main")?.animate([{ opacity: 0 }, { opacity: 1 }], 200);
    }
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    header?.removeAttribute("data-away");
    const arrived = performance.now() + ARRIVE_MS;

    const reveal = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.in = "";
          reveal.unobserve(e.target);
        }
      },
      { threshold: 0.2 },
    );
    document.querySelectorAll("[data-reveal]:not([data-in])").forEach((el) => reveal.observe(el));

    const tones = [...document.querySelectorAll<HTMLElement>("[data-tone]")];
    const folds = [...document.querySelectorAll<HTMLElement>("[data-fold]")];
    const bigMark = document.querySelector("[data-big-mark] path");
    let last = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const vh = window.innerHeight;
      if (header) {
        const under = tones.filter((t) => {
          const b = t.getBoundingClientRect();
          return b.top <= 32 && b.bottom > 32;
        });
        const mark = bigMark?.getBoundingClientRect();
        header.toggleAttribute("data-hero", Boolean(mark && mark.top < vh * 0.7 && mark.bottom > 100));
        header.dataset.over = under.at(-1)?.dataset.tone ?? "ink";
        header.toggleAttribute("data-solid", y > 8);
        if (y <= 8 || performance.now() < arrived) header.removeAttribute("data-away");
        else if (Math.abs(y - last) > 6) header.toggleAttribute("data-away", y > last && y > 120);
      }
      last = y;
      // Folded paper opens while it climbs from the bottom edge to the upper third of the window.
      for (const el of folds) {
        const { top, bottom } = el.getBoundingClientRect();
        if (top < vh * 1.2 && bottom > -vh * 0.2) el.style.setProperty("--f", Math.min(1, Math.max(0, (vh - top) / (vh * 0.55))).toFixed(4));
      }
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      reveal.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [path]);

  return null;
}
