"use client";
import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import type { Catalog, Track } from "@/content/types";
import { usePlayer } from "@/lib/hooks";
import { stageHost } from "@/lib/stage-host";
import { useViewMode } from "@/lib/view-mode";
import { MARK_GROUPS, MARK_VIEWBOX } from "./Mark";
import s from "./Footer.module.css";

type Release = { slug: string; title: string };
type FooterProps = { links: Catalog["links"]; newest: { release: Release; track: Track } };

/**
 * The last screen of every page. The CD that is playing, or the newest one, goes back into its case and
 * the case turns edge-on to become the letter i of the name.
 */
export function Footer({ links, newest }: FooterProps) {
  const mark = useRef<HTMLDivElement>(null);
  const { loaded } = usePlayer();
  const flat = useViewMode() === "flat";
  const { release, track } = loaded ?? newest;
  const inColour = loaded !== null;

  useEffect(() => {
    const el = mark.current;
    if (flat || !el) return;
    const near = new IntersectionObserver(
      ([e]) =>
        stageHost.setEnding(
          e.isIntersecting ? { mark: el, release, track, inColour, onProgress: (p) => el.style.setProperty("--q", p.toFixed(4)) } : null,
        ),
      { rootMargin: "100% 0px" },
    );
    near.observe(el);
    return () => {
      near.disconnect();
      stageHost.setEnding(null);
      el.style.removeProperty("--q");
    };
  }, [flat, release, track, inColour]);

  return (
    <footer className={s.footer} data-tone="ink">
      <div className={`${s.layout} wrap`}>
        <div ref={mark} className={s.mark} data-ending="">
          <svg viewBox={MARK_VIEWBOX} fill="currentColor" fillRule="evenodd" role="img" aria-label="Yogie">
            {MARK_GROUPS.map((g, i) => (
              <path key={g.id} d={g.d} data-letter={g.id} style={{ "--i": i } as CSSProperties} />
            ))}
          </svg>
        </div>
        <div className={s.words}>
          <p className={s.hello}>
            <a href={links.instagram} target="_blank" rel="noreferrer">
              Say hello on Instagram
            </a>
          </p>
          <Link href="/#shelf" className={`${s.back} button ghost`}>
            Back to the shelf
          </Link>
          <nav className={s.pages} aria-label="Footer">
            <ul>
              <li><Link href="/music">Music</Link></li>
              <li><Link href="/videos">Videos</Link></li>
              <li><Link href="/#reels">Reels</Link></li>
              <li><Link href="/#about">About</Link></li>
            </ul>
          </nav>
          <ul className={s.profiles} aria-label="Profiles">
            <li><a href={links.spotify} target="_blank" rel="noreferrer">Spotify</a></li>
            <li><a href={links.apple} target="_blank" rel="noreferrer">Apple Music</a></li>
            <li><a href={links.youtube} target="_blank" rel="noreferrer">YouTube</a></li>
            <li><a href={links.instagram} target="_blank" rel="noreferrer">Instagram</a></li>
          </ul>
          <div className={`${s.legal} small muted`}>
            <p>© 2026 Yogie</p>
            <p>Song previews are from Spotify and Apple Music.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
