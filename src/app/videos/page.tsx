import type { Metadata } from "next";
import { ShortsGrid } from "@/components/ShortsGrid";
import { VideoCard } from "@/components/VideoCard";
import { catalog } from "@/content";
import type { Video } from "@/content/types";
import s from "./page.module.css";

const { videos, shorts } = catalog;

export const metadata: Metadata = {
  title: "Videos by Yogie",
  description: `${videos.length} videos and ${shorts.length} Shorts by Yogie, newest first.`,
  alternates: { canonical: "/videos" },
};

function byYear(list: Video[]) {
  const years = new Map<string, Video[]>();
  for (const v of list) {
    const y = v.date.slice(0, 4);
    years.set(y, [...(years.get(y) ?? []), v]);
  }
  return [...years];
}

export default function VideosPage() {
  return (
    <div data-tone="ink" className={s.page}>
      <div className="wrap">
        <h1 className="heading">Videos</h1>
        <p className={s.helper}>
          {videos.length} videos and {shorts.length} Shorts, newest first.
        </p>
        {byYear(videos).map(([year, list]) => (
          <section key={year} className={s.year} aria-labelledby={`y${year}`}>
            <h2 id={`y${year}`} className={s.yearTitle}>
              Uploaded <span className="num">{year}</span>
            </h2>
            <div className={s.grid}>
              {list.map((v) => (
                <VideoCard key={v.id} video={v} sizes="(min-width: 1200px) 25vw, (min-width: 768px) 48vw, 100vw" />
              ))}
            </div>
          </section>
        ))}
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
