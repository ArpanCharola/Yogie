import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, type Texture } from "three";
import { MARK_GROUPS } from "@/components/Mark";
import type { Release, Track } from "@/content/types";
import { coverSrc } from "@/lib/format";
import { spineTone } from "@/lib/spine";

type Ctx = CanvasRenderingContext2D;

const fontFamily = () =>
  getComputedStyle(document.documentElement).getPropertyValue("--font-archivo").trim() || "sans-serif";

export const loadPrintFont = () =>
  Promise.all([document.fonts.load(`700 40px ${fontFamily()}`), document.fonts.load(`500 40px ${fontFamily()}`)]).catch(
    () => undefined,
  );

function canvas(width: number, height: number): Ctx {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("2D canvas is not available");
  return ctx;
}

function texture(ctx: Ctx, anisotropy: number) {
  const t = new CanvasTexture(ctx.canvas);
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = anisotropy;
  return t;
}

function setFont(ctx: Ctx, weight: number, size: number, tracking = -0.05) {
  ctx.font = `${weight} ${size}px ${fontFamily()}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${tracking * size}px`;
}

/** Sets the largest size up to `max` at which the text fits, and returns it. */
function fitFont(ctx: Ctx, text: string, weight: number, max: number, width: number) {
  setFont(ctx, weight, max);
  const size = Math.min(max, (max * width) / ctx.measureText(text).width);
  setFont(ctx, weight, size);
  return size;
}

function drawMark(ctx: Ctx, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 197, size / 196);
  for (const g of MARK_GROUPS) ctx.fill(new Path2D(g.d), "evenodd");
  ctx.restore();
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const ROWS = 12;
const STRIP_W = 1024;

/** A sheet of printed spines, filled column by column. */
export type SpineAtlas = { map: Texture; cols: number; rows: number; thickness: number };
export type SpinePrint = { slug: string; title: string; artist?: string; year?: string; tone: number };

export const spinePrint = (r: Release, tone: number): SpinePrint => ({
  slug: r.slug, title: r.title, artist: r.artist, year: r.reissue ? undefined : r.date.slice(0, 4), tone,
});

/** Thumbnail, title, artist and, where it is reliable, the year. `thickness` is in millimetres on a 125 mm spine. */
export async function drawSpineAtlas(spines: SpinePrint[], thickness: number, anisotropy: number): Promise<SpineAtlas> {
  const thumbs = await Promise.all(spines.map((s) => loadImage(coverSrc(s.slug, 96))));
  const cols = Math.ceil(spines.length / ROWS);
  const rows = Math.min(ROWS, spines.length);
  const h = Math.round((STRIP_W * thickness) / 125);
  const size = h / 85;
  const ctx = canvas(STRIP_W * cols, h * rows);
  ctx.textBaseline = "middle";
  spines.forEach((s, i) => {
    const tone = spineTone(s.tone);
    const x = Math.floor(i / ROWS) * STRIP_W;
    const y = (i % ROWS) * h;
    const mid = y + h / 2 + 2;
    ctx.fillStyle = tone.paper;
    ctx.fillRect(x, y, STRIP_W, h);
    const thumb = thumbs[i];
    if (thumb) ctx.drawImage(thumb, x + 10, y + 10, h - 20, h - 20);

    ctx.fillStyle = tone.ink;
    ctx.textAlign = "right";
    setFont(ctx, 500, 30 * Math.min(size, 1.25), -0.02);
    const tail = [s.artist, s.year].filter(Boolean).join("  ");
    ctx.fillText(tail, x + STRIP_W - 24, mid);
    const tailWidth = ctx.measureText(tail).width;

    ctx.textAlign = "left";
    fitFont(ctx, s.title, 700, 52 * Math.min(size, 1.3), STRIP_W - tailWidth - h - 70);
    ctx.fillText(s.title, x + h + 10, mid);
  });
  return { map: texture(ctx, anisotropy), cols, rows, thickness };
}

function splitTitle(title: string): string[] {
  if (title.length < 14) return [title];
  const breaks = [...title.matchAll(/[ .]/g)].map((m) => m.index + 1);
  if (!breaks.length) return [title];
  const best = breaks.reduce((a, b) => (Math.abs(b - title.length / 2) < Math.abs(a - title.length / 2) ? b : a));
  return [title.slice(0, best).trimEnd(), title.slice(best)];
}

const DISC = 1024;
const MM = DISC / 120;

/** Black and white ink; transparent parts are bare aluminium. A total of 0 leaves the track number out. */
export function drawDiscPrint(track: Track, position: number, total: number, anisotropy: number): Texture {
  const ctx = canvas(DISC, DISC);
  const c = DISC / 2;
  ctx.fillStyle = "#000";

  // Lower half in solid ink, so the turn of the disc is readable from across the room.
  ctx.beginPath();
  ctx.arc(c, c, 58.3 * MM, 0, Math.PI);
  ctx.fill();

  // Index line at twelve o'clock: it points at the current time on the tick ring.
  ctx.fillRect(c - 0.6 * MM, c - 58.3 * MM, 1.2 * MM, 34 * MM);
  drawMark(ctx, c - 47 * MM, c - 19.5 * MM, 15 * MM);
  setFont(ctx, 700, 3.7 * MM, -0.02);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "right";
  if (total > 0) ctx.fillText(total > 1 ? `Track ${position} of ${total}` : "Single", c + 53 * MM, c - 4.6 * MM);

  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines = splitTitle(track.title);
  const size = Math.min(
    ...lines.map((l, i) => fitFont(ctx, l, 700, 15 * MM, (lines.length === 1 ? 88 : i === 0 ? 88 : 74) * MM)),
  );
  setFont(ctx, 700, size, -0.055);
  const top = lines.length === 1 ? 33 : 27;
  lines.forEach((l, i) => ctx.fillText(l, c, c + top * MM + i * size * 0.92));
  fitFont(ctx, track.artists, 500, 3.9 * MM, 44 * MM);
  ctx.fillText(track.artists, c, c + 50.8 * MM);
  return texture(ctx, anisotropy);
}
