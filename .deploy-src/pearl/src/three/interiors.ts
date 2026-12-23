import * as THREE from "three";
import type { FloorId } from "../data/floors";
import { createCompassTexture, createDownlightTexture, createStarMapTexture } from "./textures";
import { TOWER } from "./tower";

export interface Interiors {
  group: THREE.Group;
  /** 各层的室内；只有当前进入的那一层可见 */
  rooms: Partial<Record<FloorId, THREE.Group>>;
  /** 旋转餐厅的转台：随观景站位一起绕塔旋转 */
  turntable: THREE.Group;
  /** 夜晚调高室内的自发光，模拟吊顶筒灯与餐桌烛光 */
  setNight(night: number): void;
}

/** 登记一块会随夜晚变亮的自发光材质：强度 = base + gain × night */
type Glow = (mat: THREE.MeshStandardMaterial, gain: number) => THREE.MeshStandardMaterial;

interface DrumSpec {
  /** 地面标高 */
  y: number;
  /** 核心筒半径 */
  rIn: number;
  /** 幕墙半径 */
  rOut: number;
  height: number;
  /** 窗台高度 */
  sill: number;
  /** 窗楣高度 */
  head: number;
  mullions: number;
  floor: string;
  wall: string;
  /** 灯带颜色 */
  accent: string;
}

interface Spot {
  /** 绕塔轴的角度 */
  a: number;
  r: number;
  y: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);

function ring(geo: THREE.BufferGeometry, y: number): THREE.BufferGeometry {
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  return geo;
}

/** 让局部 Z 轴指向径向（背靠核心筒、面朝窗外）所需的转角 */
const radial = (a: number) => Math.PI / 2 - a;

/** 圆形观景厅：地面、吊顶、核心筒、窗台、窗楣、玻璃幕墙和竖梃 */
function drum(s: DrumSpec, downlight: THREE.Texture, glow: Glow): THREE.Group {
  const g = new THREE.Group();
  const floorMat = glow(
    new THREE.MeshStandardMaterial({
      color: s.floor,
      roughness: 0.4,
      metalness: 0.05,
      emissive: s.floor,
      emissiveIntensity: 0.12,
    }),
    0.55,
  );
  const wallMat = glow(
    new THREE.MeshStandardMaterial({
      color: s.wall,
      roughness: 0.85,
      side: THREE.DoubleSide,
      emissive: s.wall,
      emissiveIntensity: 0.1,
    }),
    0.5,
  );
  const ceilTex = downlight.clone();
  ceilTex.repeat.set((s.rOut * 2) / 3, (s.rOut * 2) / 3);
  ceilTex.needsUpdate = true;
  const ceilMat = glow(
    new THREE.MeshStandardMaterial({
      color: "#e8ecf1",
      roughness: 0.9,
      emissive: "#ffffff",
      emissiveMap: ceilTex,
      emissiveIntensity: 1.6,
    }),
    1,
  );
  const frameMat = new THREE.MeshStandardMaterial({ color: "#3d434d", roughness: 0.45, metalness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: "#cfe9ff",
    roughness: 0.05,
    metalness: 0.6,
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: "#101216", emissive: s.accent, emissiveIntensity: 2.2 });

  const floor = new THREE.Mesh(new THREE.CircleGeometry(s.rOut, 96), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = s.y;
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(s.rOut, 96), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = s.y + s.height;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(s.rIn, s.rIn, s.height, 64, 1, true), wallMat);
  core.position.y = s.y + s.height / 2;
  const sill = new THREE.Mesh(new THREE.CylinderGeometry(s.rOut, s.rOut, s.sill, 96, 1, true), wallMat);
  sill.position.y = s.y + s.sill / 2;
  const headerH = s.height - s.head;
  const header = new THREE.Mesh(new THREE.CylinderGeometry(s.rOut, s.rOut, headerH, 96, 1, true), wallMat);
  header.position.y = s.y + s.head + headerH / 2;
  const glassH = s.head - s.sill;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(s.rOut, s.rOut, glassH, 96, 1, true), glassMat);
  glass.position.y = s.y + s.sill + glassH / 2;

  const mullions = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, glassH, 0.2), frameMat, s.mullions);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  for (let i = 0; i < s.mullions; i++) {
    // 与观景站位同一套角度约定（x = cos·r，z = sin·r），整圈均匀分布
    const a = (i / s.mullions) * Math.PI * 2;
    q.setFromAxisAngle(UP, radial(a));
    m4.compose(p.set(Math.cos(a) * (s.rOut - 0.06), s.y + s.sill + glassH / 2, Math.sin(a) * (s.rOut - 0.06)), q, ONE);
    mullions.setMatrixAt(i, m4);
  }

  const cap = new THREE.Mesh(ring(new THREE.TorusGeometry(s.rOut - 0.08, 0.07, 8, 96), s.y + s.sill), frameMat);
  const cove = new THREE.Mesh(ring(new THREE.TorusGeometry(s.rOut - 0.5, 0.07, 6, 96), s.y + s.height - 0.12), accentMat);
  const base = new THREE.Mesh(ring(new THREE.TorusGeometry(s.rIn + 0.05, 0.05, 6, 64), s.y + 0.08), accentMat);

  g.add(floor, ceil, core, sill, header, glass, mullions, cap, cove, base);
  return g;
}

/** 把若干绕塔轴分布的实例摆成 InstancedMesh；turn 为绕 Y 轴的转角 */
function scatter(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  spots: Spot[],
  turn: (s: Spot) => number = (s) => radial(s.a),
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  spots.forEach((s, i) => {
    q.setFromAxisAngle(UP, turn(s));
    m4.compose(p.set(Math.cos(s.a) * s.r, s.y, Math.sin(s.a) * s.r), q, ONE);
    mesh.setMatrixAt(i, m4);
  });
  return mesh;
}

export function createInteriors(): Interiors {
  const group = new THREE.Group();
  const rooms: Interiors["rooms"] = {};
  const downlight = createDownlightTexture();
  const lit: { mat: THREE.MeshStandardMaterial; base: number; gain: number }[] = [];
  const glow: Glow = (mat, gain) => {
    lit.push({ mat, base: mat.emissiveIntensity, gain });
    return mat;
  };
  const columnSpots = TOWER.columnAngles.map((a) => ({
    x: Math.cos(a) * TOWER.columnRing,
    z: Math.sin(a) * TOWER.columnRing,
  }));
  const clearOfColumns = (a: number, r: number, gap: number) =>
    columnSpots.every((c) => Math.hypot(Math.cos(a) * r - c.x, Math.sin(a) * r - c.z) > gap);

  // ---------- 90 m 下球体 ----------
  const lower = drum(
    { y: 90, rIn: 9.5, rOut: 24, height: 3.6, sill: 0.9, head: 3.0, mullions: 60, floor: "#3a3f4b", wall: "#aeb5c0", accent: "#ff4f9a" },
    downlight,
    glow,
  );
  const screenMat = new THREE.MeshStandardMaterial({ color: "#0b0d12", emissive: "#35c8ff", emissiveIntensity: 1.3 });
  const screens: Spot[] = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * Math.PI * 2 + 0.2, r: 19, y: 91.3 }));
  lower.add(
    scatter(new THREE.BoxGeometry(3.2, 2.0, 0.16), screenMat, screens),
    new THREE.Mesh(
      ring(new THREE.RingGeometry(15.2, 15.6, 96), 90.03),
      new THREE.MeshStandardMaterial({ color: "#101216", emissive: "#ff4f9a", emissiveIntensity: 1.6 }),
    ),
  );
  rooms.lower = lower;

  // ---------- 263 m 主观光层 ----------
  const main = drum(
    { y: 263, rIn: 8, rOut: 21.4, height: 3.6, sill: 0.85, head: 3.1, mullions: 72, floor: "#2f333d", wall: "#b3b9c3", accent: "#ffd9a0" },
    downlight,
    glow,
  );
  main.add(
    new THREE.Mesh(
      ring(new THREE.RingGeometry(12.5, 16.5, 96), 263.03),
      new THREE.MeshStandardMaterial({
        color: "#000000",
        emissive: "#ffffff",
        emissiveMap: createCompassTexture(),
        emissiveIntensity: 0.55,
        transparent: true,
        depthWrite: false,
        roughness: 0.6,
      }),
    ),
  );
  const scopeMat = new THREE.MeshStandardMaterial({ color: "#8d949e", roughness: 0.35, metalness: 0.85 });
  const scopes: Spot[] = Array.from({ length: 18 }, (_, i) => ({ a: ((i + 0.5) / 18) * Math.PI * 2, r: 20.55, y: 0 }));
  main.add(
    scatter(new THREE.CylinderGeometry(0.06, 0.09, 1.25, 10), scopeMat, scopes.map((s) => ({ ...s, y: 263.625 }))),
    scatter(new THREE.BoxGeometry(0.3, 0.26, 0.55), scopeMat, scopes.map((s) => ({ ...s, y: 264.4 }))),
  );
  rooms.main = main;

  // ---------- 267 m 旋转餐厅 ----------
  const restaurant = drum(
    { y: 267, rIn: 9, rOut: 20.4, height: 3.6, sill: 0.4, head: 3.1, mullions: 72, floor: "#5a3b34", wall: "#bdb2a3", accent: "#ffc98a" },
    downlight,
    glow,
  );
  const turntable = new THREE.Group();
  restaurant.add(turntable);
  const tables: Spot[] = Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * Math.PI * 2, r: 18.3, y: 0 }));
  for (let i = 0; i < 18; i++) {
    const a = ((i + 0.5) / 18) * Math.PI * 2;
    if (clearOfColumns(a, 15.4, 6.4)) tables.push({ a, r: 15.4, y: 0 });
  }
  // 每桌两把椅子：沿切向摆在桌子两侧，椅背朝外
  const chairs = tables.flatMap((t) => [-1, 1].map((side) => ({ a: t.a + (side * 0.95) / t.r, r: t.r, side })));
  const cloth = glow(
    new THREE.MeshStandardMaterial({ color: "#f1ede6", roughness: 0.8, emissive: "#ffe6c4", emissiveIntensity: 0.15 }),
    0.7,
  );
  const dark = new THREE.MeshStandardMaterial({ color: "#2a2422", roughness: 0.5, metalness: 0.4 });
  const seat = glow(
    new THREE.MeshStandardMaterial({ color: "#7a2f3a", roughness: 0.7, emissive: "#7a2f3a", emissiveIntensity: 0.15 }),
    0.5,
  );
  // 白天低于泛光阈值，只在夜里亮成一圈烛光
  const candle = glow(new THREE.MeshStandardMaterial({ color: "#201810", emissive: "#ffc070", emissiveIntensity: 0.6 }), 1.9);
  turntable.add(
    scatter(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 20), cloth, tables.map((t) => ({ ...t, y: 267.75 }))),
    scatter(new THREE.CylinderGeometry(0.08, 0.28, 0.72, 10), dark, tables.map((t) => ({ ...t, y: 267.36 }))),
    scatter(new THREE.SphereGeometry(0.035, 10, 8), candle, tables.map((t) => ({ ...t, y: 267.82 }))),
    scatter(new THREE.CylinderGeometry(0.25, 0.2, 0.46, 12), seat, chairs.map((c) => ({ ...c, y: 267.23 }))),
    scatter(
      new THREE.BoxGeometry(0.46, 0.5, 0.07),
      seat,
      chairs.map((c) => ({ a: c.a + (c.side * 0.25) / c.r, r: c.r, y: 267.72 })),
      // 椅背的薄面沿切向
      (s) => -s.a,
    ),
  );
  rooms.restaurant = restaurant;

  // ---------- 351 m 太空舱 ----------
  const capsule = drum(
    { y: 351, rIn: 4.3, rOut: 7.3, height: 3.2, sill: 0.8, head: 2.6, mullions: 16, floor: "#20242e", wall: "#97a2b3", accent: "#49d6ff" },
    downlight,
    glow,
  );
  const starMap = new THREE.Mesh(
    new THREE.CylinderGeometry(4.32, 4.32, 2.6, 64, 1, true),
    new THREE.MeshStandardMaterial({
      color: "#05070c",
      emissive: "#ffffff",
      emissiveMap: createStarMapTexture(),
      emissiveIntensity: 1.2,
      roughness: 0.4,
    }),
  );
  starMap.position.y = 352.5;
  capsule.add(
    starMap,
    new THREE.Mesh(
      ring(new THREE.RingGeometry(4.7, 4.9, 64), 351.03),
      new THREE.MeshStandardMaterial({ color: "#101216", emissive: "#49d6ff", emissiveIntensity: 1.8 }),
    ),
  );
  rooms.capsule = capsule;

  for (const room of Object.values(rooms)) {
    if (!room) continue;
    room.visible = false;
    group.add(room);
  }

  return {
    group,
    rooms,
    turntable,
    setNight(night) {
      for (const l of lit) l.mat.emissiveIntensity = l.base + l.gain * night;
    },
  };
}
