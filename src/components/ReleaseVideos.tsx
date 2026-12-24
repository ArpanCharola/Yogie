import type { Video } from "@/content/types";
import { ShortsGrid } from "./ShortsGrid";
import { VideoCard } from "./VideoCard";
import s from "./ReleaseVideos.module.css";

export function ReleaseVideos({ videos, shorts }: { videos: Video[]; shorts: Video[] }) {
  if (!videos.length && !shorts.length) return null;
  const lone = videos.length === 1;
  return (
    <section className="section" data-tone="ink" aria-labelledby="release-videos">
      <div className="wrap">
        <h2 id="release-videos" className={`${s.heading} heading`}>
          Videos
        </h2>
        {videos.length > 0 && (
          <div className={s.grid} data-lone={lone || undefined}>
            {videos.map((v) => (
              <VideoCard key={v.id} video={v} sizes={lone ? "(min-width: 1200px) 66vw, 100vw" : "(min-width: 1200px) 32vw, (min-width: 768px) 48vw, 100vw"} />
            ))}
          </div>
        )}
        {shorts.length > 0 && <ShortsGrid shorts={shorts} />}
      </div>
    </section>
  );
}
