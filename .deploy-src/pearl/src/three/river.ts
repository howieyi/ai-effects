import * as THREE from "three";

/** 江面半宽（米） */
export const RIVER_HALF = 220;
/** 水面比陆地低 4 米，两岸有 6 米高的防汛墙 */
export const WATER_Y = -4;

/** 黄浦江中心线控制点 [x, z]：自南向北流经塔西侧，在陆家嘴嘴尖转向东 */
const CONTROL: readonly (readonly [number, number])[] = [
  [-950, 15000],
  [-760, 8000],
  [-600, 4200],
  [-500, 2200],
  [-440, 1100],
  [-420, 350],
  [-440, -230],
  [-360, -520],
  [-120, -680],
  [250, -740],
  [800, -760],
  [1600, -740],
  [2600, -700],
  [3800, -640],
  [7000, -520],
  [15000, -300],
];

export interface RiverFrame {
  p: THREE.Vector3;
  t: THREE.Vector3;
  /** 指向浦东一侧的水平法向 */
  n: THREE.Vector3;
}

export class River {
  readonly pts: THREE.Vector3[];
  readonly normals: THREE.Vector3[];
  readonly length: number;
  private readonly spacing: number;

  constructor() {
    const curve = new THREE.CatmullRomCurve3(
      CONTROL.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      "centripetal",
    );
    curve.arcLengthDivisions = 4000;
    const N = 720;
    this.pts = curve.getSpacedPoints(N);
    this.length = curve.getLength();
    this.spacing = this.length / N;
    this.normals = this.pts.map((_, i) => {
      const prev = this.pts[Math.max(0, i - 1)];
      const next = this.pts[Math.min(N, i + 1)];
      const tx = (next?.x ?? 0) - (prev?.x ?? 0);
      const tz = (next?.z ?? 0) - (prev?.z ?? 0);
      const len = Math.hypot(tx, tz) || 1;
      return new THREE.Vector3(-tz / len, 0, tx / len);
    });
  }

  frame(s: number, out: RiverFrame): RiverFrame {
    const last = this.pts.length - 1;
    const f = THREE.MathUtils.clamp(s / this.spacing, 0, last);
    const i = Math.min(Math.floor(f), last - 1);
    const k = f - i;
    const p0 = this.pts[i];
    const p1 = this.pts[i + 1];
    const n0 = this.normals[i];
    const n1 = this.normals[i + 1];
    if (!p0 || !p1 || !n0 || !n1) return out;
    out.p.lerpVectors(p0, p1, k);
    out.n.lerpVectors(n0, n1, k).normalize();
    out.t.set(out.n.z, 0, -out.n.x);
    return out;
  }

  /** 到中心线的最近距离 */
  distance(x: number, z: number): number {
    let best = Infinity;
    for (const p of this.pts) {
      const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  /** 离 (x, z) 最近的中心线点对应的弧长 */
  arcNear(x: number, z: number): number {
    let best = Infinity;
    let index = 0;
    this.pts.forEach((p, i) => {
      const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
      if (d < best) {
        best = d;
        index = i;
      }
    });
    return index * this.spacing;
  }
}

const FAR = 15000;

/** 两岸陆地（带河道缺口）、防汛墙和水面 */
export function createRiverMeshes(
  river: River,
  ground: THREE.Material,
  quay: THREE.Material,
  water: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const pudong: THREE.Vector3[] = [];
  const puxi: THREE.Vector3[] = [];
  river.pts.forEach((p, i) => {
    const nrm = river.normals[i];
    if (!nrm) return;
    pudong.push(new THREE.Vector3(p.x + nrm.x * RIVER_HALF, 0, p.z + nrm.z * RIVER_HALF));
    puxi.push(new THREE.Vector3(p.x - nrm.x * RIVER_HALF, 0, p.z - nrm.z * RIVER_HALF));
  });

  // Shape 在 XY 平面内绘制，绕 X 轴转 -90° 后 y → -z
  const land = (edge: THREE.Vector3[], cornerZ: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(edge[0]!.x, -edge[0]!.z);
    for (let i = 1; i < edge.length; i++) shape.lineTo(edge[i]!.x, -edge[i]!.z);
    const end = edge[edge.length - 1]!;
    shape.lineTo(FAR, -end.z);
    shape.lineTo(FAR, -cornerZ);
    shape.lineTo(edge[0]!.x, -cornerZ);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    return geo;
  };
  group.add(new THREE.Mesh(land(pudong, FAR), ground));
  group.add(new THREE.Mesh(land(puxi, -FAR), ground));

  // 防汛墙
  const wall = (edge: THREE.Vector3[]) => {
    const pos: number[] = [];
    const idx: number[] = [];
    edge.forEach((p, i) => {
      pos.push(p.x, 0, p.z, p.x, -6, p.z);
      if (i > 0) {
        const k = i * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  group.add(new THREE.Mesh(wall(pudong), quay), new THREE.Mesh(wall(puxi), quay));

  // 水面
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let run = 0;
  river.pts.forEach((p, i) => {
    const nrm = river.normals[i];
    if (!nrm) return;
    if (i > 0) {
      const prev = river.pts[i - 1];
      if (prev) run += p.distanceTo(prev);
    }
    pos.push(
      p.x - nrm.x * RIVER_HALF,
      WATER_Y,
      p.z - nrm.z * RIVER_HALF,
      p.x + nrm.x * RIVER_HALF,
      WATER_Y,
      p.z + nrm.z * RIVER_HALF,
    );
    const v = run / 46;
    uv.push(0, v, (RIVER_HALF * 2) / 46, v);
    if (i > 0) {
      const k = i * 2;
      idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  });
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  waterGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  waterGeo.setIndex(idx);
  waterGeo.computeVertexNormals();
  group.add(new THREE.Mesh(waterGeo, water));

  return group;
}
