import type { Metadata } from "next";
import { FilmWall } from "@/components/FilmWall";
import { ShortsGrid } from "@/components/ShortsGrid";
import { catalog, toPlates } from "@/content";
import type { Video } from "@/content/types";
import s from "./page.module.css";

const { videos, shorts } = catalog;
const FEWEST = 3;

export const metadata: Metadata = {
  title: "Videos by Yogie",
  description: `${videos.length} videos and ${shorts.length} Shorts by Yogie, newest first.`,
  alternates: { canonical: "/videos" },
};

type Era = { years: string[]; videos: Video[] };

/** One wall for each year; a year with only a video or two shares its wall with the year before it. */
function byEra(list: Video[]): Era[] {
  const eras: Era[] = [];
  for (const v of list) {
    const year = v.date.slice(0, 4);
    const era = eras.at(-1);
    if (era && (era.years.includes(year) || era.videos.length < FEWEST)) {
      era.videos.push(v);
      if (!era.years.includes(year)) era.years.push(year);
    } else eras.push({ years: [year], videos: [v] });
  }
  return eras;
}

export default function VideosPage() {
  return (
    <div data-tone="ink" className={s.page}>
      <div className="wrap">
        <h1 className="heading">Videos</h1>
        <p className={s.helper}>
          {videos.length} videos and {shorts.length} Shorts, newest first.
        </p>
        {byEra(videos).map((era) => {
          const years = era.years.length > 1 ? `${era.years.at(-1)} to ${era.years[0]}` : era.years[0];
          return (
            <section key={years} className={s.year} aria-labelledby={`y${era.years[0]}`}>
              <h2 id={`y${era.years[0]}`} className={s.yearTitle}>
                Uploaded <span className="num">{years}</span>
              </h2>
              <FilmWall plates={toPlates(era.videos)} label={`Videos uploaded ${years}`} />
            </section>
          );
        })}
        <section className={s.shorts} aria-labelledby="shorts">
          <h2 id="shorts" className="heading">
            Shorts
          </h2>
          <ShortsGrid shorts={shorts} />
        </section>
      </div>
    </div>
  );
}
