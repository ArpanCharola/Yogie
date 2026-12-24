import type Lenis from "lenis";

let lenis: Lenis | null = null;
let locks = 0;

export const setLenis = (instance: Lenis | null) => {
  lenis = instance;
  if (locks > 0) lenis?.stop();
};

/** Holds the page still while something covers it. Returns the function that lets go. */
export function lockScroll() {
  let held = true;
  if (++locks === 1) {
    lenis?.stop();
    document.documentElement.style.overflow = "hidden";
  }
  return () => {
    if (!held) return;
    held = false;
    if (--locks > 0) return;
    document.documentElement.style.overflow = "";
    lenis?.start();
  };
}

export function scrollToY(y: number, instantly = false) {
  if (lenis && !instantly) lenis.scrollTo(y, { duration: 0.7 });
  else if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo({ top: y, behavior: "instant" });
}
