import { toPlates } from "@/content";
import type { Video } from "@/content/types";
import { FilmWall } from "./FilmWall";
import { ShortsGrid } from "./ShortsGrid";
import s from "./ReleaseVideos.module.css";

export function ReleaseVideos({ videos, shorts }: { videos: Video[]; shorts: Video[] }) {
  if (!videos.length && !shorts.length) return null;
  return (
    <section className="section" data-tone="ink" aria-labelledby="release-videos">
      <div className={`${s.stack} wrap`}>
        <h2 id="release-videos" className="heading">
          Videos
        </h2>
        {videos.length > 0 && <FilmWall plates={toPlates(videos)} label="Videos of this release" />}
        {shorts.length > 0 && <ShortsGrid shorts={shorts} />}
      </div>
    </section>
  );
}
