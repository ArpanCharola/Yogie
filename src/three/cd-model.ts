import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, Euler, Group, Matrix4, Mesh, PlaneGeometry, Quaternion,
  RingGeometry, ShaderMaterial, Vector2, Vector3, type Texture,
} from "three";
import {
  BASIC_VERTEX, COVER_FRAGMENT, DISC_FRAGMENT, DISC_VERTEX, LID_FRAGMENT, SPINE_FRAGMENT, TICKS_FRAGMENT,
  TRAY_FRAGMENT, WALL_FRAGMENT, WALL_VERTEX,
} from "./shaders";
import type { SpineAtlas } from "./prints";

/** Everything is modelled in millimetres; the case group is scaled to CSS pixels. */
export const CASE = { width: 142, height: 125, depth: 10.4 };
const SPLIT = 1.4; // z where the base ends and the lid begins
const HINGE_X = -70;
const SEAT_X = 7.5; // centre of booklet and tray, right of the hinge bar
export const HELD_Z = 17; // how far the held disc floats in front of the case
const LID_OPEN = (-112 * Math.PI) / 180;

/** Where the case is and how far each moving part has travelled. GSAP tweens these numbers. */
export type CdPose = {
  x: number; y: number; z: number; scale: number;
  /** Stretches the depth of the case, so a spine can fill a row that is tall enough for a thumb. */
  fat: number;
  rx: number; ry: number; rz: number;
  /** Held disc centre relative to the case centre, in mm. */
  discX: number; discY: number;
  /** Shrinks the held disc so that, being nearer the camera, it still matches its HTML control. */
  near: number;
  lid: number;
  /** 0: disc in the tray. 1: disc in front, ready to turn. */
  out: number;
  /** 0: disc in front. 1: disc gone round the edge and behind the case. */
  away: number;
  ticks: number;
};

type Face = [corners: [Vector3, Vector3, Vector3, Vector3], width: number, height: number];

/** Four or five thin walls as one mesh. Each face carries its own size for constant-width edges. */
function wallGeometry(z0: number, z1: number, withBack: boolean): BufferGeometry {
  const x = CASE.width / 2;
  const y = CASE.height / 2;
  const v = (a: number, b: number, c: number) => new Vector3(a, b, c);
  const d = z1 - z0;
  const faces: Face[] = [
    [[v(-x, y, z1), v(x, y, z1), v(x, y, z0), v(-x, y, z0)], CASE.width, d],
    [[v(-x, -y, z0), v(x, -y, z0), v(x, -y, z1), v(-x, -y, z1)], CASE.width, d],
    [[v(x, -y, z1), v(x, -y, z0), v(x, y, z0), v(x, y, z1)], d, CASE.height],
  ];
  if (withBack) faces.push([[v(x, -y, z0), v(-x, -y, z0), v(-x, y, z0), v(x, y, z0)], CASE.width, CASE.height]);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const size: number[] = [];
  const index: number[] = [];
  faces.forEach(([c, w, h], f) => {
    const n = c[1].clone().sub(c[0]).cross(c[3].clone().sub(c[0])).normalize();
    c.forEach((p) => {
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      size.push(w, h);
    });
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    index.push(...[0, 1, 2, 0, 2, 3].map((i) => i + f * 4));
  });
  const g = new BufferGeometry();
  const attr = (name: string, data: number[], n: number) => g.setAttribute(name, new BufferAttribute(new Float32Array(data), n));
  attr("position", pos, 3);
  attr("normal", nor, 3);
  attr("uv", uv, 2);
  attr("aSize", size, 2);
  g.setIndex(index);
  return g;
}

const blank = () => {
  const t = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  t.needsUpdate = true;
  return t;
};

const overlay = { transparent: true, depthWrite: false, premultipliedAlpha: true } as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const segment = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const smooth = (t: number) => t * t * (3 - 2 * t);

export class CdModel {
  readonly root = new Group();
  private readonly box = new Group();
  private readonly lid = new Group();
  private readonly disc = new Group();
  private readonly spinner: Mesh<RingGeometry, ShaderMaterial>;
  private readonly tickRing: Mesh<RingGeometry, ShaderMaterial>;
  private readonly empty = blank();
  private readonly cover: ShaderMaterial;
  private readonly spine: ShaderMaterial;
  private readonly discMat: ShaderMaterial;
  private readonly disposables: { dispose(): void }[] = [];
  private coverMap: Texture | null = null;
  private print: Texture | null = null;
  private nextPrint: Texture | null = null;

  private readonly quat = new Quaternion();
  private readonly flat = new Quaternion();
  private readonly euler = new Euler();
  private readonly inverse = new Matrix4();
  private readonly v = { seat: new Vector3(), lift: new Vector3(), held: new Vector3(), side: new Vector3(), back: new Vector3(), at: new Vector3() };

  constructor() {
    const keep = <T extends { dispose(): void }>(d: T) => {
      this.disposables.push(d);
      return d;
    };
    const wall = keep(new ShaderMaterial({ vertexShader: WALL_VERTEX, fragmentShader: WALL_FRAGMENT, side: DoubleSide }));
    const tray = keep(new ShaderMaterial({ vertexShader: BASIC_VERTEX, fragmentShader: TRAY_FRAGMENT }));
    const front = keep(new ShaderMaterial({
      vertexShader: BASIC_VERTEX, fragmentShader: LID_FRAGMENT, side: DoubleSide, ...overlay, uniforms: { uOpacity: { value: 1 } },
    }));
    this.cover = keep(new ShaderMaterial({
      vertexShader: BASIC_VERTEX, fragmentShader: COVER_FRAGMENT, side: DoubleSide,
      uniforms: { uMap: { value: this.empty }, uColour: { value: 0 }, uHasMap: { value: 0 }, uShadow: { value: new Vector3() } },
    }));
    this.spine = keep(new ShaderMaterial({
      vertexShader: BASIC_VERTEX, fragmentShader: SPINE_FRAGMENT, uniforms: { uAtlas: { value: this.empty }, uGrid: { value: new Vector2(1, 1) }, uIndex: { value: 0 }, uBlank: { value: 0 } },
    }));
    this.discMat = keep(new ShaderMaterial({
      vertexShader: DISC_VERTEX, fragmentShader: DISC_FRAGMENT, side: DoubleSide, transparent: true, premultipliedAlpha: true,
      uniforms: { uPrint: { value: this.empty }, uPrintNext: { value: this.empty }, uMix: { value: 0 }, uOpacity: { value: 1 } },
    }));
    const ticks = keep(new ShaderMaterial({
      vertexShader: BASIC_VERTEX, fragmentShader: TICKS_FRAGMENT, ...overlay, uniforms: { uRatio: { value: 0 }, uOpacity: { value: 0 } },
    }));

    const base = new Mesh(keep(wallGeometry(-CASE.depth / 2, SPLIT, true)), wall);
    const trayMesh = new Mesh(keep(new PlaneGeometry(CASE.width - 1.2, CASE.height - 1.2)), tray);
    trayMesh.position.z = 0.4;
    const spineMesh = new Mesh(keep(new PlaneGeometry(CASE.depth, CASE.height)), this.spine);
    spineMesh.rotation.y = -Math.PI / 2;
    spineMesh.position.x = -CASE.width / 2;
    this.box.add(base, trayMesh, spineMesh);

    this.lid.position.set(HINGE_X, 0, SPLIT);
    const lidWalls = new Mesh(keep(wallGeometry(0, CASE.depth / 2 - SPLIT, false)), wall);
    lidWalls.position.x = -HINGE_X;
    const booklet = new Mesh(keep(new PlaneGeometry(121, 119)), this.cover);
    booklet.position.set(SEAT_X - HINGE_X, 0, CASE.depth / 2 - SPLIT - 1.2);
    booklet.renderOrder = 1;
    const lidFront = new Mesh(keep(new PlaneGeometry(CASE.width, CASE.height)), front);
    lidFront.position.set(-HINGE_X, 0, CASE.depth / 2 - SPLIT);
    lidFront.renderOrder = 2;
    this.lid.add(lidWalls, booklet, lidFront);
    this.box.add(this.lid);

    this.spinner = new Mesh(keep(new RingGeometry(7.5, 60, 96)), this.discMat);
    this.spinner.renderOrder = 3;
    this.tickRing = new Mesh(keep(new RingGeometry(62.5, 69, 96)), ticks);
    this.tickRing.renderOrder = 4;
    this.disc.add(this.spinner, this.tickRing);
    this.root.add(this.box, this.disc);
  }

  setSpine({ map, cols, rows }: SpineAtlas, index: number) {
    this.spine.uniforms.uAtlas.value = map;
    (this.spine.uniforms.uGrid.value as Vector2).set(cols, rows);
    this.spine.uniforms.uIndex.value = index;
  }
  /** 0 is the printed spine, 1 a plain white bar. */
  set blank(v: number) {
    this.spine.uniforms.uBlank.value = v;
  }
  setCover(map: Texture | null) {
    this.coverMap?.dispose();
    this.coverMap = map;
    this.cover.uniforms.uMap.value = map ?? this.empty;
    this.cover.uniforms.uHasMap.value = map ? 1 : 0;
  }
  /** The live colour value, 0 grey to 1 full colour, as an object GSAP can tween. */
  get colour(): { value: number } {
    return this.cover.uniforms.uColour as { value: number };
  }
  get printMix(): { value: number } {
    return this.discMat.uniforms.uMix as { value: number };
  }

  /** Queues a print to fade to. Call settlePrint() once printMix has reached 1. */
  setNextPrint(map: Texture) {
    this.nextPrint?.dispose();
    this.nextPrint = map;
    this.discMat.uniforms.uPrintNext.value = map;
    this.printMix.value = 0;
  }
  settlePrint() {
    if (!this.nextPrint) return;
    this.print?.dispose();
    this.print = this.nextPrint;
    this.nextPrint = null;
    this.discMat.uniforms.uPrint.value = this.print;
    this.printMix.value = 0;
  }

  /** `tilt` leans the whole object toward the pointer; `ratio` is the song position. */
  apply(pose: CdPose, ratio: number, tilt: { x: number; y: number }) {
    const { box, disc, v } = this;
    const s = pose.scale;
    box.position.set(pose.x, pose.y, pose.z);
    box.rotation.set(pose.rx + tilt.x, pose.ry + tilt.y, pose.rz, "ZYX");
    box.scale.set(s, s, s * pose.fat);
    this.lid.rotation.y = LID_OPEN * pose.lid;
    box.updateMatrixWorld(true);

    v.seat.set(SEAT_X, 0, 1.6).applyMatrix4(box.matrixWorld);
    v.lift.set(SEAT_X, 0, 40).applyMatrix4(box.matrixWorld);
    v.back.set(SEAT_X, 0, -9).applyMatrix4(box.matrixWorld);
    v.held.set((pose.x + pose.discX * s) * pose.near, (pose.y + pose.discY * s) * pose.near, pose.z + HELD_Z * s);
    // The way back leads round the nearest edge, in the plane of the case, so nothing passes through it.
    const sideways = Math.abs(pose.discX) > Math.abs(pose.discY);
    v.side.set(sideways ? 140 : SEAT_X, sideways ? 0 : -132, -9).applyMatrix4(box.matrixWorld);

    this.quat.setFromEuler(box.rotation);
    this.flat.setFromEuler(this.euler.set(0.07 + tilt.x * 1.4, -0.13 + tilt.y * 1.4, 0));

    const lift = smooth(segment(pose.out, 0, 0.4));
    const across = smooth(segment(pose.out, 0.32, 1));
    v.at.copy(v.seat).lerp(v.lift, lift).lerp(v.held, across);
    v.at.z += Math.sin(across * Math.PI) * 14 * s;
    disc.quaternion.copy(this.quat).slerp(this.flat, across);
    if (pose.away > 0) {
      const round = smooth(segment(pose.away, 0, 0.45));
      const under = smooth(segment(pose.away, 0.45, 1));
      const z = lerp(v.at.z, v.side.z, smooth(segment(pose.away, 0.3, 0.47)));
      v.at.lerp(v.side, round).setZ(z);
      v.at.lerp(v.back, under);
      disc.quaternion.slerp(this.quat, under);
    }
    disc.position.copy(v.at);
    disc.scale.setScalar(s * lerp(1, pose.near, across));
    disc.visible = pose.away < 1;
    this.spinner.rotation.z = -Math.PI * 2 * ratio;

    const ticks = this.tickRing.material.uniforms;
    ticks.uRatio.value = ratio;
    ticks.uOpacity.value = pose.ticks;
    this.tickRing.visible = pose.ticks > 0.01;

    // Shadow the disc throws on the cover, in the booklet's own millimetres.
    const shadow = this.cover.uniforms.uShadow.value as Vector3;
    v.at.applyMatrix4(this.inverse.copy(box.matrixWorld).invert());
    shadow.set(v.at.x - SEAT_X + 5, v.at.y - 7, across * (1 - pose.away) * (1 - pose.lid) * 0.72);
  }

  dispose() {
    this.setCover(null);
    this.print?.dispose();
    this.nextPrint?.dispose();
    this.empty.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}

export { lerp, segment, smooth };
