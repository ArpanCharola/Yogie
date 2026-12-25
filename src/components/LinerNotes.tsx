import type { Credits } from "@/content/types";
import { Title } from "./Title";
import s from "./LinerNotes.module.css";

export function LinerNotes({ credits }: { credits: Credits[] }) {
  if (!credits.length) return null;
  return (
    <section className="section" data-tone="paper" aria-labelledby="notes">
      <div className="wrap">
        <h2 id="notes" className="heading">
          Liner notes
        </h2>
        <dl className={s.songs} data-few={credits.length < 3 || undefined}>
          {credits.map((c, i) => (
            <div key={`${c.song}-${i}`} className={s.song}>
              <dt lang="hi-Latn">
                <Title>{c.song}</Title>
              </dt>
              <dd>
                {c.lines.map((l, n) => (
                  <p key={n}>{l}</p>
                ))}
                {c.lyricsUrl && (
                  <a className="link ui" href={c.lyricsUrl} target="_blank" rel="noreferrer" aria-label={`Read the lyrics of ${c.song} on YouTube`}>
                    Read the lyrics on YouTube
                  </a>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
