import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Cover } from "@/components/Cover";
import { allReleases, catalog } from "@/content";
import type { Release, Video } from "@/content/types";
import { PICTURES } from "@/lib/format";
import s from "./page.module.css";

const { videos } = catalog;

export const metadata: Metadata = {
  title: "About Yogie",
  description: "Yogie's songs, videos and cover art, from Sanki Mahol in 2019 to today.",
  alternates: { canonical: "/about" },
};

type Chapter = {
  id: string;
  years: [string, string?];
  title: string;
  /** Only what the release dates and credits show. */
  text: string;
  /** Video stills, the large one first. */
  stills: string[];
};

const CHAPTERS: Chapter[] = [
  {
    id: "first-videos",
    years: ["2019", "2020"],
    title: "Sanki Mahol and after",
    text: "It starts in February 2019 with Sanki Mahol. Khayalon Mein, Mashoor, D' Flex, Shayadse and Bad Trip follow before June is out. The next year brings 201, Sifar and Beta Naaz Hai.",
    stills: ["t_ew_AgG8kw", "Z7QsC6J_kAc", "3jB3y4-pB40", "gWlraylN37w"],
  },
  {
    id: "eps-and-albums",
    years: ["2021", "2023"],
    title: "KDMC and The Mean Emcee",
    text: "Bagheera, with Wroc, and then Buckle Up. KDMC comes next: five songs, and a video for each of them. The Mean Emcee reaches Spotify in 2023, and so does Kya Wajah Hai, with Vanishree Sahu singing alongside.",
    stills: ["SB2wai6iIz0", "DNUjPk7sqrw", "4IwzlXXkJtQ", "KxmfYyXcI3I"],
  },
  {
    id: "behind-the-camera",
    years: ["2024", "2025"],
    title: "Writing it, then shooting it",
    text: "Kya Naam Hai ? is made with Zedano and Newway. For Kaanafusi, Yogie writes and performs the song, then directs and edits the video too. Aadat follows in March 2025, directed by Rhitam Soibam and cut by Yogie.",
    stills: ["3I1SIL5NzJw", "Yda4WIjiin8", "J7-7a-5f0ko"],
  },
  {
    id: "six-releases",
    years: ["2026"],
    title: "Andhon Mein Kaana and on",
    text: "Andhon Mein Kaana runs thirteen tracks, skits included, each with its own visualiser by Sanika Kurade. Deewane Ki Hadd, made with Torono, arrives in August. By December there is it.only.takes.everything, and a new video for kis.khet.ki.mooli that Yogie directed.",
    stills: ["tWkMN-yKbRQ", "wcEJroGZDmk", "X5aFRnYcV3s", "VvzCCSextD8"],
  },
];

type Entry = { key: string; date: string; title: string; detail: string; href?: string; cover?: string; video?: string };

/** The mixtape is dated by its own title; Spotify only got it in 2025. */
const MIXTAPE = "for-the-sake-of-rhymes-mixtape-2019";

/** Older singles that all reached Spotify on one day. They are shown as a wall of their covers. */
const older = allReleases.filter((r) => r.reissue && r.type === "Single" && r.date.startsWith("2025"));

function releaseEntry(r: Release): Entry {
  const kind = r.slug === MIXTAPE ? "Mixtape" : r.type;
  const songs = r.tracks.length > 1 ? `${kind}, ${r.tracks.length} songs` : kind;
  const who = r.withYogie ? `, with ${r.artist}` : "";
  // A date from a second upload is not the day the songs came out.
  const when = r.slug === MIXTAPE ? "2019" : r.reissue ? `on Spotify since ${r.date.slice(0, 4)}` : r.dateLabel.replace("Released ", "");
  return {
    key: r.slug,
    date: r.slug === MIXTAPE ? "2019-12-31" : r.date,
    title: r.slug === MIXTAPE ? "For The Sake Of Rhymes" : r.title,
    detail: `${songs}${who} \u00b7 ${when}`,
    href: `/music/${r.slug}`,
    cover: r.slug,
  };
}

/** Every release, and every video that belongs to none of them, oldest first. */
function timeline(): Entry[] {
  const releases = allReleases.filter((r) => !older.includes(r)).map(releaseEntry);
  const onRelease = new Set(allReleases.flatMap((r) => r.videoIds));
  const loose = videos
    .filter((v) => !onRelease.has(v.id))
    .map((v) => ({ key: v.id, date: v.date, title: short(v.song), detail: `Video \u00b7 ${v.dateLabel}`, video: v.id }));
  return [...releases, ...loose].sort((a, b) => a.date.localeCompare(b.date));
}

/** YouTube titles carry the artist and tags the page has no use for. */
const short = (title: string) =>
  title
    .replace(/\s*\[OFFICIAL MUSIC VIDEO\]/i, "")
    .replace(/\s*\|.*$/, "")
    .replace(/^YOGIE - /, "");

const byId = new Map(videos.map((v) => [v.id, v]));
const still = (id: string) => byId.get(id) as Video;

function Still({ video, sizes }: { video: Video; sizes: string }) {
  return (
    <figure className={s.still}>
      <img
        src={`/img/video/${video.id}-960.webp${PICTURES}`}
        srcSet={`/img/video/${video.id}-480.webp${PICTURES} 480w, /img/video/${video.id}-960.webp${PICTURES} 960w`}
        sizes={sizes}
        width={960}
        height={540}
        alt={`Still from the video for ${short(video.song)}`}
        loading="lazy"
        decoding="async"
      />
      <figcaption className="small">
        {short(video.song)} <span className="muted">{video.dateLabel}</span>
      </figcaption>
    </figure>
  );
}

export default function AboutPage() {
  const entries = timeline();
  return (
    <>
      <section className={s.intro} data-tone="ink" aria-labelledby="about-title">
        <div className={`${s.introLayout} wrap`}>
          <div className={s.introText}>
            <h1 id="about-title" className="heading">
              About
            </h1>
            <p className={s.lead}>
              Yogie is a rapper, songwriter and composer from Mumbai. He leans to trap and fast chopper flows, and keeps a soft spot for
              electronic music and jazz.
            </p>
            <nav aria-label="Chapters">
              <ol className={s.index}>
                {CHAPTERS.map((c) => (
                  <li key={c.id}>
                    <a href={`#${c.id}`}>
                      <span className="num">{c.years.join(" to ")}</span>
                      {c.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
          <img
            className={s.portrait}
            src={`/img/artist/crouch-640.webp${PICTURES}`}
            srcSet={`/img/artist/crouch-320.webp${PICTURES} 320w, /img/artist/crouch-640.webp${PICTURES} 640w`}
            sizes="(min-width: 768px) 40vw, 100vw"
            width={640}
            height={639}
            alt="Yogie crouching in front of a red backdrop"
          />
        </div>
      </section>

      {CHAPTERS.map((c, i) => {
        const [from, to = from] = c.years;
        const own = entries.filter((e) => e.date.slice(0, 4) >= from && e.date.slice(0, 4) <= to);
        const [lead, ...rest] = c.stills.map(still);
        return (
          <section key={c.id} id={c.id} className={s.chapter} data-tone={i % 2 ? "ink" : "paper"} aria-labelledby={`${c.id}-title`}>
            <div className={`${s.layout} wrap`}>
              <div className={s.side}>
                <p className={`${s.years} num`} aria-hidden="true">
                  {c.years.map((y) => (
                    <span key={y}>{y}</span>
                  ))}
                </p>
                <h2 id={`${c.id}-title`} className="subtitle">
                  <span className="sr">{c.years.join(" to ")}: </span>
                  {c.title}
                </h2>
                <p className={s.text}>{c.text}</p>
              </div>
              <div className={s.body}>
                <div data-reveal="clip">
                  <Still video={lead} sizes="(min-width: 960px) 60vw, 100vw" />
                </div>
                <div className={s.row} style={{ "--n": rest.length } as CSSProperties}>
                  {rest.map((v) => (
                    <Still key={v.id} video={v} sizes="(min-width: 960px) 20vw, 50vw" />
                  ))}
                </div>
                <ol className={s.line}>
                  {own.map((e) => (
                    <li key={e.key} className={s.entry}>
                      <span className={s.thumb}>
                        {e.cover ? (
                          <Cover slug={e.cover} title={e.title} sizes="64px" decorative />
                        ) : (
                          <img src={`/img/video/${e.video}-480.webp${PICTURES}`} width={64} height={64} alt="" loading="lazy" decoding="async" />
                        )}
                      </span>
                      <div>
                        {e.href ? (
                          <Link href={e.href} className={s.title}>
                            {e.title}
                          </Link>
                        ) : (
                          <p className={s.title}>{e.title}</p>
                        )}
                        <p className="small muted">{e.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                {older.some((r) => r.date.slice(0, 4) >= from && r.date.slice(0, 4) <= to) && (
                  <>
                    <h3 className={s.shelfTitle}>Older songs, on Spotify since August 2025</h3>
                    <ul className={s.covers}>
                      {older.map((r) => (
                        <li key={r.slug}>
                          <Link href={`/music/${r.slug}`}>
                            <Cover slug={r.slug} title={r.title} sizes="(min-width: 960px) 15vw, 50vw" decorative />
                            <span className="small">{r.title}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          </section>
        );
      })}

    </>
  );
}
