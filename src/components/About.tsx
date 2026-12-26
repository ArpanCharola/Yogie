import Link from "next/link";
import type { Catalog } from "@/content/types";
import { PICTURES } from "@/lib/format";
import s from "./About.module.css";

/** Laid out as the back inlay of a jewel case: two folded spines, a printed photo and a numbered list. */
export function About({ links }: { links: Catalog["links"] }) {
  const profiles = [
    { label: "Spotify", href: links.spotify },
    { label: "Apple Music", href: links.apple },
    { label: "YouTube", href: links.youtube },
    { label: "Instagram", href: links.instagram },
  ];
  return (
    <section id="about" className={s.section} data-tone="ink" aria-labelledby="about-title">
      <div className="wrap">
        <div className={s.inlay} data-fold="">
          <Spine />
          <div className={s.card} data-tone="paper">
            <div className={s.text}>
              <h2 id="about-title" className="heading">
                About
              </h2>
              <p className={s.lead}>
                Yogie is a rapper, songwriter and composer from Mumbai. He leans to trap and fast chopper flows, and keeps a soft spot for
                electronic music and jazz.
              </p>
              <p className={s.more}>He has been putting out videos since 2019, and on the recent ones he directs and edits too.</p>
              <p>
                <Link href="/about" className="link ui">
                  Read the whole story
                </Link>
              </p>
              <p>
                <Link href="/music/the-mean-emcee" className="link ui">
                  The Mean Emcee is Yogie too.
                </Link>
              </p>
            </div>
            <ol className={s.links} aria-label="Profiles">
              {profiles.map((p, i) => (
                <li key={p.label}>
                  <a href={p.href} target="_blank" rel="noreferrer">
                    <span className="num" aria-hidden="true">
                      {i + 1}
                    </span>
                    {p.label}
                  </a>
                </li>
              ))}
            </ol>
            <img
              className={s.photo}
              src={`/img/artist/profile-660.webp${PICTURES}`}
              srcSet={`/img/artist/profile-330.webp${PICTURES} 330w, /img/artist/profile-660.webp${PICTURES} 660w`}
              sizes="(min-width: 768px) 600px, 100vw"
              width={660}
              height={496}
              alt="Yogie in profile, looking down, with a row of rings along one ear"
              loading="lazy"
            />
          </div>
          <Spine />
        </div>
      </div>
    </section>
  );
}

function Spine() {
  return (
    <div className={s.spine} aria-hidden="true">
      <b>Yogie</b>
      <span>Rapper, composer, songwriter</span>
      <span>Mumbai</span>
    </div>
  );
}
