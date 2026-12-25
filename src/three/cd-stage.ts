import gsap from "gsap";
import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, PerspectiveCamera, Scene, TextureLoader, WebGLRenderer, type Texture } from "three";
import type { Release, Track } from "@/content/types";
import { coverSrc } from "@/lib/format";
import { CASE, CdModel, HELD_Z, lerp, segment, smooth, type CdPose } from "./cd-model";
import { drawDiscPrint, drawSpineAtlas, loadPrintFont, spinePrint, type SpineAtlas } from "./prints";
import { ShelfModel, type Slot } from "./shelf-model";

const FOV = 28;
const TILT = (4 * Math.PI) / 180;
const SLOW_FRAME_MS = 150;
const SAMPLE = 60;
const CREEP_MS = 60;
const FORWARD_MM = 5; // how far the playing case stands out of the row; more would touch the heading
const QUARTER = Math.PI / 2;
const LANDED = 0.62; // share of the scroll from hero to shelf after which the case is in its slot
const FACING = { rx: 0.08, ry: 0.42, rz: 0 };

/** HTML elements that say where a CD belongs. Layout stays in CSS; the stage only follows it. */
export type CdAnchor = { case: HTMLElement; disc: HTMLElement };

export type HomeView = {
  kind: "home";
  hero: HTMLElement;
  heroCd: CdAnchor;
  heroTrack: Track;
  shelf: HTMLElement;
  slots: HTMLElement[];
  held: CdAnchor;
  releases: Release[];
  /** The hero case is on screen in 3D, so the HTML drawing can go. */
  onCd: () => void;
  onShelf: () => void;
  /** The case that was asked for has arrived in front of the shelf. */
  onHeld: () => void;
  /** The listener scrolled back up to the hero, which needs its CD. */
  onAway: () => void;
};
export type ReleaseView = {
  kind: "release";
  cd: CdAnchor;
  release: Release;
  track: Track;
  /** Place on the shelf; -1 for releases that are not on it. */
  index: number;
  /** Which way the shelf moves when this page follows another release page. */
  from: -1 | 1;
  /** Set where the CD stays put while the page scrolls. */
  sticky: HTMLElement;
  onCd: () => void;
};
export type StageView = HomeView | ReleaseView;

export type EndingView = {
  mark: HTMLElement;
  release: { slug: string; title: string };
  track: Track;
  inColour: boolean;
  /** 0 to 1 over the last screen of the page; at 1 the case has become a letter. */
  onProgress: (p: number) => void;
};

type Options = {
  host: HTMLElement;
  getRatio: (slug: string) => number;
  isMoving: (stage: CdStage) => boolean;
  /** The release in the player, and whether its song is running. */
  getPlaying: () => { slug: string; running: boolean } | null;
  onFail: () => void;
};

type Parts = Pick<CdPose, "lid" | "out" | "away" | "ticks">;
const OPEN: Parts = { lid: 0, out: 1, away: 0, ticks: 1 };
const SHUT: Parts = { lid: 0, out: 0, away: 1, ticks: 0 };

/**
 * One canvas for the whole site. It lives in the root layout, so a CD can travel from one page to the
 * next. At z = 0 a world unit is a CSS pixel and the origin is the centre of the window.
 * Frames are drawn only while something is visible and changing.
 */
export class CdStage {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 10000);
  private readonly loader = new TextureLoader();
  private readonly cd = new CdModel();
  private readonly cdLoad = { release: "", track: "", cover: 0 };
  private readonly maxAnisotropy: number;
  /** On touch screens the page moves before we can draw, so the canvas reaches past the window. */
  private readonly reach = window.matchMedia("(pointer: coarse)").matches ? 0.2 : 0;

  private width = 1;
  private height = 1;
  private over = 0;

  private view: StageView | null = null;
  private ending: EndingView | null = null;
  private endCd: CdModel | null = null;
  private endLoad = { release: "", track: "", cover: 0 };

  private shelf: ShelfModel | null = null;
  private atlas: SpineAtlas | null = null;
  private atlasFor = 0;
  private readonly loose: SpineAtlas[] = [];
  private slots: Slot[] = [];
  private lift: number[] = [];
  private hover = -1;
  private pinned = false;

  /** What the main CD shows, where it was last drawn, and whether it is on the stage at all. */
  private release: Release | null = null;
  private present = false;
  private pose: CdPose = { x: 0, y: 0, z: 0, scale: 1, fat: 1, rx: 0, ry: 0, rz: 0, discX: 0, discY: 0, near: 1, ...SHUT };
  private readonly parts: Parts = { ...SHUT };
  private from: () => CdPose = () => this.pose;
  /** `shift` slides a CD off to a side of the window: across on small screens, up and down beside a text. */
  private readonly move = { t: 1, pop: 0, shift: 0, open: 0 };
  /** The CD follows the scroll between hero and shelf. False while it is held or still arriving. */
  private following = false;
  private pulled = -1;
  private held = false;
  private timeline: gsap.core.Timeline | null = null;
  private coverReady: Promise<void> = Promise.resolve();
  private heroInColour = false;
  private arrival = 0;

  private readonly tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  private disposed = false;
  private wakeUntil = 0;
  private losses = 0;
  private quality: number;
  private lastFrame = 0;
  private lastDraw = 0;
  private readonly times: number[] = [];
  private readonly cleanups: (() => void)[] = [];
  private readonly sizes = new ResizeObserver(() => this.relayout());
  private watched: Element | null = null;
  readonly stats = { frames: 0 };

  constructor(private readonly o: Options) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.quality = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(this.quality);
    this.renderer.setClearColor(0, 0);
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    this.maxAnisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const canvas = this.renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.visibility = "hidden";
    o.host.append(canvas);
    this.cd.root.visible = false;
    this.scene.add(this.cd.root);
    this.resize();

    const listen = (target: EventTarget, type: string, fn: (e: never) => void) => {
      target.addEventListener(type, fn as EventListener, { passive: type !== "webglcontextlost" });
      this.cleanups.push(() => target.removeEventListener(type, fn as EventListener));
    };
    listen(canvas, "webglcontextlost", this.onLost);
    listen(canvas, "webglcontextrestored", () => this.wake());
    listen(window, "pointermove", this.onPointer);
    listen(window, "scroll", () => this.wake(120));
    listen(window, "resize", () => this.relayout());
    listen(document, "visibilitychange", () => {
      this.lastFrame = 0;
      this.wake();
    });
    // The page grows and shrinks without a window resize: fonts, search results, the player bar. The shelf
    // does so within an unchanged page, so `show` watches it as well.
    this.sizes.observe(document.body);
    this.cleanups.push(() => this.sizes.disconnect());
    gsap.ticker.add(this.tick);
  }

  // ---- layout -------------------------------------------------------------------------------

  private resize() {
    this.width = Math.max(1, this.o.host.clientWidth);
    this.height = Math.max(1, window.innerHeight);
    this.over = Math.round(this.height * this.reach);
    const { width, height, over, camera } = this;
    this.renderer.setSize(width, height + 2 * over);
    const distance = height / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.aspect = width / height;
    camera.position.z = distance;
    camera.near = distance * 0.2;
    camera.far = distance * 3;
    camera.setViewOffset(width, height, 0, -over, width, height + 2 * over);
    camera.updateProjectionMatrix();
  }

  /** Reads the page again after a resize or when something above or below changed its size. */
  relayout() {
    if (this.disposed) return;
    if (this.width !== this.o.host.clientWidth || this.height !== window.innerHeight) this.resize();
    this.measureSlots();
    this.wake();
  }

  private measureSlots() {
    if (this.view?.kind !== "home" || !this.view.shelf.isConnected) return;
    const { scrollY } = window;
    this.slots = this.view.slots.map((el) => {
      const b = el.getBoundingClientRect();
      const lying = b.width > b.height;
      const scale = Math.max(b.width, b.height) / CASE.height;
      return { x: b.left + b.width / 2, y: b.top + scrollY + b.height / 2, lying, scale, fat: Math.min(b.width, b.height) / (CASE.depth * scale) };
    });
    void this.printShelf();
  }

  /** From window pixels to the world. */
  private world(x: number, y: number) {
    return { x: x - this.width / 2, y: this.height / 2 - y };
  }

  private anchorPose = (a: CdAnchor): CdPose => {
    const box = a.case.getBoundingClientRect();
    const disc = a.disc.getBoundingClientRect();
    const at = this.world(box.left + box.width / 2, box.top + box.height / 2);
    const centre = this.world(disc.left + disc.width / 2, disc.top + disc.height / 2);
    const scale = box.width / CASE.width;
    return {
      ...at, z: 0, scale, fat: 1, ...FACING, ...OPEN,
      discX: (centre.x - at.x) / scale, discY: (centre.y - at.y) / scale, near: 1 - (HELD_Z * scale) / this.camera.position.z,
    };
  };

  private slotPose(i: number): CdPose {
    const slot = this.slots[i];
    const { discX, discY, near } = this.pose;
    return {
      ...this.world(slot.x, slot.y - window.scrollY), z: (-CASE.width / 2) * slot.scale, scale: slot.scale, fat: slot.fat,
      rx: 0, ry: QUARTER, rz: slot.lying ? QUARTER : 0, discX, discY, near, ...SHUT,
    };
  }

  /** The view, unless its page has just left the document and the next one has not reported yet. */
  private get live() {
    const v = this.view;
    if (!v) return null;
    return (v.kind === "home" ? v.shelf : v.sticky).isConnected ? v : null;
  }

  /** Where the main CD rests now. */
  private home(): CdPose {
    const v = this.live;
    if (!v) return this.pose;
    if (v.kind === "release") return this.anchorPose(v.cd);
    if (this.pulled >= 0) return this.held ? this.anchorPose(v.held) : this.slotPose(this.pulled);
    return this.anchorPose(v.heroCd);
  }

  /** 0 with the hero filling the window, 1 when the shelf has replaced it. */
  private progress() {
    const v = this.live;
    if (v?.kind !== "home") return 0;
    const b = v.hero.getBoundingClientRect();
    return Math.min(1, Math.max(0, -b.top / b.height));
  }

  private get upright() {
    return this.width >= 1024;
  }

  // ---- content ------------------------------------------------------------------------------

  private toTexture(url: string) {
    return this.loader.loadAsync(url).then(
      (t) => {
        t.colorSpace = NoColorSpace;
        t.minFilter = LinearMipmapLinearFilter;
        t.magFilter = LinearFilter;
        t.anisotropy = this.maxAnisotropy;
        return t;
      },
      () => null,
    );
  }

  /** Resolves when the small cover is on; the sharp one follows by itself. */
  private async loadCover(cd: CdModel, load: { cover: number }, slug: string) {
    const token = ++load.cover;
    const accept = (t: Texture | null) => {
      if (token !== load.cover || this.disposed) return t?.dispose();
      if (t) cd.setCover(t);
      this.wake();
    };
    accept(await this.toTexture(coverSrc(slug, 96)));
    if (token === load.cover) void this.toTexture(coverSrc(slug, this.width < 700 ? 640 : 1024)).then(accept);
  }

  private async printShelf() {
    const { view, slots } = this;
    if (view?.kind !== "home" || !slots.length) return;
    const thickness = Math.round(slots[0].fat * CASE.depth);
    if (this.atlasFor === thickness) return;
    this.atlasFor = thickness;
    await loadPrintFont();
    const atlas = await drawSpineAtlas(view.releases.map(spinePrint), thickness, this.maxAnisotropy);
    if (this.disposed || this.atlasFor !== thickness) return atlas.map.dispose();
    const old = this.atlas;
    this.atlas = atlas;
    if (this.shelf) this.shelf.setAtlas(atlas);
    else {
      this.shelf = new ShelfModel(atlas, view.releases.length);
      this.scene.add(this.shelf.mesh);
    }
    if (this.release) this.setSpine(this.release);
    old?.map.dispose();
    if (this.view?.kind === "home") this.view.onShelf();
    this.wake();
  }

  private indexOf(slug: string) {
    return this.view?.kind === "home" ? this.view.releases.findIndex((r) => r.slug === slug) : -1;
  }

  /** The spine comes from the shelf's own sheet when there is one, otherwise it is printed alone. */
  private setSpine(release: Release) {
    const i = this.indexOf(release.slug);
    if (this.atlas && i >= 0) return this.cd.setSpine(this.atlas, i);
    if (this.view?.kind === "home") return;
    const tone = this.view ? Math.max(0, this.view.index) : 0;
    void drawSpineAtlas([spinePrint(release, tone)], CASE.depth, this.maxAnisotropy).then((a) => {
      if (this.disposed || this.release !== release) return a.map.dispose();
      this.loose.splice(0).forEach((x) => x.map.dispose());
      this.loose.push(a);
      this.cd.setSpine(a, 0);
      this.wake();
    });
  }

  private setRelease(release: Release, track: Track) {
    if (release.slug !== this.release?.slug) {
      this.release = release;
      this.cdLoad.track = "";
      this.cd.setCover(null);
      this.cd.colour.value = 0;
      this.setSpine(release);
      this.coverReady = this.loadCover(this.cd, this.cdLoad, release.slug);
    }
    this.setTrack(track);
  }

  /** Whether a CD is on stage that the next page can take over. */
  get hasCd() {
    return this.present;
  }

  /** The releases whose discs may be turning. */
  get slugs() {
    return [this.release?.slug, this.ending?.release.slug];
  }

  /** Changes what is printed on the disc. Songs of another release are not ours to print. */
  setTrack(track: Track) {
    const at = this.release?.tracks.findIndex((t) => t.id === track.id) ?? -1;
    if (!this.release || at < 0 || track.id === this.cdLoad.track || this.disposed) return;
    this.cdLoad.track = track.id;
    this.print(this.cd, this.cdLoad, track, at + 1, this.release.tracks.length);
  }

  private print(cd: CdModel, load: { track: string }, track: Track, position: number, total: number) {
    cd.setNextPrint(drawDiscPrint(track, position, total, this.maxAnisotropy));
    gsap.killTweensOf(cd.printMix);
    gsap.to(cd.printMix, {
      value: 1, duration: 0.25, ease: "none",
      onUpdate: () => this.wake(),
      onComplete: () => {
        if (load.track === track.id) cd.settlePrint();
      },
    });
  }

  /** The cover turns from grey to colour over 900 ms, and drains the same way. */
  setColour(on: boolean, duration = 0.9) {
    gsap.to(this.cd.colour, { value: on ? 1 : 0, duration, ease: "power2.inOut", overwrite: true, onUpdate: () => this.wake() });
  }

  // ---- arriving on a page and leaving it ----------------------------------------------------

  async show(view: StageView) {
    const arrival = ++this.arrival;
    const guest = this.present && this.cd.root.visible ? this.release : null;
    const unseen = this.present && !guest;
    this.present = guest !== null;
    if (guest) {
      // The CD stays where the last page had it until the new page knows where it goes.
      this.timeline?.kill();
      this.timeline = null;
      this.freeze();
    }
    this.view = view;
    this.following = false;
    this.held = false;
    this.pulled = -1;
    this.hover = -1;
    // With a CD on its way back, the shelf keeps the gap it left.
    this.move.open = guest && view.kind === "home" ? 1 : 0;
    if (view.kind === "home") {
      this.lift = view.releases.map(() => 0);
      if (this.watched) this.sizes.unobserve(this.watched);
      this.watched = view.slots[0] ?? null;
      if (this.watched) this.sizes.observe(this.watched);
      if (this.shelf) view.onShelf();
      this.measureSlots();
    }
    if (guest) view.onCd();
    await loadPrintFont();
    if (arrival !== this.arrival || this.disposed) return;
    if (view.kind === "release") return this.arriveAtRelease(view, guest, unseen);

    if (guest) {
      // Two frames, so that the browser has put the scroll position back.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (arrival !== this.arrival || this.disposed) return;
      this.measureSlots();
    }
    await this.arriveAtHome(view, guest);
  }

  leave(view: StageView) {
    if (this.view !== view) return;
    this.view = null;
    const { arrival } = this;
    // The next page takes over within the same update. If it has no place for a CD, there is none.
    setTimeout(() => {
      if (arrival !== this.arrival || this.view) return;
      this.timeline?.kill();
      this.timeline = null;
      this.present = false;
      this.wake();
    }, 60);
  }

  /** Turns the current place in the window into a fixed starting point. */
  private freeze() {
    const at = { ...this.pose };
    this.from = () => at;
    this.move.t = 0;
    this.move.pop = 0;
    this.move.shift = 0;
    return at;
  }

  private play(build: (tl: gsap.core.Timeline) => void, done: () => void) {
    this.timeline?.kill();
    const tl = gsap.timeline({
      onUpdate: () => this.wake(),
      onComplete: () => {
        this.timeline = null;
        done();
        this.wake();
      },
    });
    this.timeline = tl;
    build(tl);
    this.wake();
    return tl;
  }

  /** Lid opens, disc rises and arcs out, lid shuts. */
  private addOpening(tl: gsap.core.Timeline, at: number, speed = 1) {
    const d = (n: number) => n * speed;
    tl.to(this.parts, { lid: 1, duration: d(0.55), ease: "power2.inOut" }, at)
      .to(this.parts, { out: 1, duration: d(0.95), ease: "power1.inOut" }, at + d(0.32))
      .to(this.parts, { lid: 0, duration: d(0.5), ease: "power2.inOut" }, at + d(1.0))
      .to(this.parts, { ticks: 1, duration: d(0.3), ease: "none" }, at + d(1.3));
  }

  private playIntro(done: () => void) {
    this.present = true;
    this.from = () => ({ ...this.home(), rx: 0, ry: 0 });
    Object.assign(this.move, { t: 0, pop: 0, shift: 0 });
    Object.assign(this.parts, SHUT, { away: 0 });
    this.play((tl) => {
      tl.to(this.move, { t: 1, duration: 0.7, ease: "power2.inOut" }, 0);
      this.addOpening(tl, 0.15, 0.95);
    }, done);
  }

  private async arriveAtRelease(view: ReleaseView, guest: Release | null, unseen: boolean) {
    if (guest?.slug === view.release.slug) {
      this.setTrack(view.track);
      this.setColour(true);
      const from = this.freeze();
      this.from = () => from;
      this.play((tl) => {
        tl.to(this.move, { t: 1, duration: 0.8, ease: "power3.inOut" }, 0).to(this.parts, { ...OPEN, duration: 0.5, ease: "power2.inOut" }, 0);
      }, () => undefined);
    } else if (guest) this.swap(view.release, view.track, view.from);
    else {
      this.setRelease(view.release, view.track);
      const { arrival } = this;
      await this.coverReady;
      if (arrival !== this.arrival) return;
      if (unseen) {
        // The last CD was scrolled out of sight, so nothing has to leave first.
        Object.assign(this.parts, OPEN);
        Object.assign(this.move, { t: 1, pop: 0, shift: view.from * (this.upright ? this.height : this.width) });
        this.present = true;
        this.cd.colour.value = 1;
        this.play((tl) => tl.to(this.move, { shift: 0, duration: 0.7, ease: "expo.out" }, 0), () => undefined);
      } else {
        this.playIntro(() => undefined);
        this.setColour(true);
      }
      view.onCd();
    }
  }

  private async arriveAtHome(view: HomeView, guest: Release | null) {
    const rest = () => {
      this.following = true;
      this.wake();
    };
    const i = guest ? this.indexOf(guest.slug) : -1;
    const p = this.progress();
    if (guest && i >= 0 && p > 0.4 && this.slots[i]) {
      this.setSpine(guest);
      this.returnTo(i, this.shelf ? 1 : 0, false);
      return;
    }
    this.move.open = 0;
    if (guest && i === 0 && p < LANDED) {
      this.freeze();
      this.play((tl) => tl.to(this.move, { t: 1, duration: 0.8, ease: "power3.inOut" }), rest);
      return;
    }
    this.present = false;
    this.takeHero(view);
    const { arrival } = this;
    await this.coverReady;
    if (arrival !== this.arrival) return;
    view.onCd();
    if (p > 0.1) {
      this.present = true;
      rest();
    } else this.playIntro(rest);
  }

  private takeHero(view: HomeView) {
    this.setRelease(view.releases[0], view.heroTrack);
    this.setSpine(view.releases[0]);
    this.setColour(this.heroInColour, 0.4);
  }

  /** Which song the hero disc shows, and whether its release is in the player. */
  setHero(track: Track, inColour: boolean) {
    this.heroInColour = inColour;
    if (this.view?.kind !== "home") return;
    this.view.heroTrack = track;
    if (this.pulled >= 0 || this.release !== this.view.releases[0]) return;
    this.setTrack(track);
    this.setColour(inColour);
  }

  /** One CD leaves on one side, the next comes in on the other, both of them open. */
  swap(release: Release, track: Track, direction: -1 | 1, index = -1) {
    this.timeline?.progress(1);
    Object.assign(this.parts, OPEN);
    const { move } = this;
    this.freeze();
    this.play((tl) => {
      const away = this.upright ? this.height : this.width;
      tl.to(move, { shift: -direction * away, duration: 0.3, ease: "power2.in" }, 0)
        .call(() => {
          if (index >= 0) this.pulled = index;
          this.setRelease(release, track);
          this.cd.colour.value = 1;
          move.t = 1;
          move.shift = direction * away;
        }, undefined, 0.3)
        .to(move, { shift: 0, duration: 0.7, ease: "expo.out" }, 0.34);
    }, () => undefined);
  }

  // ---- the shelf ----------------------------------------------------------------------------

  /** Takes a case off the shelf and opens it. False when the shelf is not standing yet. */
  pull(index: number, track: Track): boolean {
    const { view, move, parts } = this;
    if (view?.kind !== "home" || !this.shelf || !this.slots[index]) return false;
    this.timeline?.progress(1);
    const release = view.releases[index];
    // The hero CD may be on its way into this very slot; then it is taken out of the air.
    const flying = this.present && this.release?.slug === release.slug && this.progress() < LANDED;
    const from = { ...this.pose };
    this.setRelease(release, track);
    this.setSpine(release);
    this.present = true;
    this.following = false;
    this.pulled = index;
    this.held = true;
    this.hover = -1;
    this.setColour(true);
    const open = move.open;
    Object.assign(move, { t: 0, pop: flying ? 0 : this.lift[index] ?? 0, shift: 0, open });
    this.from = flying ? () => from : () => this.slotPose(index);
    if (!flying) Object.assign(parts, SHUT);
    this.play((tl) => {
      if (!flying) tl.to(move, { pop: 60, duration: 0.45, ease: "expo.out" }, 0);
      tl.to(move, { open: 1, duration: 1, ease: "none" }, 0.05)
        .to(move, { t: 1, duration: 0.75, ease: "power2.inOut" }, flying ? 0 : 0.3)
        .to(move, { pop: 0, duration: 0.5, ease: "power2.inOut" }, 0.5)
        .call(view.onHeld, undefined, 0.95);
      if (flying) tl.to(parts, { ...OPEN, duration: 0.6, ease: "power2.inOut" }, 0.2);
      else {
        tl.set(parts, { away: 0 }, 0.9);
        this.addOpening(tl, 0.92, 0.92);
      }
    }, () => undefined);
    return true;
  }

  /** Jumps to the end of whatever is running. */
  skip() {
    this.timeline?.progress(1);
  }

  putBack(keepColour: boolean) {
    if (this.view?.kind !== "home" || this.pulled < 0) return;
    // Halfway through opening, everything turns back from where it is.
    this.returnTo(this.pulled, this.move.open, keepColour);
  }

  private returnTo(index: number, open: number, keepColour: boolean) {
    const { move, parts } = this;
    this.freeze();
    this.pulled = index;
    this.held = false;
    this.following = false;
    this.present = true;
    move.open = open;
    if (!keepColour) this.setColour(false, 0.5);
    this.play((tl) => {
      tl.to(parts, { ticks: 0, lid: 0, duration: 0.15, ease: "none" }, 0)
        .to(parts, { away: 1, duration: 0.5, ease: "power1.inOut" }, 0)
        .to(move, { t: 1, duration: 0.65, ease: "power2.inOut" }, 0.28)
        .to(move, { open: 0, duration: 0.8, ease: "none" }, 0.15);
    }, () => {
      const view = this.view;
      this.pulled = -1;
      this.move.open = 0;
      if (view?.kind !== "home") return;
      this.takeHero(view);
      this.following = true;
    });
  }

  setHover(index: number) {
    this.hover = this.pulled < 0 ? index : -1;
    this.wake();
  }

  // ---- the end of the page ------------------------------------------------------------------

  setEnding(ending: EndingView | null) {
    this.ending = ending;
    if (!ending) {
      if (this.endCd) this.endCd.root.visible = false;
      return this.wake();
    }
    if (!this.endCd) {
      this.endCd = new CdModel();
      this.endCd.root.visible = false;
      this.scene.add(this.endCd.root);
    }
    this.wake();
  }

  /** Textures for the last CD are only fetched once the end of the page is near. */
  private dressEnding(cd: CdModel, { release, track, inColour }: EndingView) {
    const load = this.endLoad;
    if (load.release !== release.slug) {
      load.release = release.slug;
      cd.setCover(null);
      cd.colour.value = inColour ? 1 : 0;
      void this.loadCover(cd, load, release.slug);
      void drawSpineAtlas([{ slug: release.slug, title: release.title, tone: 1 }], CASE.depth * 1.57, this.maxAnisotropy).then((a) => {
        if (this.disposed) return a.map.dispose();
        cd.setSpine(a, 0);
        this.wake();
      });
    }
    if (load.track !== track.id) {
      load.track = track.id;
      this.print(cd, load, track, 0, 0);
    }
    const colour = inColour ? 1 : 0;
    if (Math.abs(cd.colour.value - colour) > 0.01 && !gsap.isTweening(cd.colour)) gsap.to(cd.colour, { value: colour, duration: 0.9, onUpdate: () => this.wake() });
  }

  // ---- frame --------------------------------------------------------------------------------

  private onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    this.tilt.ty = (e.clientX / window.innerWidth - 0.5) * 2 * TILT;
    this.tilt.tx = (e.clientY / window.innerHeight - 0.5) * 2 * TILT;
    this.wake();
  };

  private onLost = (e: Event) => {
    e.preventDefault();
    if (++this.losses >= 3) this.o.onFail();
  };

  /** Keeps the loop drawing for a moment, long enough for every eased value to settle. */
  wake(ms = 250) {
    this.wakeUntil = Math.max(this.wakeUntil, performance.now() + ms);
  }

  private tick = () => {
    if (document.hidden || this.disposed) return;
    const now = performance.now();
    const turning = (this.cd.root.visible || this.endCd?.root.visible) && this.o.isMoving(this);
    // The line on the playing spine creeps; it does not need every frame.
    const creeping = this.shelf?.mesh.visible && now - this.lastDraw > CREEP_MS && this.o.getPlaying()?.running;
    if (now > this.wakeUntil && !turning && !creeping) {
      this.lastFrame = 0;
      return;
    }
    this.lastDraw = now;
    const drew = this.draw();
    if (drew && this.lastFrame) this.judgeSpeed(now - this.lastFrame);
    this.lastFrame = drew ? now : 0;
  };

  private judgeSpeed(ms: number) {
    if (ms > 1000) return;
    this.times.push(ms);
    if (this.times.length < SAMPLE) return;
    const mean = this.times.reduce((a, b) => a + b, 0) / SAMPLE;
    this.times.length = 0;
    const lower = [1, 0.75].find((q) => q < this.quality);
    if (mean > 34 && lower) {
      this.quality = lower;
      this.renderer.setPixelRatio(lower);
      this.resize();
    } else if (mean > SLOW_FRAME_MS && !lower) this.o.onFail();
  }

  private composeCd(p: number): boolean {
    const { pose, move, parts } = this;
    if (!this.present) return false;
    if (!this.live) return true;
    if (this.following) {
      if (p >= LANDED) return false;
      const a = this.home();
      const b = this.slotPose(0);
      const t = smooth(segment(p, this.upright ? 0.1 : 0.02, LANDED));
      Object.assign(pose, mix(a, b, t), { lid: 0, out: 1, away: segment(p, 0.02, 0.24), ticks: 1 - segment(p, 0.01, 0.06) });
      pose.z += Math.sin(Math.min(1, t) * Math.PI) * 30 * a.scale;
    } else {
      const to = this.home();
      Object.assign(pose, move.t >= 1 ? to : mix(this.from(), to, move.t), parts);
      pose.z += move.pop * pose.scale;
      if (this.upright) pose.y -= move.shift;
      else pose.x += move.shift;
    }
    const size = 240 * pose.scale;
    return Math.abs(pose.y) < this.height / 2 + this.over + size && Math.abs(pose.x) < this.width / 2 + size;
  }

  /** Returns whether any spine is on screen; `settle.on` is set while one is still easing. */
  private composeShelf(p: number, settle: { on: boolean }): boolean {
    const { shelf, live: view, slots, move, tilt } = this;
    if (!shelf || view?.kind !== "home" || !slots.length) return false;
    const area = view.shelf.getBoundingClientRect();
    if (area.top > this.height + this.over || area.bottom < -this.over || move.open >= 1) return false;
    const last = slots.length - 1;
    const now = this.o.getPlaying();
    const playing = now ? view.releases.findIndex((r) => r.slug === now.slug) : -1;
    slots.forEach((slot, i) => {
      const want = i === this.hover ? 16 : i === playing ? FORWARD_MM : 0;
      const d = want - this.lift[i];
      this.lift[i] += d * 0.22;
      if (Math.abs(d) > 0.05) settle.on = true;
      const at = this.world(slot.x, slot.y - window.scrollY);
      const side = i - this.hover;
      const part = this.hover >= 0 && Math.abs(side) === 1 ? side * 1.2 * slot.scale * (this.lift[this.hover] / 16) : 0;
      // The row parts around the case that was taken, nearest first.
      const gap = i - this.pulled;
      const e = segment(move.open, Math.min(Math.abs(gap), 12) * 0.03, 0.62 + Math.min(Math.abs(gap), 12) * 0.03);
      const apart = this.pulled >= 0 ? Math.sign(gap) * e * e * (3 - 2 * e) * (slot.lying ? this.height * 1.6 : this.width) : 0;
      const forward = i === playing ? Math.min(1, this.lift[i] / FORWARD_MM) * (slot.lying ? 8 : 4 * slot.scale) : 0;
      // Cases come up leaning on each other and straighten from the left as the shelf arrives.
      const stand = smooth(segment(p, 0.3 + (i / last) * 0.3, 0.6 + (i / last) * 0.36));
      shelf.place(i, slot, {
        x: at.x + (slot.lying ? forward : part + apart),
        y: at.y + (slot.lying ? -part - apart : forward),
        z: this.lift[i] * slot.scale + i * 0.02,
        lean: slot.lying ? 0 : -0.2 * (1 - stand),
        visible: i !== this.pulled && !(i === 0 && this.following && p < LANDED) && !(i === 0 && this.pulled < 0 && !this.following && p < LANDED),
      });
    });
    shelf.light((tilt.y / TILT) * this.width * 0.5, (-tilt.x / TILT) * this.height * 0.5, Math.max(this.width, this.height) * 0.34);
    shelf.active = this.hover;
    shelf.setPlaying(playing, now ? this.o.getRatio(now.slug) : 0);
    return true;
  }

  /** The disc goes home, the lid shuts, and the case turns edge-on to stand in for a letter of the name. */
  private composeEnding(): boolean {
    const { ending, endCd: cd } = this;
    if (!ending || !cd) return false;
    const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    const q = 1 - Math.min(1, Math.max(0, (left - 2) / (this.height * 0.85)));
    const b = ending.mark.getBoundingClientRect();
    if (b.top > this.height * 1.6) return false;
    this.dressEnding(cd, ending);
    ending.onProgress(q);
    if (b.top > this.height + this.over || q >= 1) return false;

    const full = b.height / CASE.height;
    const turn = smooth(segment(q, 0.56, 0.92));
    const settle = smooth(segment(q, 0.5, 0.95));
    const scale = full * lerp(0.56, 1, settle);
    const start = this.world(b.left + b.width * 0.35, b.top + b.height * 0.5);
    const slot = this.world(b.left + b.width * LETTER_X, b.top + b.height / 2);
    // A little past a quarter turn, by as much as we look at it from the side, so that only the spine shows.
    const ry = lerp(FACING.ry, QUARTER - Math.atan(slot.x / this.camera.position.z), turn);
    const edge = (-CASE.width / 2) * scale * turn;
    const pose: CdPose = {
      x: lerp(start.x, slot.x, settle), y: lerp(start.y, slot.y, settle), z: edge, scale, fat: lerp(1, LETTER_FAT, turn),
      rx: lerp(FACING.rx, Math.atan(slot.y / this.camera.position.z), turn), ry, rz: 0, discX: 95, discY: -6, near: 1 - (HELD_Z * scale) / this.camera.position.z,
      lid: segment(q, 0.06, 0.18) * (1 - segment(q, 0.44, 0.56)), out: 1 - segment(q, 0.14, 0.46), away: 0, ticks: 0,
    };
    cd.blank = segment(q, 0.88, 0.97);
    cd.apply(pose, this.o.getRatio(ending.release.slug), { x: this.tilt.x * (1 - turn), y: this.tilt.y * (1 - turn) });
    return true;
  }

  private draw(): boolean {
    const { tilt, live: view } = this;
    const settle = { on: false };
    for (const k of ["x", "y"] as const) {
      const d = (k === "x" ? tilt.tx : tilt.ty) - tilt[k];
      tilt[k] += d * 0.08;
      if (Math.abs(d) > 0.0004) settle.on = true;
    }
    const p = this.progress();
    if (view?.kind === "home" && this.held && !this.timeline && p < 0.35) view.onAway();

    const cdOn = this.composeCd(p);
    this.cd.root.visible = cdOn;
    if (cdOn) {
      // Lean only while the case faces us; on its way into the shelf it must line up exactly.
      const lean = this.following ? 1 - segment(p, 0.05, 0.25) : this.held || view?.kind === "release" ? 1 : 1 - this.move.t;
      this.cd.apply(this.pose, this.release ? this.o.getRatio(this.release.slug) : 0, { x: tilt.x * lean, y: tilt.y * lean });
    }
    const shelfOn = this.composeShelf(p, settle);
    if (this.shelf) this.shelf.mesh.visible = shelfOn;
    const endOn = this.composeEnding();
    if (this.endCd) this.endCd.root.visible = endOn;

    const canvas = this.renderer.domElement;
    const on = cdOn || shelfOn || endOn;
    canvas.style.visibility = on ? "visible" : "hidden";
    if (!on) return false;

    // Moving with the page, the canvas cannot lag behind it. Only a CD that stays put needs it pinned.
    const sticky = view?.kind === "release" && view.sticky.getBoundingClientRect().top === 0 && getComputedStyle(view.sticky).position === "sticky";
    if (view || !this.view) this.pinned = sticky || document.documentElement.hasAttribute("data-sheet");
    canvas.style.position = this.pinned ? "fixed" : "absolute";
    canvas.style.transform = `translate3d(0, ${(this.pinned ? 0 : window.scrollY) - this.over}px, 0)`;
    if (settle.on) this.wake(80);
    this.renderer.render(this.scene, this.camera);
    this.stats.frames++;
    return true;
  }

  dispose() {
    this.disposed = true;
    this.timeline?.kill();
    const models = [this.cd, this.endCd].filter((m) => m !== null);
    gsap.killTweensOf([this.move, this.parts, ...models.flatMap((m) => [m.colour, m.printMix])]);
    gsap.ticker.remove(this.tick);
    this.cleanups.forEach((fn) => fn());
    models.forEach((m) => m.dispose());
    this.shelf?.dispose();
    this.atlas?.map.dispose();
    this.loose.forEach((a) => a.map.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

// The letter i of the mark is a plain bar: x 114 to 139.5 in a drawing 197 wide and 196 high.
const LETTER_X = 126.75 / 197;
const LETTER_FAT = ((25.5 / 196) * CASE.height) / CASE.depth;

const KEYS = ["x", "y", "z", "scale", "fat", "rx", "ry", "rz", "discX", "discY", "near"] as const;
function mix(a: CdPose, b: CdPose, t: number): CdPose {
  const out = { ...b };
  for (const k of KEYS) out[k] = lerp(a[k], b[k], t);
  return out;
}
