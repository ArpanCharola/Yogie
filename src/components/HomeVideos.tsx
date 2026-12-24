import Link from "next/link";
import type { Video } from "@/content/types";
import { VideoCard } from "./VideoCard";
import s from "./HomeVideos.module.css";

export function HomeVideos({ videos, total }: { videos: Video[]; total: number }) {
  const [first, ...rest] = videos;
  return (
    <section className="section" data-tone="ink" aria-labelledby="videos">
      <div className="wrap">
        <div className={s.top}>
          <h2 id="videos" className="heading">
            Videos
          </h2>
          <Link href="/videos" className="link ui">
            All {total} videos
          </Link>
        </div>
        <div className={s.feature}>
          <VideoCard video={first} feature sizes="(min-width: 1200px) 66vw, 100vw" />
          <ul className={s.credits} aria-label={`Credits for ${first.song}`}>
            {first.credits.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
        <div className={s.row}>
          {rest.map((v) => (
            <VideoCard key={v.id} video={v} sizes="(min-width: 1200px) 24vw, (min-width: 768px) 48vw, 100vw" />
          ))}
        </div>
      </div>
    </section>
  );
}
