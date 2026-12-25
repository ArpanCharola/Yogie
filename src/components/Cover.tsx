import { coverSrc, coverSrcSet } from "@/lib/format";
import s from "./Cover.module.css";

type CoverProps = {
  slug: string;
  title: string;
  sizes: string;
  eager?: boolean;
  decorative?: boolean;
};

export function Cover({ slug, title, sizes, eager = false, decorative = false }: CoverProps) {
  return (
    <img
      className={s.cover}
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
