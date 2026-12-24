import Link from "next/link";
import type { Catalog } from "@/content/types";
import s from "./About.module.css";

export function About({ links }: { links: Catalog["links"] }) {
  const profiles = [
    { label: "Spotify", href: links.spotify },
    { label: "Apple Music", href: links.apple },
    { label: "YouTube", href: links.youtube },
    { label: "Instagram", href: links.instagram },
  ];
  return (
    <section id="about" className={`${s.section} section`} data-tone="paper" aria-labelledby="about-title">
      <div className={`${s.layout} wrap`}>
        <div className={s.text}>
          <h2 id="about-title" className="heading">
            About
          </h2>
          <p className={s.lead}>
            Yogie is a rapper, composer and songwriter from Mumbai. Trap and fast chopper flows are home ground; electronic and jazz are personal favourites.
          </p>
          <p>The first uploads on this channel are from 2019. On the newest videos, Yogie also directs and edits.</p>
          <p>
            <Link href="/music/the-mean-emcee" className="link ui">
              The Mean Emcee is Yogie too.
            </Link>
          </p>
          <ul className={s.links}>
            {profiles.map((p) => (
              <li key={p.label}>
                <a href={p.href} target="_blank" rel="noreferrer">
                  {p.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className={s.photo}>
          <img
            src="/img/artist/profile-660.webp"
            srcSet="/img/artist/profile-330.webp 330w, /img/artist/profile-660.webp 660w"
            sizes="(min-width: 768px) 600px, 100vw"
            width={660}
            height={496}
            alt="Yogie in profile, looking down, with a row of rings along one ear"
            loading="lazy"
          />
        </div>
      </div>
    </section>
  );
}
