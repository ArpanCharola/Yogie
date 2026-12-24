"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Catalog } from "@/content/types";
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
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  const show = () => {
    dialog.current?.showModal();
    setOpen(true);
  };
  const hide = () => dialog.current?.close();

  // Leaving phone width with the menu open would otherwise strand a modal nobody can see.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 768px)");
    const close = () => wide.matches && dialog.current?.close();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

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
      <button type="button" className={`${s.toggle} ui`} aria-expanded={open} onClick={show}>
        Menu
      </button>
      <dialog ref={dialog} className={s.menu} aria-label="Menu" onClose={() => setOpen(false)} data-lenis-prevent="">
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
