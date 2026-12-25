import { BoxGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector2, Vector3 } from "three";
import { CASE } from "./cd-model";
import type { SpineAtlas } from "./prints";
import { SHELF_FRAGMENT, SHELF_VERTEX } from "./shaders";

/** Centre of a slot in page pixels, its pixels per millimetre, its stretch, and whether the case lies flat. */
export type Slot = { x: number; y: number; scale: number; fat: number; lying: boolean };
export type SpinePlace = { x: number; y: number; z: number; lean: number; visible: boolean };

const DEPTH = 34; // only the front of each case is ever visible
const AXIS = new Vector3(0, 0, 1);

/** All closed cases on the shelf, drawn in one call. */
export class ShelfModel {
  readonly mesh: InstancedMesh<BoxGeometry, ShaderMaterial>;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly foot = new Vector3();

  constructor(atlas: SpineAtlas, count: number) {
    const geometry = new BoxGeometry(CASE.depth, CASE.height, DEPTH);
    geometry.translate(0, 0, -DEPTH / 2);
    geometry.setAttribute("aIndex", new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1));
    const material = new ShaderMaterial({
      vertexShader: SHELF_VERTEX,
      fragmentShader: SHELF_FRAGMENT,
      uniforms: {
        uAtlas: { value: atlas.map }, uGrid: { value: new Vector2(atlas.cols, atlas.rows) }, uActive: { value: -1 }, uPlaying: { value: -1 }, uPlayed: { value: 0 }, uLamp: { value: new Vector3(0, 0, 1) },
      },
    });
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
  }

  set active(i: number) {
    this.mesh.material.uniforms.uActive.value = i;
  }

  /** The case whose song is in the player, -1 for none, and how far the song is. */
  setPlaying(i: number, played: number) {
    this.mesh.material.uniforms.uPlaying.value = i;
    this.mesh.material.uniforms.uPlayed.value = played;
  }

  setAtlas(atlas: SpineAtlas) {
    this.mesh.material.uniforms.uAtlas.value = atlas.map;
    (this.mesh.material.uniforms.uGrid.value as Vector2).set(atlas.cols, atlas.rows);
  }

  /** Where the light falls, in stage pixels, and how wide it spreads. */
  light(x: number, y: number, reach: number) {
    (this.mesh.material.uniforms.uLamp.value as Vector3).set(x, y, reach);
  }

  /** `lean` tips a standing case about its foot, the way cases lean on each other. */
  place(i: number, slot: Slot, at: SpinePlace) {
    this.p.set(at.x, at.y, at.z);
    if (at.lean) {
      const half = (CASE.height / 2) * slot.scale;
      this.foot.set(0, half, 0).applyAxisAngle(AXIS, at.lean);
      this.p.add(this.foot).setY(this.p.y - half);
    }
    this.q.setFromAxisAngle(AXIS, slot.lying ? Math.PI / 2 : at.lean);
    if (at.visible) this.s.set(slot.scale * slot.fat, slot.scale, slot.scale);
    else this.s.setScalar(0);
    this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
