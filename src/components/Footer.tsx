import Link from "next/link";
import type { Catalog } from "@/content/types";
import { MARK_GROUPS, MARK_VIEWBOX } from "./Mark";
import s from "./Footer.module.css";

export function Footer({ links }: { links: Catalog["links"] }) {
  return (
    <footer className={s.footer} data-tone="ink">
      <div className="wrap">
        <div className={s.columns}>
          <nav aria-label="Footer">
            <ul className={s.pages}>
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
          <p className={s.hello}>
            <a href={links.instagram} target="_blank" rel="noreferrer">
              Say hello on Instagram
            </a>
          </p>
        </div>
        <div className={`${s.legal} small muted`}>
          <p>© 2026 Yogie</p>
          <p>Song previews are from Spotify and Apple Music.</p>
        </div>
      </div>
      <div className={s.ending} data-ending="" aria-hidden="true">
        <svg viewBox={MARK_VIEWBOX} fill="currentColor" fillRule="evenodd">
          {MARK_GROUPS.map((g) => (
            <path key={g.id} d={g.d} />
          ))}
        </svg>
      </div>
    </footer>
  );
}
