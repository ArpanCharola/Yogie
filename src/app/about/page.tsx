import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Cover } from "@/components/Cover";
import { allReleases, catalog } from "@/content";
import type { Release, Video } from "@/content/types";
import { PICTURES, plural } from "@/lib/format";
import s from "./page.module.css";

const { videos } = catalog;

export const metadata: Metadata = {
  title: "About Yogie: the story since 2019",
  description: "Yogie's releases and videos from the first upload in 2019 to today, in four chapters.",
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
    title: "First videos",
    text: "The first video on Yogie's channel, Sanki Mahol, went up in February 2019, and five more followed by June. 2020 brought 201, Sifar and the single Beta Naaz Hai.",
    stills: ["t_ew_AgG8kw", "Z7QsC6J_kAc", "3jB3y4-pB40", "gWlraylN37w"],
  },
  {
    id: "eps-and-albums",
    years: ["2021", "2023"],
    title: "EPs and The Mean Emcee",
    text: "Bagheera with Wroc came out in 2021, then Buckle Up and the KDMC EP in 2022. Five videos landed between December 2022 and January 2023, followed by the Kya Wajah Hai videos in April.",
    stills: ["SB2wai6iIz0", "DNUjPk7sqrw", "4IwzlXXkJtQ", "KxmfYyXcI3I"],
  },
  {
    id: "behind-the-camera",
    years: ["2024", "2025"],
    title: "Behind the camera",
    text: "Kya Naam Hai ? arrived in December 2024, Kaanafusi in January 2025 and Aadat in March. On Kaanafusi, Yogie is credited with writing, performing, directing and editing.",
    stills: ["3I1SIL5NzJw", "Yda4WIjiin8", "J7-7a-5f0ko"],
  },
  {
    id: "six-releases",
    years: ["2026"],
    title: "Six releases in a year",
    text: "A 13-track album, Andhon Mein Kaana. Two EPs, Deewane Ki Hadd and it.only.takes.everything. Three singles.",
    stills: ["tWkMN-yKbRQ", "wcEJroGZDmk", "X5aFRnYcV3s", "VvzCCSextD8"],
  },
];

type Entry = { key: string; date: string; title: string; detail: string; note?: string; href?: string; cover?: string };

/** The mixtape is dated by its own title; Spotify only got it in 2025. */
const MIXTAPE = "for-the-sake-of-rhymes-mixtape-2019";

const releaseEntry = (r: Release): Entry => ({
  key: r.slug,
  date: r.slug === MIXTAPE ? "2019-12-31" : r.date,
  title: r.title,
  detail: `${r.withYogie ? `${r.artist} with Yogie. ` : ""}${r.type}. ${r.dateLabel}`,
  note: r.dateNote,
  href: `/music/${r.slug}`,
  cover: r.slug,
});

/** Every release, and every video that belongs to none of them, oldest first. */
function timeline(): Entry[] {
  // Older singles that all reached Spotify on one day are one line, not eight.
  const late = allReleases.filter((r) => r.reissue && r.type === "Single" && r.date.startsWith("2025"));
  const releases = allReleases.filter((r) => !late.includes(r)).map(releaseEntry);
  if (late.length)
    releases.push({
      key: "late",
      date: late[0].date,
      title: `${plural(late.length, "older song")} reach Spotify`,
      detail: late[0].dateLabel,
      note: late.map((r) => r.title).join(", "),
      href: "/music",
    });
  const onRelease = new Set(allReleases.flatMap((r) => r.videoIds));
  const loose = videos
    .filter((v) => !onRelease.has(v.id))
    .map((v) => ({ key: v.id, date: v.date, title: short(v.song), detail: `Video. ${v.dateLabel}` }));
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
              Yogie is a rapper, composer and songwriter from Mumbai. Trap and fast chopper flows are home ground; electronic and jazz are personal
              favourites.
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
                      <span className={s.thumb}>{e.cover && <Cover slug={e.cover} title={e.title} sizes="64px" decorative />}</span>
                      <div>
                        {e.href ? (
                          <Link href={e.href} className={s.title}>
                            {e.title}
                          </Link>
                        ) : (
                          <p className={s.title}>{e.title}</p>
                        )}
                        <p className="small muted">{e.detail}</p>
                        {e.note && <p className="small muted">{e.note}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>
        );
      })}

    </>
  );
}
