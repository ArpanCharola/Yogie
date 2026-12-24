"use client";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { player } from "@/lib/player";

const isControl = (el: EventTarget | null) =>
  el instanceof Element && el.closest("a, button, input, textarea, select, summary, [role=slider], dialog") !== null;

/** Page-wide behaviour that belongs to no single component. Renders nothing. */
export function SiteEffects() {
  const path = usePathname();
  const lastPath = useRef(path);

  // Smooth wheel scrolling. Touch keeps the native feel; reduced motion turns it off.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.12, anchors: true, stopInertiaOnNavigate: true });
    let frame = requestAnimationFrame(function loop(time) {
      lenis.raf(time);
      frame = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(frame);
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
      document.getElementById("main")?.animate([{ opacity: 0 }, { opacity: 1 }], 200);
    }
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    const ending = document.querySelector<HTMLElement>("[data-ending]");
    const groups = ending ? [...ending.querySelectorAll("path")] : [];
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
        if (Math.abs(y - last) > 6) header.toggleAttribute("data-away", y > last && y > 120);
      }
      last = y;
      if (ending && !reduced) {
        // The four letters start apart and close up as the page ends, like cases pushed together.
        const b = ending.getBoundingClientRect();
        const shut = Math.min(1, Math.max(0, (vh - b.top) / b.height));
        const gap = Math.pow(1 - shut, 1.5) * 26;
        groups.forEach((g, i) => (g.style.transform = `translate(${(i * gap).toFixed(2)}px, ${((1 - shut) * (8 + i * 10)).toFixed(2)}px)`));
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
