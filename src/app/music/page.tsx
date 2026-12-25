import type { Metadata } from "next";
import { SongList } from "@/components/SongList";
import { catalog } from "@/content";
import type { Release } from "@/content/types";
import { plural } from "@/lib/format";
import s from "./page.module.css";

const { releases, appearsOn } = catalog;
const count = (list: Release[]) => list.reduce((n, r) => n + r.tracks.length, 0);
const summary = `${plural(count(releases), "track")} on ${plural(releases.length, "release")}, and ${count(appearsOn)} more on other artists’ releases.`;

export const metadata: Metadata = {
  title: "All songs by Yogie",
  description: `${summary} Listen to a preview of every one.`,
  alternates: { canonical: "/music" },
};

export default function MusicPage() {
  return (
    <div data-tone="paper" className={s.page}>
      <div className="wrap">
        <h1 className="heading">All songs</h1>
        <p className={s.helper}>
          {summary} Every one has a preview.
        </p>
        <SongList releases={releases} appearsOn={appearsOn} />
      </div>
    </div>
  );
}
