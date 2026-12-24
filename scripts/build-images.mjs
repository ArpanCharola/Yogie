// Resizes source artwork from research/covers into public/img as WebP.
// Release covers keep their colour (the site greys them live); everything else is baked greyscale.
// Skips files that already exist, so it can be re-run cheaply.
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const SRC = "research/covers";
const OUT = "public/img";
const WEBP = { quality: 78, effort: 3 };

sharp.concurrency(2);
sharp.cache(false);

// YouTube pads 4:3 videos and Shorts with side bars inside a 16:9 thumbnail; keep only the picture.
const catalog = JSON.parse(readFileSync("research/catalog.json", "utf8"));
const ratios = new Map([
  ...catalog.videos.map((v) => [v.id, v.width && v.height ? v.width / v.height : 16 / 9]),
  ...catalog.shorts.map((v) => [v.id, 9 / 16]),
]);

function plan(file) {
  const name = file.replace(/\.jpg$/, "");
  if (name.startsWith("yt-"))
    return { dir: "video", name: name.slice(3), widths: [480, 960], grey: true };
  if (name.startsWith("reel-"))
    return { dir: "reel", name: name.slice(5), widths: [360, 720], grey: true };
  if (name.startsWith("artist-pick"))
    return { dir: "artist", name: "profile", widths: [330, 660], grey: true };
  if (name === "artist-spotify")
    return { dir: "artist", name: "crouch", widths: [320, 640], grey: true };
  if (name.startsWith("artist-") || name === "aadat-modd-ep") return null;
  return { dir: "cover", name, widths: [96, 320, 640, 1024], grey: false };
}

async function convert(file) {
  const p = plan(file);
  if (!p) return 0;
  const outDir = join(OUT, p.dir);
  mkdirSync(outDir, { recursive: true });
  const todo = p.widths
    .map((w) => ({ w, out: join(outDir, `${p.name}-${w}.webp`) }))
    .filter((t) => !existsSync(t.out));
  if (!todo.length) return 0;

  // Decode the large original once, then derive every size from the reduced copy.
  const largest = Math.max(...p.widths);
  let base = sharp(join(SRC, file));
  if (p.dir === "video") {
    const { width, height } = await base.metadata();
    const w = Math.round(height * (ratios.get(p.name) ?? 16 / 9));
    if (w < width - 4)
      base = base.extract({ left: Math.floor((width - w) / 2), top: 0, width: w, height });
  }
  base = base.resize({ width: largest, withoutEnlargement: true });
  if (p.grey) base = base.greyscale();
  const { data, info } = await base.raw().toBuffer({ resolveWithObject: true });
  const raw = { width: info.width, height: info.height, channels: info.channels };
  for (const t of todo) {
    await sharp(data, { raw })
      .resize({ width: t.w, withoutEnlargement: true })
      .webp(WEBP)
      .toFile(t.out);
  }
  return todo.length;
}

const files = readdirSync(SRC).filter((f) => f.endsWith(".jpg"));
let written = 0;
const queue = [...files];
await Promise.all(
  Array.from({ length: 2 }, async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
        const n = await convert(f);
        written += n;
      }
  }),
);
console.log(`${files.length} sources, ${written} images written`);

// Share images, 1200 x 630: the cover beside the mark; the mark alone for the site.
const SHARE = join(OUT, "share");
mkdirSync(SHARE, { recursive: true });
const paths = [...readFileSync("src/components/Mark.tsx", "utf8").matchAll(/d: "([^"]+)"/g)].map((m) => m[1]);
const markSvg = (size) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 197 196"><g fill="#fff" fill-rule="evenodd">${paths.map((d) => `<path d="${d}"/>`).join("")}</g></svg>`,
  );
const share = async (name, layers) => {
  const out = join(SHARE, `${name}.jpg`);
  if (existsSync(out)) return;
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#0a0a0a" } })
    .composite(layers)
    .jpeg({ quality: 82 })
    .toFile(out);
};
await share("site", [{ input: markSvg(470), left: 80, top: 80 }]);
for (const f of readdirSync(join(OUT, "cover")).filter((f) => f.endsWith("-1024.webp"))) {
  const input = await sharp(join(OUT, "cover", f)).resize(630, 630).toBuffer();
  await share(f.replace("-1024.webp", ""), [
    { input, left: 0, top: 0 },
    { input: markSvg(330), left: 750, top: 150 },
  ]);
}
