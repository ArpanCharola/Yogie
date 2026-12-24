import type { Metadata } from "next";
import Link from "next/link";
import s from "./not-found.module.css";

export const metadata: Metadata = { title: "Not on this shelf. Yogie", description: "There is no page at this address.", robots: { index: false } };

export default function NotFound() {
  return (
    <div className={`${s.page} wrap`} data-tone="ink" data-page="404">
      <h1 className={`${s.title} subtitle`}>nothing.on.this.shelf</h1>
      <div className={s.shelf} aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      <Link href="/music" className="button">
        Back to the music
      </Link>
    </div>
  );
}
