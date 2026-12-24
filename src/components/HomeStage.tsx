"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import type { Release } from "@/content/types";
import { coverSrc } from "@/lib/format";
import { useIsLoadedRelease, usePlayer } from "@/lib/hooks";
import { player } from "@/lib/player";
import { spineTone } from "@/lib/spine";
import type { CdAnchor, StageState } from "@/three/cd-stage";
import { CdObject } from "./CdObject";
import { PauseIcon, PlayIcon } from "./icons";
import { MARK_GROUPS, MARK_VIEWBOX } from "./Mark";
import { Title } from "./Title";
import { TrackList } from "./TrackRow";
import { useCdStage } from "./useCdStage";
import s from "./HomeStage.module.css";

type HomeStageProps = { releases: Release[]; heroTrackId: string };

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function HomeStage({ releases, heroTrackId }: HomeStageProps) {
  const heroRelease = releases[0];
  const heroTrack = heroRelease.tracks.find((t) => t.id === heroTrackId) ?? heroRelease.tracks[0];

  const track = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const heroCd = useRef<CdAnchor>(null);
  const heldCd = useRef<CdAnchor>(null);
  const spines = useRef<(HTMLAnchorElement | null)[]>([]);

  const [phase, setPhase] = useState<StageState>("hero");
  const [held, setHeld] = useState<number | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [entry, setEntry] = useState(0);

  const { loaded, status } = usePlayer();
  const heroLoaded = useIsLoadedRelease(heroRelease.slug);
  const heroPlaying = loaded?.track.id === heroTrack.id && (status === "playing" || status === "loading");
  const release = releases[held ?? 0];
  const heldTrack =
    release.tracks.find((t) => t.id === (loaded?.release.slug === release.slug ? loaded.track.id : chosen)) ?? release.tracks[0];
  const heroShown = (heroLoaded && heroRelease.tracks.find((t) => t.id === loaded?.track.id)) || heroTrack;

  const lastHeld = useRef<number | null>(null);
  const onState = useCallback((next: StageState) => {
    setPhase(next);
    if (next === "shelf" || next === "hero") setHeld(null);
  }, []);

  const { getStage, ready, mode } = useCdStage({
    root: pin, host, hero: heroCd, held: heldCd,
    slots: () => spines.current.filter((el): el is HTMLAnchorElement => el !== null),
    releases, release: heroRelease, track: heroTrack, onState,
  });
  const flat = mode === "flat";
  const inShelf = flat || phase === "shelf";
  const isHeld = held !== null && phase === "held";

  // Scroll position drives the stage directly; Lenis has already smoothed it.
  useEffect(() => {
    if (flat) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const t = track.current;
      const v = pin.current;
      if (!t || !v) return;
      const travel = t.offsetHeight - v.offsetHeight;
      const scrolled = -t.getBoundingClientRect().top - (v.offsetHeight - window.innerHeight);
      const p = clamp01(scrolled / (travel * 0.86));
      v.style.setProperty("--p", p.toFixed(4));
      getStage()?.setProgress(p);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [flat, getStage, ready]);

  // The player bar takes room from the shelf; read the new boxes once it is in the page.
  const playerOpen = loaded !== null;
  useEffect(() => {
    const id = requestAnimationFrame(() => getStage()?.relayout());
    return () => cancelAnimationFrame(id);
  }, [playerOpen, getStage]);

  useEffect(() => {
    if (held === null) getStage()?.setColour(heroLoaded);
  }, [heroLoaded, held, getStage, ready]);
  useEffect(() => {
    if (held === null) getStage()?.setTrack(heroShown);
    else if (getStage()?.currentRelease.slug === release.slug) getStage()?.setTrack(heldTrack);
  }, [heldTrack, heroShown, held, release, getStage, ready]);

  const pull = useCallback(
    (i: number) => {
      const r = releases[i];
      const now = player.getState().loaded;
      const first = (now?.release.slug === r.slug && r.tracks.find((t) => t.id === now.track.id)) || r.tracks[0];
      setHovered(null);
      setChosen(first.id);
      setHeld(i);
      const st = getStage();
      if (st) st.pull(i, first);
      else setPhase("held");
    },
    [releases, getStage],
  );

  const putBack = useCallback(
    (instantly = false) => {
      const slug = getStage()?.currentRelease.slug;
      setTime(null);
      const st = getStage();
      if (st) st.putBack(player.getState().loaded?.release.slug === slug, instantly);
      else onState("shelf");
    },
    [getStage, onState],
  );

  // Focus follows the case out of the shelf and back to its slot.
  useEffect(() => {
    if (isHeld) heldCd.current?.disc.focus({ preventScroll: true });
    else if (held === null && lastHeld.current !== null) spines.current[lastHeld.current]?.focus({ preventScroll: true });
    if (isHeld || held === null) lastHeld.current = held;
  }, [isHeld, held]);

  useEffect(() => {
    if (held === null) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) putBack();
    };
    const away = new IntersectionObserver(([e]) => e.intersectionRatio < 0.4 && putBack(true), { threshold: [0.4] });
    window.addEventListener("keydown", onKey);
    if (pin.current) away.observe(pin.current);
    return () => {
      window.removeEventListener("keydown", onKey);
      away.disconnect();
    };
  }, [held, putBack]);

  const hover = (i: number | null) => {
    setHovered(i);
    getStage()?.setHover(i ?? -1);
  };

  const spineKey = (e: KeyboardEvent, i: number) => {
    const last = releases.length - 1;
    const to: Record<string, number> = {
      ArrowRight: Math.min(last, i + 1), ArrowDown: Math.min(last, i + 1), ArrowLeft: Math.max(0, i - 1), ArrowUp: Math.max(0, i - 1), Home: 0, End: last,
    };
    if (!(e.key in to)) return;
    e.preventDefault();
    setEntry(to[e.key]);
    spines.current[to[e.key]]?.focus({ preventScroll: true });
  };

  const spineFocus = (i: number) => {
    setEntry(i);
    hover(i);
    // Tabbing here from the hero has to bring the shelf into view, since the stage itself is pinned.
    if (!flat && phase === "hero") document.getElementById("shelf")?.scrollIntoView();
  };

  const spineClick = (e: MouseEvent, i: number) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    pull(i);
  };

  const heading = hovered === null ? "The shelf" : releases[hovered].title;

  return (
    <section ref={track} className={s.track} data-tone="ink" aria-label="Music">
      <span id="shelf" className={s.target} />
      <div ref={pin} className={s.pin} data-phase={flat ? "shelf" : phase} data-ready={ready || undefined} data-held={held !== null || undefined}>
        <div className={s.hero} inert={!flat && phase !== "hero" && phase !== "busy"}>
          <h1 className={s.mark} data-big-mark="">
            <span className="sr">Yogie</span>
            <svg viewBox={MARK_VIEWBOX} fill="currentColor" fillRule="evenodd" aria-hidden="true">
              {MARK_GROUPS.map((g, i) => (
                <g key={g.id} style={{ "--i": i } as CSSProperties} className={s.group}>
                  <path d={g.d} style={{ "--i": i } as CSSProperties} />
                </g>
              ))}
            </svg>
          </h1>
        </div>
        <div ref={host} className={s.canvas} />
        <div className={s.hero} inert={!flat && phase !== "hero" && phase !== "busy"}>
          <div className={s.heroCd}>
            <CdObject ref={heroCd} release={heroRelease} track={heroShown} covered={ready} held={heroLoaded} interactive={held === null} onScrub={setTime} />
          </div>
          <div className={s.copy}>
            <p className={s.role}>Rapper. Mumbai.</p>
            <p className={`${s.subtitle} subtitle`} lang="hi-Latn">
              {held === null && time ? <span className="num">{time}</span> : heroRelease.title}
            </p>
            <p className={s.by}>yogie, {heroRelease.type}, 19 Nov 2026</p>
            <div className={s.actions}>
              <button
                type="button"
                className="button"
                onClick={() => player.toggle({ track: heroTrack, release: { slug: heroRelease.slug, title: heroRelease.title } })}
              >
                {heroPlaying ? <PauseIcon /> : <PlayIcon />}
                {heroPlaying ? "Pause" : "Play"} {heroTrack.title}
              </button>
              <Link href={`/music/${heroRelease.slug}`} className="link ui">
                Open the EP
              </Link>
            </div>
          </div>
          <div className={s.cue} aria-hidden="true">
            {releases.map((r, i) => (
              <span key={r.slug} style={{ background: spineTone(i).paper }} />
            ))}
          </div>
        </div>

        <div className={s.shelf} inert={held !== null}>
          <div className={s.shelfTop}>
            <h2 className={s.shelfTitle} data-long={heading.length > 22 || undefined} aria-label="The shelf">
              {heading}
            </h2>
            <div className={s.shelfInfo}>
              <p className="small">
                {releases.length} releases<span className={s.order}>, newest first</span>. <span className={s.mouseOnly}>Pull one out.</span>
                <span className={s.touchOnly}>Tap one.</span>
              </p>
              <Link href="/music" className="link ui">
                All songs as a list
              </Link>
            </div>
          </div>
          <ol className={s.spines} onPointerLeave={() => hover(null)}>
            {releases.map((r, i) => {
              const tone = spineTone(i);
              return (
                <li key={r.slug}>
                  <a
                    ref={(el) => {
                      spines.current[i] = el;
                    }}
                    href={`/music/${r.slug}`}
                    className={s.spine}
                    style={{ "--paper-tone": tone.paper, "--ink-tone": tone.ink } as CSSProperties}
                    tabIndex={i === entry ? 0 : -1}
                    onClick={(e) => spineClick(e, i)}
                    onPointerEnter={(e) => e.pointerType === "mouse" && inShelf && hover(i)}
                    onFocus={() => spineFocus(i)}
                    onBlur={() => hover(null)}
                    onKeyDown={(e) => spineKey(e, i)}
                  >
                    <img src={coverSrc(r.slug, 96)} alt="" loading="lazy" width={96} height={96} />
                    <span className={s.spineTitle} lang="hi-Latn" data-long={r.title.length > 24 || undefined}>
                      {r.title}
                    </span>
                    <span className={s.spineArtist}>{r.artist}</span>
                    {!r.reissue && <span className={s.spineYear}>{r.date.slice(0, 4)}</span>}
                  </a>
                </li>
              );
            })}
          </ol>
        </div>

        <div
          className={s.held}
          data-open={isHeld || undefined}
          data-busy={(held !== null && !isHeld) || undefined}
          inert={held === null}
          onClick={(e) => {
            if (!isHeld) getStage()?.skip();
            else if (e.target === e.currentTarget) putBack();
          }}
        >
          <div className={s.heldCd}>
            <CdObject ref={heldCd} release={release} track={heldTrack} covered={ready} held={held !== null} interactive={isHeld} onScrub={setTime} />
          </div>
          <div className={s.panel} role="group" aria-label={release.title} data-lenis-prevent="">
            <h3 className="subtitle" lang="hi-Latn" data-long={release.title.length > 24 || undefined}>
              {held !== null && time ? <span className="num">{time}</span> : <Title>{release.title}</Title>}
            </h3>
            <p className={s.panelBy}>
              {release.artist}
              {release.withYogie && <span className="muted"> with Yogie</span>}
            </p>
            <p className="small muted">
              {release.type}. {release.dateLabel}.
            </p>
            <div className={s.panelTracks}>
              <TrackList tracks={release.tracks} release={{ slug: release.slug, title: release.title }} onPlay={(t) => setChosen(t.id)} />
            </div>
            <div className={s.panelActions}>
              <Link href={`/music/${release.slug}`} className="button">
                Open release
              </Link>
              <button type="button" className="button ghost" onClick={() => putBack()}>
                Put it back
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
