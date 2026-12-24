import Link from "next/link";
import type { Release } from "@/content/types";
import s from "./NextOnShelf.module.css";

export function NextOnShelf({ releases }: { releases: Release[] }) {
  return (
    <section className={s.section} data-tone="ink" aria-labelledby="next">
      <h2 id="next" className="sr">
        Next on the shelf
      </h2>
      {releases.map((r, i) => (
        <Link key={r.slug} href={`/music/${r.slug}`} className={s.spine} rel={i === 0 ? "prev" : "next"}>
          <span className={s.where}>{i === 0 ? "Previous" : "Next"}</span>
          <span className={s.title} lang="hi-Latn">
            {r.title}
          </span>
          <span className={s.artist}>{r.artist}</span>
        </Link>
      ))}
    </section>
  );
}
