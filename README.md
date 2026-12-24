# Yogie

Portfolio site for Yogie, a rapper from Mumbai. Every release is a CD on a shelf: pull one out, press the disc to play the preview, turn it to move through the song.

Next.js (App Router), TypeScript, Three.js, GSAP, Lenis, CSS Modules.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm run typecheck
npm run lint
```

Set `NEXT_PUBLIC_SITE_URL` to the public address before a production build. Share images and the sitemap use it.

Add `?view=flat` to any page for the version without WebGL, or `?view=3d` to force the 3D one. Visitors who ask for reduced motion get the flat version.

## Rebuild the content

The site reads only `src/content/catalog.json` and `public/img`, and both are committed. The raw research they come from stays on the owner's computer in `research/`, outside git.

```bash
npm run content    # research/ to src/content/catalog.json
npm run images     # research/ to public/img, skips files that exist
```

`npm run content` stops with an error if its output holds audience numbers, lyrics or private details.

## Where things are

- `src/app`: pages
- `src/components`: interface, one CSS module each
- `src/three`: the CD, the shelf and their shaders
- `src/lib/player.ts`: the one audio player that the bar, the lists and the discs share
