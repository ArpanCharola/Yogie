import type { Metadata } from "next";
import { SongList } from "@/components/SongList";
import { catalog } from "@/content";
import s from "./page.module.css";

const { releases, appearsOn } = catalog;
const trackCount = releases.reduce((n, r) => n + r.tracks.length, 0);

export const metadata: Metadata = {
  title: "All songs by Yogie",
  description: `${trackCount} tracks on ${releases.length} releases. Listen to a preview of every one.`,
  alternates: { canonical: "/music" },
};

export default function MusicPage() {
  return (
    <div data-tone="paper" className={s.page}>
      <div className="wrap">
        <h1 className="heading">All songs</h1>
        <p className={s.helper}>
          {trackCount} tracks on {releases.length} releases. Every one has a preview.
        </p>
        <SongList releases={releases} appearsOn={appearsOn} />
      </div>
    </div>
  );
}
