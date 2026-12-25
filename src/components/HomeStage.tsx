"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Release, Track } from "@/content/types";
import { useIsLoadedRelease, usePlayer } from "@/lib/hooks";
import { useLayer } from "@/lib/layers";
import { player } from "@/lib/player";
import { scrollToY } from "@/lib/scroll";
import { stageHost, useStage } from "@/lib/stage-host";
import { useMedia } from "@/lib/use-media";
import { useViewMode } from "@/lib/view-mode";
import type { CdAnchor, HomeView } from "@/three/cd-stage";
import { CdObject } from "./CdObject";
import { HeldCase, SHEET } from "./HeldCase";
import { PauseIcon, PlayIcon } from "./icons";
import { MARK_GROUPS, MARK_VIEWBOX } from "./Mark";
import { Shelf } from "./Shelf";
import s from "./HomeStage.module.css";

type HomeStageProps = { releases: Release[]; heroTrackId: string };
/** Which case is in front of the shelf, whether it has arrived there, and whether WebGL draws it. */
type Held = { index: number; arrived: boolean; drawn: boolean };

const playerHeight = () => document.querySelector("[data-player-bar]")?.clientHeight ?? 0;

const playingTrack = (release: Release) => {
  const now = player.getState().loaded;
  return now?.release.slug === release.slug ? release.tracks.find((t) => t.id === now.track.id) : undefined;
};

export function HomeStage({ releases, heroTrackId }: HomeStageProps) {
  const heroRelease = releases[0];
  const heroTrack = heroRelease.tracks.find((t) => t.id === heroTrackId) ?? heroRelease.tracks[0];

  const hero = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const heroCd = useRef<CdAnchor>(null);
  const heldCd = useRef<CdAnchor>(null);
  const spines = useRef<(HTMLAnchorElement | null)[]>([]);

  const [held, setHeld] = useState<Held | null>(null);
  const heldNow = useRef<Held | null>(null);
  /** The page moves up to the shelf when a case is taken out, and back again if the reader has not moved on. */
  const moved = useRef<{ from: number; to: number } | null>(null);
  const [shown, setShown] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [drawn, setDrawn] = useState({ cd: false, shelf: false });

  const stage = useStage();
  const flat = useViewMode() === "flat";
  const sheet = useMedia(SHEET);
  const { loaded, status } = usePlayer();
  const heroLoaded = useIsLoadedRelease(heroRelease.slug);
  const heroPlaying = loaded?.track.id === heroTrack.id && (status === "playing" || status === "loading");
  const heroShown = (heroLoaded && heroRelease.tracks.find((t) => t.id === loaded?.track.id)) || heroTrack;
  const release = releases[shown];
  const heldTrack =
    release.tracks.find((t) => t.id === (loaded?.release.slug === release.slug ? loaded.track.id : chosen)) ?? release.tracks[0];

  const hold = useCallback((next: Held | null) => {
    heldNow.current = next;
    setHeld(next);
    if (next) setShown(next.index);
  }, []);

  const pull = useCallback(
    (index: number) => {
      const track = playingTrack(releases[index]) ?? releases[index].tracks[0];
      setChosen(track.id);
      setTime(null);
      const flying = stageHost.get()?.pull(index, track) ?? false;
      hold({ index, arrived: !flying, drawn: flying });
      const box = shelf.current?.getBoundingClientRect();
      moved.current = null;
      if (box && !window.matchMedia(SHEET).matches && Math.abs(box.top) > 1) {
        const to = window.scrollY + box.top;
        moved.current = { from: window.scrollY, to };
        // Lenis ends every scroll at the end of a click on a link, and a spine is one.
        requestAnimationFrame(() => scrollToY(to));
      }
    },
    [releases, hold],
  );

  /** `follow` brings focus, and if need be the page, back to the spine. */
  const putBack = useCallback(
    (follow: boolean) => {
      const now = heldNow.current;
      if (!now) return;
      hold(null);
      setTime(null);
      const slug = releases[now.index].slug;
      if (now.drawn) stageHost.get()?.putBack(now.index === 0 && player.getState().loaded?.release.slug === slug);
      const back = moved.current;
      moved.current = null;
      if (!follow) return;
      const stayed = back && Math.abs(window.scrollY - back.to) < 4;
      if (stayed) scrollToY(back.from);
      requestAnimationFrame(() => {
        const spine = spines.current[now.index];
        spine?.focus({ preventScroll: true });
        const box = spine?.getBoundingClientRect();
        if (!stayed && box && (box.top < 60 || box.bottom > window.innerHeight - playerHeight())) {
          const lying = box.width > box.height;
          const target = lying ? box.top - window.innerHeight / 2 : (shelf.current?.getBoundingClientRect().top ?? 0);
          scrollToY(window.scrollY + target);
        }
      });
    },
    [releases, hold],
  );

  useLayer(held !== null, () => putBack(true));

  // Give the stage this page's boxes, for as long as the page is here.
  const callbacks = useRef({ pull, putBack });
  useEffect(() => {
    callbacks.current = { pull, putBack };
  });
  useEffect(() => {
    const slots = spines.current.filter((el) => el !== null);
    if (flat || !hero.current || !shelf.current || !heroCd.current || !heldCd.current) return;
    const view: HomeView = {
      kind: "home", hero: hero.current, heroCd: heroCd.current, heroTrack, shelf: shelf.current, slots, held: heldCd.current, releases,
      onCd: () => setDrawn((d) => ({ ...d, cd: true })),
      onShelf: () => {
        setDrawn((d) => ({ ...d, shelf: true }));
        // Someone was quicker than the download and has a flat case open: give it its third dimension.
        const now = heldNow.current;
        if (!now || now.drawn) return;
        callbacks.current.pull(now.index);
        stageHost.get()?.skip();
      },
      onHeld: () => {
        const now = heldNow.current;
        if (now) hold({ ...now, arrived: true });
      },
      onAway: () => callbacks.current.putBack(false),
    };
    return stageHost.show(view);
  }, [flat, releases, heroTrack, hold]);

  // The letters sink into the shelf as the page scrolls.
  useEffect(() => {
    const el = hero.current;
    if (flat || !el) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const p = Math.min(1, Math.max(0, window.scrollY / el.offsetHeight));
      el.parentElement?.style.setProperty("--p", p.toFixed(4));
    };
    const queue = () => {
      frame ||= requestAnimationFrame(read);
    };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
    };
  }, [flat]);

  useEffect(() => stage?.setHero(heroShown, heroLoaded), [stage, heroShown, heroLoaded]);
  useEffect(() => {
    if (held?.drawn && stage?.slugs[0] === release.slug) stage.setTrack(heldTrack);
  }, [stage, held, release, heldTrack]);

  // When the music moves on to another release, the open case follows it.
  useEffect(() => {
    let before = player.getState().loaded?.release.slug;
    return player.subscribe(() => {
      const next = player.getState().loaded;
      if (next?.release.slug === before) return;
      const now = heldNow.current;
      const index = releases.findIndex((r) => r.slug === next?.release.slug);
      const track = releases[index]?.tracks.find((t) => t.id === next?.track.id);
      if (now && track && releases[now.index].slug === before && index !== now.index) {
        const wrapped = Math.abs(index - now.index) === releases.length - 1;
        const forward = index > now.index !== wrapped;
        hold({ ...now, index });
        if (now.drawn) stageHost.get()?.swap(releases[index], track, forward ? 1 : -1, index);
      }
      before = next?.release.slug;
    });
  }, [releases, hold]);

  useEffect(() => {
    if (held?.arrived) heldCd.current?.disc.focus({ preventScroll: true });
  }, [held?.arrived]);

  const play = (track: Track) => player.toggle({ track, release: { slug: heroRelease.slug, title: heroRelease.title } });
  const cdDrawn = !flat && drawn.cd;

  return (
    <section className={s.music} data-tone="ink" data-music="" aria-label="Music">
      <div ref={hero} className={s.hero} inert={held !== null}>
        <h1 className={s.mark} data-big-mark="">
          <span className="sr">Yogie</span>
          <svg viewBox={MARK_VIEWBOX} fill="currentColor" fillRule="evenodd" aria-hidden="true">
            {MARK_GROUPS.map((g, i) => (
              <g key={g.id} style={{ "--i": i } as CSSProperties} className={s.group}>
                <path d={g.d} />
              </g>
            ))}
          </svg>
        </h1>
        <p className={s.role}>Rapper. Mumbai.</p>
        <div className={s.heroCd}>
          <CdObject ref={heroCd} release={heroRelease} track={heroShown} covered={cdDrawn} held={heroLoaded} interactive={held === null} onScrub={setTime} />
        </div>
        <div className={s.copy}>
          <p className={`${s.subtitle} subtitle`} lang="hi-Latn">
            {held === null && time ? <span className="num">{time}</span> : heroRelease.title}
          </p>
          <p className={s.by}>yogie, {heroRelease.type}, 19 Nov 2026</p>
          <div className={s.actions}>
            <button type="button" className="button" onClick={() => play(heroTrack)}>
              {heroPlaying ? <PauseIcon /> : <PlayIcon />}
              {heroPlaying ? "Pause" : "Play"} {heroTrack.title}
            </button>
            <Link href={`/music/${heroRelease.slug}`} className="link ui">
              Open the EP
            </Link>
          </div>
        </div>
      </div>

      <div ref={shelf} id="shelf" className={s.shelfArea}>
        <Shelf
          ref={spines}
          releases={releases}
          drawn={!flat && drawn.shelf}
          away={held !== null}
          onHover={(i) => stage?.setHover(i ?? -1)}
          onPull={pull}
        />
        <HeldCase
          ref={heldCd}
          release={release}
          track={heldTrack}
          open={held !== null}
          arrived={held?.arrived ?? false}
          covered={!flat && (held?.drawn ?? cdDrawn)}
          sheet={sheet}
          time={held ? time : null}
          onScrub={setTime}
          onChoose={(t) => setChosen(t.id)}
          onSkip={() => stage?.skip()}
          onClose={() => putBack(true)}
        />
      </div>
    </section>
  );
}
