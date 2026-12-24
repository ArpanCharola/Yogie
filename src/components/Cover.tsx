"use client";
import { useIsLoadedRelease } from "@/lib/hooks";
import { coverSrc, coverSrcSet } from "@/lib/format";
import s from "./Cover.module.css";

type CoverProps = {
  slug: string;
  title: string;
  sizes: string;
  /** Colour regardless of the player, for the release that is in the visitor's hands. */
  held?: boolean;
  eager?: boolean;
  decorative?: boolean;
};

/** Cover art is grey until its release is held or loaded in the player. */
export function Cover({ slug, title, sizes, held = false, eager = false, decorative = false }: CoverProps) {
  const loaded = useIsLoadedRelease(slug);
  return (
    <img
      className={s.cover}
      data-held={held || loaded || undefined}
      src={coverSrc(slug, 640)}
      srcSet={coverSrcSet(slug)}
      sizes={sizes}
      width={640}
      height={640}
      alt={decorative ? "" : `Cover of ${title}`}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}
