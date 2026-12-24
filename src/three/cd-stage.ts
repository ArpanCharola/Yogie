import gsap from "gsap";
import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, PerspectiveCamera, Scene, TextureLoader, WebGLRenderer, type Texture } from "three";
import type { Release, Track } from "@/content/types";
import { coverSrc } from "@/lib/format";
import { CASE, CdModel, HELD_Z, lerp, segment, smooth, type CdPose } from "./cd-model";
import { drawDiscPrint, drawSpineAtlas, loadPrintFont } from "./prints";
import { ShelfModel, type Slot } from "./shelf-model";

const FOV = 28;
const TILT = (4 * Math.PI) / 180;
const SLOW_FRAME_MS = 150;
const SAMPLE = 60;
const SHELF_DIM = 0.07; // behind an open case it must not compete with the text
const QUARTER = Math.PI / 2;

/** HTML elements that say where a CD belongs. Layout stays in CSS; the stage only follows it. */
export type CdAnchor = { case: HTMLElement; disc: HTMLElement };
/** hero: follows the scroll. busy: a sequence is running. held: a case is out and can be played. */
export type StageState = "hero" | "shelf" | "busy" | "held";

type Options = {
  root: HTMLElement;
  host: HTMLElement;
  releases: Release[];
  hero: CdAnchor;
  heroRelease: Release;
  heroTrack: Track;
  /** Present on the home page only. */
  shelf?: { slots: HTMLElement[]; held: CdAnchor };
  getRatio: () => number;
  isMoving: () => boolean;
  onReady: () => void;
  onState: (state: StageState) => void;
  onFail: () => void;
};

/**
 * One canvas, one CD, one shelf. At z = 0 a world unit is a CSS pixel, so HTML controls and 3D
 * objects share coordinates. Frames are drawn only while something changes.
 */
export class CdStage {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 10000);
  private readonly cd: CdModel;
  private readonly loader = new TextureLoader();
  private shelf: ShelfModel | null = null;
  private atlas: Texture | null = null;

  private width = 0;
  private height = 0;
  private slots: Slot[] = [];
  private heroPose!: CdPose;
  private heldPose!: CdPose;
  private readonly pose: CdPose;
  private readonly shelfView = { back: 0, dim: 1 };

  private state: StageState = "busy";
  private release: Release;
  private trackId = "";
  private printToken = 0;
  private coverToken = 0;
  private wantsColour = false;
  private timeline: gsap.core.Timeline | null = null;
  private pulled = -1;
  private progress = 0;
  private opened = false;

  private hover = -1;
  private readonly lift: number[];
  private readonly tilt = { x: 0, y: 0, tx: 0, ty: 0 };

  private visible = true;
  private disposed = false;
  private wakeUntil = 0;
  private losses = 0;
  private quality: number;
  private lastFrame = 0;
  private readonly frames: number[] = [];
  private readonly anisotropy: number;
  private readonly observers: { disconnect(): void }[] = [];
  readonly stats = { frames: 0 };

  constructor(private readonly o: Options) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.quality = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(this.quality);
    this.renderer.setClearColor(0, 0);
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    this.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const canvas = this.renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    o.host.append(canvas);

    this.release = o.heroRelease;
    this.lift = o.releases.map(() => 0);
    this.cd = new CdModel(null);
    this.cd.setSpine(this.indexOf(this.release));
    this.scene.add(this.cd.root);
    this.measure();
    this.pose = { ...this.heroPose, ry: 0, rx: 0, lid: 0, out: 0, ticks: 0 };

    canvas.addEventListener("webglcontextlost", this.onLost);
    window.addEventListener("pointermove", this.onPointer, { passive: true });
    document.addEventListener("visibilitychange", this.onVisibility);
    const resize = new ResizeObserver(() => this.relayout());
    resize.observe(o.root);
    const seen = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.wake();
    });
    seen.observe(o.root);
    this.observers.push(resize, seen);
    void this.start();
  }

  private async start() {
    await loadPrintFont();
    if (this.disposed) return;
    const [, atlas] = await Promise.all([
      this.loadCover(this.release),
      drawSpineAtlas(this.o.releases, this.anisotropy),
    ]);
    if (this.disposed) return atlas.dispose();
    this.atlas = atlas;
    this.cd.setAtlas(atlas);
    if (this.o.shelf) {
      this.shelf = new ShelfModel(atlas, this.o.releases.length);
      this.scene.add(this.shelf.mesh);
    }
    this.setTrack(this.o.heroTrack);
    gsap.ticker.add(this.tick);
    this.draw();
    this.o.onReady();
    if (this.progress > 0.1) this.finishIntro();
    else this.playIntro();
  }

  // ---- layout -------------------------------------------------------------------------------

  private indexOf(r: Release) {
    return Math.max(0, this.o.releases.findIndex((x) => x.slug === r.slug));
  }

  private centre(el: HTMLElement, origin: DOMRect) {
    const b = el.getBoundingClientRect();
    return {
      x: b.left + b.width / 2 - origin.left - this.width / 2,
      y: this.height / 2 - (b.top + b.height / 2 - origin.top),
      width: b.width,
      height: b.height,
    };
  }

  private anchorPose(a: CdAnchor, origin: DOMRect): CdPose {
    const box = this.centre(a.case, origin);
    const disc = this.centre(a.disc, origin);
    const scale = box.width / CASE.width;
    return {
      x: box.x, y: box.y, z: 0, scale, rx: 0.08, ry: 0.42, rz: 0,
      discX: (disc.x - box.x) / scale, discY: (disc.y - box.y) / scale, lid: 0, out: 1, away: 0, ticks: 1,
      near: 1 - (HELD_Z * scale) / this.camera.position.z,
    };
  }

  private measure() {
    const { root, hero, shelf } = this.o;
    const origin = root.getBoundingClientRect();
    this.width = Math.max(1, Math.round(origin.width));
    this.height = Math.max(1, Math.round(origin.height));
    this.renderer.setSize(this.width, this.height);
    const distance = this.height / 2 / Math.tan((FOV * Math.PI) / 360);
    this.camera.aspect = this.width / this.height;
    this.camera.position.z = distance;
    this.camera.near = distance * 0.2;
    this.camera.far = distance * 3;
    this.camera.updateProjectionMatrix();

    this.heroPose = this.anchorPose(hero, origin);
    this.heldPose = shelf ? this.anchorPose(shelf.held, origin) : this.heroPose;
    this.slots = (shelf?.slots ?? []).map((el) => {
      const b = this.centre(el, origin);
      const lying = b.width > b.height;
      return { x: b.x, y: b.y, lying, scale: Math.max(b.width, b.height) / CASE.height };
    });
  }

  /** Reads the HTML boxes again, after a resize or when the player bar changes the space. */
  relayout() {
    if (this.disposed) return;
    this.timeline?.progress(1);
    this.measure();
    if (this.state === "held") Object.assign(this.pose, this.heldPose);
    else if (!this.o.shelf && this.opened) Object.assign(this.pose, this.heroPose);
    this.wake();
  }

  private slotPose(i: number): CdPose {
    const slot = this.slots[i];
    return {
      ...this.heldPose, x: slot.x, y: slot.y, z: (-CASE.width / 2) * slot.scale, scale: slot.scale,
      rx: 0, ry: QUARTER, rz: slot.lying ? QUARTER : 0, lid: 0, out: 0, away: 1, ticks: 0,
    };
  }

  // ---- content ------------------------------------------------------------------------------

  private toTexture(url: string) {
    return this.loader.loadAsync(url).then(
      (t) => {
        t.colorSpace = NoColorSpace;
        t.minFilter = LinearMipmapLinearFilter;
        t.magFilter = LinearFilter;
        t.anisotropy = this.anisotropy;
        return t;
      },
      () => null,
    );
  }

  private async loadCover(release: Release) {
    const token = ++this.coverToken;
    const accept = (t: Texture | null) => {
      if (token !== this.coverToken || this.disposed) return t?.dispose();
      if (t) this.cd.setCover(t);
      this.wake();
    };
    accept(await this.toTexture(coverSrc(release.slug, 96)));
    if (token !== this.coverToken) return;
    // Do not hold up the sequence for the sharp version.
    const sharp = this.toTexture(coverSrc(release.slug, this.width < 700 ? 640 : 1024)).then(accept);
    if (!this.opened) await sharp;
  }

  private setRelease(release: Release) {
    if (release.slug === this.release.slug) return;
    this.release = release;
    this.trackId = "";
    this.cd.setSpine(this.indexOf(release));
    this.cd.setCover(null);
    this.cd.colour.value = 0;
    void this.loadCover(release);
  }

  /** Changes what is printed on the disc. */
  setTrack(track: Track) {
    if (track.id === this.trackId || this.disposed) return;
    this.trackId = track.id;
    const token = ++this.printToken;
    const position = this.release.tracks.findIndex((t) => t.id === track.id) + 1;
    this.cd.setNextPrint(drawDiscPrint(track, position, this.release.tracks.length, this.anisotropy));
    gsap.killTweensOf(this.cd.printMix);
    gsap.to(this.cd.printMix, {
      value: 1, duration: 0.25, ease: "none",
      onUpdate: () => this.wake(),
      onComplete: () => {
        if (token === this.printToken) this.cd.settlePrint();
      },
    });
  }

  /** The cover turns from grey to colour once, over 900 ms, and drains the same way. */
  setColour(on: boolean) {
    this.wantsColour = on;
    gsap.to(this.cd.colour, { value: on ? 1 : 0, duration: 0.9, ease: "power2.inOut", overwrite: true, onUpdate: () => this.wake() });
  }

  // ---- sequences ----------------------------------------------------------------------------

  private setState(s: StageState) {
    if (s === this.state) return;
    this.state = s;
    this.o.onState(s);
  }

  /** Lid opens, disc rises and arcs out, lid shuts. */
  private addOpening(tl: gsap.core.Timeline, target: CdPose, at: number, speed = 1) {
    const d = (n: number) => n * speed;
    tl.to(this.pose, { lid: 1, duration: d(0.55), ease: "power2.inOut" }, at)
      .to(this.pose, { out: 1, duration: d(0.95), ease: "power1.inOut" }, at + d(0.32))
      .to(this.pose, { lid: 0, duration: d(0.5), ease: "power2.inOut" }, at + d(1.0))
      .to(this.pose, { ticks: target.ticks, duration: d(0.3), ease: "none" }, at + d(1.3));
  }

  private playIntro() {
    const target = this.heroPose;
    const tl = gsap.timeline({ onUpdate: () => this.wake(), onComplete: () => this.finishIntro() });
    tl.to(this.pose, { rx: target.rx, ry: target.ry, duration: 0.7, ease: "power2.inOut" }, 0);
    this.addOpening(tl, target, 0.15, 0.95);
    this.timeline = tl;
  }

  private finishIntro() {
    this.opened = true;
    this.timeline?.kill();
    this.timeline = null;
    Object.assign(this.pose, this.heroPose);
    this.setState(this.progress >= 0.85 ? "shelf" : "hero");
    this.wake();
  }

  /** Takes a case off the shelf and opens it. Resolves state to "held". */
  pull(index: number, track: Track) {
    if (this.state !== "shelf" || !this.shelf) return;
    this.setRelease(this.o.releases[index]);
    this.setTrack(track);
    this.pulled = index;
    this.hover = -1;
    const from = this.slotPose(index);
    const held = this.heldPose;
    Object.assign(this.pose, from, { discX: held.discX, discY: held.discY, z: from.z + this.lift[index] * from.scale });
    this.setState("busy");
    const tl = gsap.timeline({ onUpdate: () => this.wake(), onComplete: () => this.finishPull() });
    tl.to(this.pose, { z: from.z + 60 * from.scale, duration: 0.45, ease: "expo.out" }, 0)
      .to(this.shelfView, { back: 1, dim: SHELF_DIM, duration: 0.7, ease: "power2.inOut" }, 0.05)
      .to(this.pose, {
        x: held.x, y: held.y, z: held.z, scale: held.scale, rx: held.rx, ry: held.ry, rz: held.rz,
        duration: 0.75, ease: "power2.inOut",
      }, 0.3)
      .set(this.pose, { away: 0 }, 0.95)
      .call(() => this.setColour(true), undefined, 0.45);
    this.addOpening(tl, held, 1.0);
    this.timeline = tl;
    this.wake();
  }

  private finishPull() {
    this.timeline = null;
    Object.assign(this.pose, this.heldPose);
    this.shelfView.back = 1;
    this.shelfView.dim = SHELF_DIM;
    this.setState("held");
    this.wake();
  }

  /** Jumps to the end of whatever is running. */
  skip() {
    this.timeline?.progress(1);
  }

  putBack(keepColour: boolean, instantly = false) {
    this.skip();
    if (this.state !== "held") return;
    const to = this.slotPose(this.pulled);
    this.setState("busy");
    if (!keepColour) {
      gsap.to(this.cd.colour, { value: 0, duration: 0.4, ease: "power1.out", overwrite: true });
      this.wantsColour = false;
    }
    const tl = gsap.timeline({ onUpdate: () => this.wake(), onComplete: () => this.finishPutBack() });
    tl.to(this.pose, { ticks: 0, duration: 0.15, ease: "none" }, 0)
      .to(this.pose, { away: 1, duration: 0.5, ease: "power1.inOut" }, 0)
      .to(this.pose, { x: to.x, y: to.y, scale: to.scale, rx: to.rx, ry: to.ry, rz: to.rz, duration: 0.6, ease: "power2.inOut" }, 0.3)
      .to(this.pose, { z: to.z, duration: 0.6, ease: "power3.in" }, 0.3)
      .to(this.shelfView, { back: 0, dim: 1, duration: 0.6, ease: "power2.inOut" }, 0.3);
    this.timeline = tl;
    if (instantly) tl.progress(1);
    this.wake();
  }

  private finishPutBack() {
    this.timeline = null;
    this.pulled = -1;
    this.shelfView.back = 0;
    this.shelfView.dim = 1;
    this.setState(this.progress >= 0.85 ? "shelf" : "hero");
    this.wake();
  }

  /** Scroll position through the home stage: 0 is the hero, 1 the resting shelf. */
  setProgress(p: number) {
    if (p === this.progress) return;
    this.progress = p;
    if (p < 0.85 && this.pulled >= 0) {
      this.skip();
      this.putBack(this.wantsColour, true);
    }
    if (p > 0.1 && !this.opened && this.atlas) this.finishIntro();
    if (this.opened && this.pulled < 0) this.setState(p >= 0.85 ? "shelf" : "hero");
    this.wake();
  }

  setHover(index: number) {
    this.hover = this.state === "shelf" ? index : -1;
    this.wake();
  }

  get currentRelease() {
    return this.release;
  }

  // ---- frame --------------------------------------------------------------------------------

  private onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !this.visible) return;
    this.tilt.ty = (e.clientX / window.innerWidth - 0.5) * 2 * TILT;
    this.tilt.tx = (e.clientY / window.innerHeight - 0.5) * 2 * TILT;
    this.wake();
  };

  private onVisibility = () => {
    this.lastFrame = 0;
    this.wake();
  };

  private onLost = (e: Event) => {
    e.preventDefault();
    if (++this.losses >= 2) this.o.onFail();
  };

  /** Keeps the loop drawing for a moment, long enough for every eased value to settle. */
  wake(ms = 250) {
    this.wakeUntil = Math.max(this.wakeUntil, performance.now() + ms);
  }

  private tick = () => {
    if (!this.visible || document.hidden) return;
    const now = performance.now();
    if (now > this.wakeUntil && !this.o.isMoving()) {
      this.lastFrame = 0;
      return;
    }
    if (this.lastFrame) this.judgeSpeed(now - this.lastFrame);
    this.lastFrame = now;
    this.draw();
  };

  private judgeSpeed(ms: number) {
    if (ms > 1000) return;
    this.frames.push(ms);
    if (this.frames.length < SAMPLE) return;
    const mean = this.frames.reduce((a, b) => a + b, 0) / SAMPLE;
    this.frames.length = 0;
    const lower = [1, 0.75].find((q) => q < this.quality);
    if (mean > 34 && lower) {
      this.quality = lower;
      this.renderer.setPixelRatio(lower);
      this.renderer.setSize(this.width, this.height);
    } else if (mean > SLOW_FRAME_MS && !lower) this.o.onFail();
  }

  private followScroll() {
    const p = this.progress;
    const { heroPose: a, pose } = this;
    if (this.release.slug !== this.o.heroRelease.slug) {
      this.setRelease(this.o.heroRelease);
      this.setTrack(this.o.heroTrack);
      this.setColour(this.wantsColour);
    }
    const b = this.slotPose(0);
    const t = smooth(segment(p, 0.2, 0.46));
    const z = a.z + Math.sin(Math.min(1, t) * Math.PI) * 30 * a.scale;
    Object.assign(pose, a, {
      x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(z, b.z, t), scale: lerp(a.scale, b.scale, t),
      rx: lerp(a.rx, 0, t), ry: lerp(a.ry, b.ry, t), rz: lerp(a.rz, b.rz, t),
      away: segment(p, 0.06, 0.3), ticks: 1 - segment(p, 0.03, 0.08),
    });
  }

  private draw() {
    const { shelf, pose, tilt, progress: p } = this;
    let settling = false;
    for (const k of ["x", "y"] as const) {
      const target = k === "x" ? tilt.tx : tilt.ty;
      const d = target - tilt[k];
      tilt[k] += d * 0.08;
      if (Math.abs(d) > 0.0004) settling = true;
    }

    const following = this.o.shelf && this.opened && this.pulled < 0;
    if (following && p < 0.46) this.followScroll();
    const loose = !shelf || this.pulled >= 0 || p < 0.46;
    this.cd.root.visible = loose;
    // Lean only while the case faces us; on its way into the shelf it must line up exactly.
    const lean = this.pulled >= 0 ? (this.state === "held" ? 1 : 0.4) : 1 - segment(p, 0.1, 0.3);
    if (loose) this.cd.apply(pose, this.o.getRatio(), { x: tilt.x * lean, y: tilt.y * lean });

    if (shelf) {
      const drop = this.height;
      this.slots.forEach((slot, i) => {
        const neighbour = this.hover >= 0 && Math.abs(i - this.hover) === 1;
        const want = i === this.hover ? 16 : 0;
        const d = want - this.lift[i];
        this.lift[i] += d * 0.22;
        if (Math.abs(d) > 0.05) settling = true;
        const part = neighbour ? Math.sign(i - this.hover) * 1.2 * slot.scale * (this.lift[this.hover] / 16) : 0;
        const from = 0.26 + (i / this.slots.length) * 0.34;
        const rise = i === 0 ? 1 : 1 - Math.pow(1 - segment(p, from, from + 0.22), 3);
        const away = (1 - rise) * drop;
        shelf.place(i, slot, {
          x: slot.lying ? 0 : part,
          y: slot.lying ? -away - part : -away,
          z: this.lift[i] * slot.scale - this.shelfView.back * 180 * slot.scale,
        }, i !== this.pulled && rise > 0 && (i > 0 || p >= 0.46));
      });
      shelf.light((tilt.y / TILT) * this.width * 0.5, (-tilt.x / TILT) * this.height * 0.5, Math.max(this.width, this.height) * 0.34);
      shelf.active = this.hover;
      shelf.dim = this.shelfView.dim;
      shelf.mesh.visible = p > 0.26;
    }
    if (settling) this.wake(80);
    this.renderer.render(this.scene, this.camera);
    this.stats.frames++;
  }

  dispose() {
    this.disposed = true;
    this.timeline?.kill();
    gsap.killTweensOf([this.cd.colour, this.cd.printMix, this.pose, this.shelfView]);
    gsap.ticker.remove(this.tick);
    this.observers.forEach((x) => x.disconnect());
    window.removeEventListener("pointermove", this.onPointer);
    document.removeEventListener("visibilitychange", this.onVisibility);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("webglcontextlost", this.onLost);
    this.cd.dispose();
    this.shelf?.dispose();
    this.atlas?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
  }
}
