export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** For pictures that changed under the same name: /img is cached for a year, so raise it when they change again. */
export const PICTURES = "?v=2";

export const coverSrc = (slug: string, width: 96 | 320 | 640 | 1024) => `/img/cover/${slug}-${width}.webp`;

export const coverSrcSet = (slug: string) =>
  ([96, 320, 640, 1024] as const).map((w) => `${coverSrc(slug, w)} ${w}w`).join(", ");

/** Letters and digits only. Nobody types the dots in "kis.khet.ki.mooli". */
export const fold = (text: string) => text.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
