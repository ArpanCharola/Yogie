"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Catalog } from "@/content/types";
import { useLayer } from "@/lib/layers";
import { lockScroll } from "@/lib/scroll";
import { Mark } from "./Mark";
import s from "./Header.module.css";

const NAV = [
  { href: "/music", label: "Music" },
  { href: "/videos", label: "Videos" },
  { href: "/#reels", label: "Reels" },
  { href: "/#about", label: "About" },
];

export function Header({ links }: { links: Catalog["links"] }) {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const hide = () => setOpen(false);
  useLayer(open, hide);

  // Not showModal(): that would also switch off the player bar, which has to keep working here.
  useEffect(() => {
    const el = menu.current;
    const button = toggle.current;
    if (!open || !el) return;
    el.show();
    const unlock = lockScroll();
    const behind = document.querySelectorAll("main, footer");
    behind.forEach((b) => b.toggleAttribute("inert", true));
    const wide = window.matchMedia("(min-width: 768px)");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key !== "Tab") return;
      const stops = [...document.querySelectorAll<HTMLElement>("dialog[open] :is(a, button), [data-player-bar] :is(a, button, [tabindex='0'])")];
      const last = stops.length - 1;
      const at = stops.indexOf(document.activeElement as HTMLElement);
      if (at > 0 && at < last) return;
      if (at === 0 && !e.shiftKey) return;
      if (at === last && e.shiftKey) return;
      e.preventDefault();
      stops[e.shiftKey ? last : 0]?.focus();
    };
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", hide);
    return () => {
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", hide);
      behind.forEach((b) => b.toggleAttribute("inert", false));
      unlock();
      el.close();
      button?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <header className={s.header} data-site-header="">
      <Link href="/" className={s.home} aria-label="Yogie, home">
        <Mark className={s.mark} />
      </Link>
      <p className={s.role} aria-hidden="true">
        Rapper. Mumbai.
      </p>
      <nav className={s.nav} aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={path.startsWith(n.href) ? "page" : undefined}>
            {n.label}
          </Link>
        ))}
      </nav>
      <button ref={toggle} type="button" className={`${s.toggle} ui`} aria-expanded={open} onClick={() => setOpen(true)}>
        Menu
      </button>
      <dialog ref={menu} className={s.menu} aria-label="Menu">
        <div className={s.menuTop}>
          <Mark className={s.mark} />
          <button type="button" className={`${s.toggle} ui`} onClick={hide}>
            Close
          </button>
        </div>
        <nav aria-label="Main">
          <ul className={s.stack}>
            {NAV.map((n, i) => (
              <li key={n.href} style={{ "--i": i } as React.CSSProperties}>
                <Link href={n.href} onClick={hide}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ul className={s.profiles}>
          <li><a href={links.spotify} target="_blank" rel="noreferrer">Spotify</a></li>
          <li><a href={links.apple} target="_blank" rel="noreferrer">Apple Music</a></li>
          <li><a href={links.youtube} target="_blank" rel="noreferrer">YouTube</a></li>
          <li><a href={links.instagram} target="_blank" rel="noreferrer">Instagram</a></li>
        </ul>
      </dialog>
    </header>
  );
}
