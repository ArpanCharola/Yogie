import Link from "next/link";
import type { Plate } from "@/content";
import { FilmWall } from "./FilmWall";
import s from "./HomeVideos.module.css";

export function HomeVideos({ plates, total }: { plates: Plate[]; total: number }) {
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
        <FilmWall plates={plates} label="Newest videos" />
      </div>
    </section>
  );
}
