import { BoxGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3, type Texture } from "three";
import { CASE } from "./cd-model";
import { SHELF_FRAGMENT, SHELF_VERTEX } from "./shaders";

/** Centre of a slot in stage pixels, its pixels per millimetre, and whether the case lies flat. */
export type Slot = { x: number; y: number; scale: number; lying: boolean };

const DEPTH = 34; // only the front of each case is ever visible

/** All closed cases on the shelf, drawn in one call. */
export class ShelfModel {
  readonly mesh: InstancedMesh<BoxGeometry, ShaderMaterial>;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly turned = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  private readonly upright = new Quaternion();

  constructor(atlas: Texture, count: number) {
    const geometry = new BoxGeometry(CASE.depth, CASE.height, DEPTH);
    geometry.translate(0, 0, -DEPTH / 2);
    geometry.setAttribute("aIndex", new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1));
    const material = new ShaderMaterial({
      vertexShader: SHELF_VERTEX, fragmentShader: SHELF_FRAGMENT, uniforms: { uAtlas: { value: atlas }, uDim: { value: 1 }, uActive: { value: -1 }, uLamp: { value: new Vector3(0, 0, 1) } },
    });
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
  }

  set active(i: number) {
    this.mesh.material.uniforms.uActive.value = i;
  }

  set dim(v: number) {
    this.mesh.material.uniforms.uDim.value = v;
  }

  /** Where the light falls, in stage pixels, and how wide it spreads. */
  light(x: number, y: number, reach: number) {
    (this.mesh.material.uniforms.uLamp.value as Vector3).set(x, y, reach);
  }

  place(i: number, slot: Slot, offset: { x: number; y: number; z: number }, visible: boolean) {
    this.p.set(slot.x + offset.x, slot.y + offset.y, offset.z);
    this.q.copy(slot.lying ? this.turned : this.upright);
    this.s.setScalar(visible ? slot.scale : 0);
    this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
