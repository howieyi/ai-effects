import * as THREE from "three";
import { MeshBuilder } from "./builder";
import { BAYS, FLOORS, type Facade } from "./facades";
import { FlatBuilder, inside, signedArea } from "./flat";

const p0 = new THREE.Vector3();
const p1 = new THREE.Vector3();
const p2 = new THREE.Vector3();
const p3 = new THREE.Vector3();

/** 轮廓的顶点平均中心 */
export function centroid(ring: readonly number[]): [number, number] {
  let x = 0;
  let z = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    x += ring[i * 2]!;
    z += ring[i * 2 + 1]!;
  }
  return [x / n, z / n];
}

/** 以中心为基准缩放轮廓 */
export function scaleRing(ring: readonly number[], k: number): number[] {
  const [cx, cz] = centroid(ring);
  const out: number[] = [];
  for (let i = 0; i < ring.length; i += 2) {
    out.push(cx + (ring[i]! - cx) * k, cz + (ring[i + 1]! - cz) * k);
  }
  return out;
}

/**
 * 把一个平面轮廓拉成楼体。墙面按开间数取整，贴图里不会出现半扇窗；
 * 轮廓统一成外法线朝外的绕序。
 */
export function extrude(
  walls: MeshBuilder,
  ring: readonly number[],
  y0: number,
  y1: number,
  tint: THREE.Color,
  facade: Facade,
  phase: number,
): void {
  const n = ring.length / 2;
  if (n < 3) return;
  const reversed = signedArea(ring) > 0;
  const floors = Math.max(1, Math.round((y1 - y0) / facade.floor));
  const v0 = y0 / facade.floor / FLOORS;
  const v1 = v0 + floors / FLOORS;
  let u = Math.floor(phase * BAYS);
  for (let k = 0; k < n; k++) {
    const i = reversed ? (n - 1 - k + n) % n : k;
    const j = reversed ? (n - 2 - k + n) % n : (k + 1) % n;
    const ax = ring[i * 2]!;
    const az = ring[i * 2 + 1]!;
    const bx = ring[j * 2]!;
    const bz = ring[j * 2 + 1]!;
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const bays = Math.max(1, Math.round(len / facade.bay));
    p0.set(ax, y0, az);
    p1.set(bx, y0, bz);
    p2.set(bx, y1, bz);
    p3.set(ax, y1, az);
    walls.quad(p0, p1, p2, p3, [u / BAYS, v0], [(u + bays) / BAYS, v0], [(u + bays) / BAYS, v1], [u / BAYS, v1], tint);
    u += bays;
  }
}

/** 屋顶机房、冷却塔之类的设备 */
export function roofPlant(
  plant: MeshBuilder,
  ring: readonly number[],
  y: number,
  color: THREE.Color,
  rnd: () => number,
  count: number,
): void {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    minX = Math.min(minX, ring[i]!);
    maxX = Math.max(maxX, ring[i]!);
    minZ = Math.min(minZ, ring[i + 1]!);
    maxZ = Math.max(maxZ, ring[i + 1]!);
  }
  const inset = 0.18;
  let placed = 0;
  for (let attempt = 0; attempt < count * 6 && placed < count; attempt++) {
    const x = minX + (maxX - minX) * (inset + rnd() * (1 - 2 * inset));
    const z = minZ + (maxZ - minZ) * (inset + rnd() * (1 - 2 * inset));
    const w = 3 + rnd() * 5;
    const d = 3 + rnd() * 4;
    const h = 1.8 + rnd() * 3.2;
    // 设备四周留出屋面边距
    const m = Math.max(w, d) / 2 + 0.6;
    if (
      !inside([x, z], ring) ||
      !inside([x - m, z], ring) ||
      !inside([x + m, z], ring) ||
      !inside([x, z - m], ring) ||
      !inside([x, z + m], ring)
    )
      continue;
    plant.box(x, z, w, d, h, Math.floor(rnd() * 2) * (Math.PI / 2), color, y);
    placed++;
  }
}

export function roofOf(roofs: FlatBuilder, ring: readonly number[], y: number, color: THREE.Color): void {
  roofs.polygon(ring, y, color);
}
