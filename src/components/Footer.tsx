import Link from "next/link";
import type { Catalog } from "@/content/types";
import { Mark } from "./Mark";
import s from "./Footer.module.css";

/** The end of every page: the name, a way to say hello and the links. It does not move. */
export function Footer({ links }: { links: Catalog["links"] }) {
  return (
    <footer className={s.footer} data-tone="ink">
      <div className={`${s.layout} wrap`}>
        <Mark className={s.mark} title="Yogie" />
        <p className={s.hello}>
          <a href={links.instagram} target="_blank" rel="noreferrer">
            Say hello on Instagram
          </a>
        </p>
        <nav className={s.pages} aria-label="Footer">
          <ul>
            <li><Link href="/music">Music</Link></li>
            <li><Link href="/videos">Videos</Link></li>
            <li><Link href="/#reels">Reels</Link></li>
            <li><Link href="/about">About</Link></li>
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
    </footer>
  );
}
