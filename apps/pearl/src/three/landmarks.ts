import * as THREE from "three";
import osmJson from "../data/osm.json";
import { MeshBuilder } from "./builder";

/**
 * 用 OpenStreetMap 的真实几何搭出来的地面要素：
 * 明珠环与世纪连廊等二层步行连廊、外白渡桥钢桁架、人民英雄纪念塔、陈毅雕像、
 * 东金线轮渡与两座渡口。尺寸取自公开资料（见 README），位置与走向取自 OSM。
 */

type Road = [cls: number, width: number, line: number[]];
/** [0 桥面 | 1 楼梯, 宽度, x, z, 标高(0 地面 / 1 桥面), …] */
type Bridge = [kind: number, width: number, ...flat: number[]];

interface Data {
  roads: Road[];
  bridges: Bridge[];
  ring: { x: number; z: number; r: number };
  monument: { x: number; z: number; ring: number[] };
  statue: [number, number];
  ferry: number[];
  piers: { dongchang: [number, number]; jinling: [number, number] };
  waibaidu: number[];
  museum: { h: number; ring: number[] };
}
const data = osmJson as unknown as Data;

/** 桥面标高：桥下净高不小于 5.7 m */
const DECK = 6.6;

export interface Landmarks {
  group: THREE.Group;
  update(dt: number, elapsed: number): void;
  setNight(night: number): void;
  /** 渡船在东金线上的位置（0 东昌路渡口 → 1 金陵东路渡口）；null 时自行往返 */
  setFerry(t: number | null, position?: THREE.Vector3): void;
}

const color = (hex: string) => new THREE.Color(hex);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const NONE: [number, number] = [0, 0];
const quad = (b: MeshBuilder, p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, c: THREE.Color) =>
  b.quad(p0, p1, p2, p3, NONE, NONE, NONE, NONE, c);
const atY = (p: THREE.Vector3, y: number) => V(p.x, y, p.z);

/** 到最近车行道的净距（米，负数表示压在车道上） */
function roadGap(x: number, z: number): number {
  let best = Infinity;
  for (const [cls, width, line] of data.roads) {
    if (cls > 5) continue;
    const half = width / 2;
    for (let i = 0; i + 3 < line.length; i += 2) {
      const ax = line[i]!;
      const az = line[i + 1]!;
      const dx = line[i + 2]! - ax;
      const dz = line[i + 3]! - az;
      const len2 = dx * dx + dz * dz;
      const t = len2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
      const gap = Math.hypot(x - ax - dx * t, z - az - dz * t) - half;
      if (gap < best) best = gap;
    }
  }
  return best;
}

/** 两点之间的方钢梁 */
function beam(b: MeshBuilder, box: THREE.BufferGeometry, a: THREE.Vector3, c: THREE.Vector3, w: number, d: number, tint: THREE.Color) {
  const dir = c.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) return;
  dir.divideScalar(len);
  const x = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) > 0.99 ? V(1, 0, 0) : UP).normalize();
  const z = new THREE.Vector3().crossVectors(x, dir).normalize();
  const m = new THREE.Matrix4()
    .makeBasis(x, dir, z)
    .scale(V(w, len, d))
    .setPosition(a.clone().add(c).multiplyScalar(0.5));
  b.append(box, m, tint, 1);
}

/** 一块朝向 dir 的招牌 */
function sign(text: string, sub: string, position: THREE.Vector3, dir: THREE.Vector3, w: number, h: number): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#12384f";
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = "#ffd98a";
  ctx.fillRect(0, 0, 1024, 10);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 104px sans-serif";
  ctx.fillText(text.split("").join(" "), 512, 112, 960);
  ctx.font = "38px sans-serif";
  ctx.fillStyle = "#cfe3f2";
  ctx.fillText(sub.toUpperCase(), 512, 168, 960);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
  mesh.position.copy(position);
  mesh.rotation.y = Math.atan2(dir.x, dir.z);
  return mesh;
}

export function createLandmarks(): Landmarks {
  const group = new THREE.Group();
  const steel = new MeshBuilder();
  const deck = new MeshBuilder();
  const glass = new MeshBuilder();
  const led = new MeshBuilder();
  const stone = new MeshBuilder();
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const column = new THREE.CylinderGeometry(1, 1, 1, 20);

  // ---------- 二层步行连廊（明珠环、世纪连廊、东岸绿道）与楼梯 ----------
  const deckTint = color("#b6b3ab");
  const stairTint = color("#a9a69e");
  const underTint = color("#74797d");
  const fasciaTint = color("#9da4a9");
  const pierTint = color("#8b9094");
  const ledTint = color("#e6f3ff");
  for (const [kind, width, ...flat] of data.bridges) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < flat.length; i += 3) pts.push(V(flat[i]!, flat[i + 2]! * DECK, flat[i + 1]!));
    const n = pts.length;
    const unique = n > 3 && pts[0]!.distanceTo(pts[n - 1]!) < 1 ? n - 1 : 0;
    const outerL: THREE.Vector3[] = [];
    const outerR: THREE.Vector3[] = [];
    const left: THREE.Vector3[] = [];
    const right: THREE.Vector3[] = [];
    const inset = Math.min(0.3, width * 0.12);
    for (let i = 0; i < n; i++) {
      const prev = unique ? pts[(i - 1 + unique) % unique]! : pts[Math.max(0, i - 1)]!;
      const next = unique ? pts[(i + 1) % unique]! : pts[Math.min(n - 1, i + 1)]!;
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      const p = pts[i]!;
      outerL.push(V(p.x + (nx * width) / 2, p.y, p.z + (nz * width) / 2));
      outerR.push(V(p.x - (nx * width) / 2, p.y, p.z - (nz * width) / 2));
      // 栏板与灯带往里收一点
      left.push(V(p.x + nx * (width / 2 - inset), p.y, p.z + nz * (width / 2 - inset)));
      right.push(V(p.x - nx * (width / 2 - inset), p.y, p.z - nz * (width / 2 - inset)));
    }
    const depth = kind === 0 ? 1.0 : 0.3;
    for (let i = 0; i + 1 < n; i++) {
      const la = outerL[i]!;
      const lb = outerL[i + 1]!;
      const ra = outerR[i]!;
      const rb = outerR[i + 1]!;
      quad(deck, la, ra, rb, lb, kind === 0 ? deckTint : stairTint);
      if (kind === 0) {
        quad(steel, atY(la, la.y - depth), atY(lb, lb.y - depth), atY(rb, rb.y - depth), atY(ra, ra.y - depth), underTint);
        quad(steel, la, lb, atY(lb, lb.y - depth), atY(la, la.y - depth), fasciaTint);
        quad(steel, ra, rb, atY(rb, rb.y - depth), atY(ra, ra.y - depth), fasciaTint);
      } else {
        // 楼梯两侧的挡墙一直落到地面
        quad(steel, la, lb, atY(lb, 0), atY(la, 0), fasciaTint);
        quad(steel, ra, rb, atY(rb, 0), atY(ra, 0), fasciaTint);
      }
      for (const [oa, ob, ia, ib] of [
        [la, lb, left[i]!, left[i + 1]!],
        [ra, rb, right[i]!, right[i + 1]!],
      ] as const) {
        // 玻璃栏板
        quad(glass, ia, ib, atY(ib, ib.y + 1.1), atY(ia, ia.y + 1.1), color("#ffffff"));
        // 桥面边缘的灯带
        quad(led, atY(oa, oa.y + 0.04), atY(ob, ob.y + 0.04), atY(ib, ib.y + 0.04), atY(ia, ia.y + 0.04), ledTint);
      }
    }
    if (kind !== 0) continue;
    const pillar = (p: THREE.Vector3, radius: number) => {
      const h = p.y - depth;
      if (h < 1 || roadGap(p.x, p.z) < 1.4) return;
      steel.append(column, new THREE.Matrix4().makeScale(radius, h, radius).setPosition(p.x, h / 2, p.z), pierTint, 1);
    };
    if (unique && width > 9.5) {
      // 明珠环：6 根圆形钢柱。整体转一个角度，让柱子都落在车道之外
      let best = 0;
      let bestGap = -Infinity;
      for (let deg = 0; deg < 60; deg++) {
        let worst = Infinity;
        for (let k = 0; k < 6; k++) {
          const a = ((deg + k * 60) * Math.PI) / 180;
          worst = Math.min(worst, roadGap(data.ring.x + Math.cos(a) * data.ring.r, data.ring.z + Math.sin(a) * data.ring.r));
        }
        if (worst > bestGap) {
          bestGap = worst;
          best = deg;
        }
      }
      for (let k = 0; k < 6; k++) {
        const a = ((best + k * 60) * Math.PI) / 180;
        pillar(V(data.ring.x + Math.cos(a) * data.ring.r, DECK, data.ring.z + Math.sin(a) * data.ring.r), 0.9);
      }
    } else {
      let carry = 16;
      let acc = 0;
      for (let i = 0; i + 1 < n; i++) {
        const seg = pts[i]!.distanceTo(pts[i + 1]!);
        while (carry <= acc + seg) {
          pillar(pts[i]!.clone().lerp(pts[i + 1]!, (carry - acc) / seg), width > 8 ? 0.75 : 0.5);
          carry += 32;
        }
        acc += seg;
      }
    }
  }

  // ---------- 外白渡桥：两跨各 52.12 m 的曲弦钢桁架 ----------
  {
    const [ax, az, bx, bz] = data.waibaidu as [number, number, number, number];
    const a = V(ax, 0, az);
    const b = V(bx, 0, bz);
    const len = a.distanceTo(b);
    const u = b.clone().sub(a).normalize();
    const n = V(-u.z, 0, u.x);
    const span = 52.12;
    const total = span * 2;
    const start = (len - total) / 2;
    const width = 18;
    const half = width / 2;
    const deckY = 3.2;
    const ramp = 11;
    const trussTint = color("#8c9499");
    const braceTint = color("#7b8388");
    const asphalt = color("#5a5b5c");
    const walkTint = color("#9d9a92");
    const at = (s: number, y: number, side: number) =>
      a
        .clone()
        .addScaledVector(u, start + s)
        .addScaledVector(n, side)
        .setY(y);
    // 桥面：两端各接一段引道回到地面
    const profile: [number, number][] = [
      [-ramp, 0.06],
      [0, deckY],
      [total, deckY],
      [total + ramp, 0.06],
    ];
    for (let i = 0; i + 1 < profile.length; i++) {
      const [s0, y0] = profile[i]!;
      const [s1, y1] = profile[i + 1]!;
      const road = half - 3.2;
      quad(deck, at(s0, y0, -road), at(s0, y0, road), at(s1, y1, road), at(s1, y1, -road), asphalt);
      for (const side of [-1, 1]) {
        const inner = side * road;
        const outer = side * half;
        quad(deck, at(s0, y0, inner), at(s0, y0, outer), at(s1, y1, outer), at(s1, y1, inner), walkTint);
        // 栏杆
        beam(steel, box, at(s0, y0 + 1.1, outer), at(s1, y1 + 1.1, outer), 0.12, 0.12, trussTint);
        beam(steel, box, at(s0, y0 + 0.55, outer), at(s1, y1 + 0.55, outer), 0.07, 0.07, trussTint);
      }
      // 桥面板的侧面与底面
      quad(steel, at(s0, y0 - 0.7, half), at(s1, y1 - 0.7, half), at(s1, y1 - 0.7, -half), at(s0, y0 - 0.7, -half), underTint);
      for (const side of [-1, 1]) {
        quad(steel, at(s0, y0, side * half), at(s1, y1, side * half), at(s1, y1 - 0.7, side * half), at(s0, y0 - 0.7, side * half), fasciaTint);
      }
    }
    const panels = 8;
    const panel = span / panels;
    const rise = 8.8;
    const plane = half - 0.45;
    for (let k = 0; k < 2; k++) {
      const s0 = k * span;
      const top = (i: number) => deckY + rise * (1 - Math.pow(Math.abs((2 * i) / panels - 1), 2.4));
      for (const side of [-1, 1]) {
        const x = side * plane;
        beam(steel, box, at(s0, deckY, x), at(s0 + span, deckY, x), 0.55, 0.55, trussTint);
        for (let i = 0; i < panels; i++) {
          beam(steel, box, at(s0 + i * panel, top(i), x), at(s0 + (i + 1) * panel, top(i + 1), x), 0.55, 0.55, trussTint);
        }
        for (let i = 1; i < panels; i++) {
          const s = s0 + i * panel;
          beam(steel, box, at(s, deckY, x), at(s, top(i), x), 0.3, 0.3, trussTint);
          // 斜腹杆：上弦节点斜向下弦，越靠近跨中越低
          const toward = i < panels / 2 ? i + 1 : i > panels / 2 ? i - 1 : 0;
          if (toward) beam(steel, box, at(s, top(i), x), at(s0 + toward * panel, deckY, x), 0.26, 0.26, braceTint);
          else {
            beam(steel, box, at(s, top(i), x), at(s - panel, deckY, x), 0.26, 0.26, braceTint);
            beam(steel, box, at(s, top(i), x), at(s + panel, deckY, x), 0.26, 0.26, braceTint);
          }
        }
      }
      // 两片桁架之间的上平联
      for (let i = 1; i < panels; i++) {
        const s = s0 + i * panel;
        beam(steel, box, at(s, top(i), -plane), at(s, top(i), plane), 0.3, 0.3, trussTint);
        if (i < panels - 1) {
          const s2 = s + panel;
          beam(steel, box, at(s, top(i), -plane), at(s2, top(i + 1), plane), 0.16, 0.16, braceTint);
          beam(steel, box, at(s, top(i), plane), at(s2, top(i + 1), -plane), 0.16, 0.16, braceTint);
        }
      }
    }
    // 河心的桥墩
    steel.append(box, new THREE.Matrix4().makeRotationY(Math.atan2(-u.z, u.x)).scale(V(width + 3, deckY + 1.2, 2.6)).setPosition(at(span, (deckY - 1.2) / 2, 0)), pierTint, 1);
  }

  // ---------- 人民英雄纪念塔：三根 60 m 花岗岩塔体 ----------
  {
    const { x, z } = data.monument;
    const base = color("#8f8b83");
    const granite = color("#c2b9a9");
    stone.append(new THREE.CylinderGeometry(17, 18, 1.2, 48), new THREE.Matrix4().makeTranslation(x, 0.6, z), base, 1);
    stone.append(new THREE.CylinderGeometry(11, 11.8, 1.0, 48), new THREE.Matrix4().makeTranslation(x, 1.7, z), base, 1);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3 + Math.PI / 6;
      const dir = V(Math.cos(a), 0, Math.sin(a));
      const tan = V(-dir.z, 0, dir.x);
      const foot = V(x, 2.2, z).addScaledVector(dir, 6.4);
      const head = V(x, 60, z).addScaledVector(dir, 1.3);
      const corner = (c: THREE.Vector3, w: number, d: number, sw: number, sd: number) =>
        c
          .clone()
          .addScaledVector(tan, (sw * w) / 2)
          .addScaledVector(dir, (sd * d) / 2);
      const lo = [corner(foot, 3.0, 4.4, -1, -1), corner(foot, 3.0, 4.4, 1, -1), corner(foot, 3.0, 4.4, 1, 1), corner(foot, 3.0, 4.4, -1, 1)];
      const hi = [corner(head, 1.3, 1.9, -1, -1), corner(head, 1.3, 1.9, 1, -1), corner(head, 1.3, 1.9, 1, 1), corner(head, 1.3, 1.9, -1, 1)];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        quad(stone, lo[i]!, lo[j]!, hi[j]!, hi[i]!, granite);
      }
      quad(stone, hi[0]!, hi[1]!, hi[2]!, hi[3]!, granite);
    }
  }

  // ---------- 陈毅雕像 ----------
  {
    const [x, z] = data.statue;
    const bronze = color("#6c5b43");
    stone.box(x, z, 2.6, 2.6, 3.4, 0, color("#70423b"));
    stone.box(x, z, 1.5, 0.85, 2.7, 0, bronze, 3.4);
    stone.box(x, z, 1.6, 0.95, 1.9, 0, bronze, 6.1);
    for (const side of [-1, 1]) stone.box(x + side * 0.98, z, 0.36, 0.4, 1.75, 0, bronze, 6.2);
    stone.append(new THREE.SphereGeometry(0.43, 16, 12), new THREE.Matrix4().makeTranslation(x, 8.5, z), bronze, 1);
  }

  // ---------- 渡口 ----------
  const signs: THREE.MeshBasicMaterial[] = [];
  const ferryPts = Array.from({ length: data.ferry.length / 2 }, (_, i) => V(data.ferry[i * 2]!, 0, data.ferry[i * 2 + 1]!));
  const count = ferryPts.length;
  const piers: [string, string, [number, number], THREE.Vector3][] = [
    ["东昌路渡口", "Dongchang Road Ferry", data.piers.dongchang, ferryPts[1]!.clone().sub(ferryPts[0]!).normalize()],
    ["金陵东路渡口", "East Jinling Road Ferry", data.piers.jinling, ferryPts[count - 2]!.clone().sub(ferryPts[count - 1]!).normalize()],
  ];
  const pontoonTint = color("#8e959a");
  const hallTint = color("#d9dde0");
  const hallGlass = color("#27394a");
  for (const [name, en, [px, pz], river] of piers) {
    const rot = Math.atan2(-river.z, river.x);
    const p = V(px, 0, pz);
    // 浮码头：OSM 的渡口节点就在浮码头上
    deck.box(px, pz, 36, 9, 1.7, rot, pontoonTint, -0.3);
    for (const side of [-1, 1]) {
      const bollard = p.clone().add(V(-river.z, 0, river.x).multiplyScalar(side * 16));
      steel.append(column, new THREE.Matrix4().makeScale(0.35, 1.1, 0.35).setPosition(bollard.x, 1.9, bollard.z), color("#3c444b"), 1);
    }
    // 栈桥接到岸上
    const gangway = p.clone().addScaledVector(river, -10.5);
    deck.box(gangway.x, gangway.z, 4.2, 12, 0.35, rot, deckTint, 1.0);
    // 候船楼
    const hall = p.clone().addScaledVector(river, -27);
    deck.box(hall.x, hall.z, 26, 11, 6.4, rot, hallTint);
    deck.box(hall.x, hall.z, 26.1, 11.1, 1.6, rot, hallGlass, 2.6);
    deck.box(hall.x, hall.z, 32, 17, 0.45, rot, pontoonTint, 6.4);
    for (const side of [-1, 1]) {
      const post = hall.clone().addScaledVector(river, 7.4).addScaledVector(V(-river.z, 0, river.x), side * 14);
      steel.append(column, new THREE.Matrix4().makeScale(0.3, 6.4, 0.3).setPosition(post.x, 3.2, post.z), pierTint, 1);
    }
    for (const face of [1, -1]) {
      const plate = sign(name, en, hall.clone().addScaledVector(river, face * 8.56).setY(5.5), river.clone().multiplyScalar(face), 13, 2.4);
      signs.push(plate.material as THREE.MeshBasicMaterial);
      group.add(plate);
    }
  }

  // ---------- 渡船：两层船舱，上层全景天窗 ----------
  const hull = new MeshBuilder();
  const cabin = new MeshBuilder();
  const skylight = new MeshBuilder();
  const white = color("#eef1f2");
  const stripe = color("#2f7d5b");
  const roofTint = color("#dfe4e7");
  hull.box(0, 0, 8.6, 30, 2.1, 0, white, -0.5);
  hull.box(0, 15.6, 6.2, 2.6, 2.1, 0, white, -0.5);
  hull.box(0, 0, 8.7, 30.1, 0.45, 0, stripe, 0.9);
  cabin.box(0, -0.6, 7.4, 24, 2.7, 0, white, 1.6);
  cabin.box(0, 0, 8.2, 27, 0.3, 0, roofTint, 4.3);
  cabin.box(0, -0.6, 7.4, 22, 0.25, 0, roofTint, 7.0);
  for (const sx of [-1, 1]) {
    for (const sz of [-10, -3.4, 3.4, 10]) {
      cabin.box(sx * 3.5, sz - 0.6, 0.16, 0.16, 2.45, 0, roofTint, 4.55);
    }
    cabin.box(sx * 4.05, 0, 0.08, 27, 1.0, 0, roofTint, 4.6);
  }
  for (let i = 0; i < 12; i++) {
    const a0 = (Math.PI * i) / 12;
    const a1 = (Math.PI * (i + 1)) / 12;
    quad(
      skylight,
      V(Math.cos(a0) * 3.3, 7.2 + Math.sin(a0) * 1.5, -11.6),
      V(Math.cos(a1) * 3.3, 7.2 + Math.sin(a1) * 1.5, -11.6),
      V(Math.cos(a1) * 3.3, 7.2 + Math.sin(a1) * 1.5, 10.4),
      V(Math.cos(a0) * 3.3, 7.2 + Math.sin(a0) * 1.5, 10.4),
      color("#ffffff"),
    );
  }
  const boatGlow = new THREE.MeshStandardMaterial({ color: "#1c2730", roughness: 0.3, metalness: 0.3, emissive: "#ffd28a", emissiveIntensity: 0 });
  const windows = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.15, 23.2).translate(0, 3.05, -0.6), boatGlow);
  const boat = new THREE.Group();
  boat.add(
    new THREE.Mesh(hull.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 })),
    new THREE.Mesh(cabin.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 })),
    windows,
    new THREE.Mesh(skylight.build(), new THREE.MeshStandardMaterial({ color: "#bfe0f2", transparent: true, opacity: 0.4, roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false })),
  );
  group.add(boat);

  // ---------- 浦东美术馆：白色体量 + 临江「镜厅」 ----------
  const museumGlassMat = new THREE.MeshStandardMaterial({
    color: "#b9d6e8",
    transparent: true,
    opacity: 0.42,
    roughness: 0.06,
    metalness: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const museumGlowMat = new THREE.MeshStandardMaterial({ color: "#20262c", roughness: 0.6, emissive: "#ffe7c2", emissiveIntensity: 0 });
  {
    const ring = data.museum.ring;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < ring.length; i += 2) pts.push(V(ring[i]!, 0, ring[i + 1]!));
    const h = data.museum.h;
    const cx = pts.reduce((sum, p) => sum + p.x, 0) / pts.length;
    const cz = pts.reduce((sum, p) => sum + p.z, 0) / pts.length;
    const walls = new MeshBuilder();
    const white = color("#eceef0");
    // 朝江（西）一侧最长的那条边，镜厅就贴在这一面
    let hall: { a: THREE.Vector3; b: THREE.Vector3; n: THREE.Vector3 } | null = null;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 1) continue;
      // 这条边的外法线
      let nx = -dz / len;
      let nz = dx / len;
      let flipped = false;
      if (nx * ((a.x + b.x) / 2 - cx) + nz * ((a.z + b.z) / 2 - cz) < 0) {
        nx = -nx;
        nz = -nz;
        flipped = true;
      }
      // 墙面四边形从外侧看为逆时针
      if (flipped) quad(walls, b, a, atY(a, h), atY(b, h), white);
      else quad(walls, a, b, atY(b, h), atY(a, h), white);
      if (len > 30 && (!hall || nx < hall.n.x)) hall = { a, b, n: V(nx, 0, nz) };
    }
    const roof = new THREE.Mesh(
      new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)))).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: "#dcdfe1", roughness: 0.92, metalness: 0 }),
    );
    roof.position.y = h;
    group.add(new THREE.Mesh(walls.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 })), roof);
    if (hall) {
      const dir = hall.b.clone().sub(hall.a);
      const len = dir.length();
      const mid = hall.a.clone().add(hall.b).multiplyScalar(0.5);
      const depth = 7;
      const height = 13.5;
      const length = len * 0.82;
      const center = mid.clone().addScaledVector(hall.n, depth / 2 + 0.15);
      const ry = Math.atan2(-hall.n.z, hall.n.x);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(depth, height, length), museumGlassMat);
      glass.position.set(center.x, 1.2 + height / 2, center.z);
      glass.rotation.y = ry;
      const glow = new THREE.Mesh(new THREE.BoxGeometry(depth - 1.2, height - 1.2, length - 1.6), museumGlowMat);
      glow.position.copy(glass.position);
      glow.rotation.y = ry;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(depth + 1.2, 0.7, length + 1.6),
        new THREE.MeshStandardMaterial({ color: "#eceef0", roughness: 0.88, metalness: 0.02 }),
      );
      slab.position.set(center.x, 1.2 + height + 0.35, center.z);
      slab.rotation.y = ry;
      group.add(glow, glass, slab);
    }
  }

  // ---------- 材质 ----------
  const steelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5, side: THREE.DoubleSide, emissive: "#ffd9a8", emissiveIntensity: 0 });
  const deckMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05, side: THREE.DoubleSide });
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide, emissive: "#ffe2b8", emissiveIntensity: 0 });
  const glassMat = new THREE.MeshStandardMaterial({ color: "#cfe3ee", transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false });
  const ledMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  group.add(
    new THREE.Mesh(steel.build(), steelMat),
    new THREE.Mesh(deck.build(), deckMat),
    new THREE.Mesh(stone.build(), stoneMat),
    new THREE.Mesh(glass.build(), glassMat),
    new THREE.Mesh(led.build(), ledMat),
  );
  box.dispose();
  column.dispose();

  // ---------- 渡船往返 ----------
  const curve = new THREE.CatmullRomCurve3(ferryPts, false, "centripetal");
  curve.arcLengthDivisions = 400;
  const CROSS = 85;
  const WAIT = 24;
  const ease = (t: number) => t * t * (3 - 2 * t);
  const at = new THREE.Vector3();
  const along = new THREE.Vector3();
  let driven: number | null = null;
  let clock = WAIT + CROSS * 0.45;

  return {
    group,
    update(dt, elapsed) {
      let t: number;
      if (driven !== null) t = driven;
      else {
        clock = (clock + dt) % (2 * (CROSS + WAIT));
        t =
          clock < WAIT
            ? 0
            : clock < WAIT + CROSS
              ? ease((clock - WAIT) / CROSS)
              : clock < 2 * WAIT + CROSS
                ? 1
                : 1 - ease((clock - 2 * WAIT - CROSS) / CROSS);
      }
      // 渡船停在浮码头外侧的江面上，不压上码头
      curve.getPointAt(0.035 + 0.93 * t, at);
      curve.getTangentAt(0.035 + 0.93 * t, along);
      boat.position.set(at.x, 0.25 + Math.sin(elapsed * 0.9) * 0.1, at.z);
      boat.rotation.y = Math.atan2(along.x, along.z);
    },
    setNight(n) {
      steelMat.emissiveIntensity = n * 0.3;
      stoneMat.emissiveIntensity = n * 0.42;
      boatGlow.emissiveIntensity = n * 2.3;
      museumGlowMat.emissiveIntensity = n * 1.5;
      ledMat.color.setScalar(0.5 + 2.2 * n);
      for (const m of signs) m.color.setScalar(0.9 + 0.5 * n);
    },
    setFerry(t, position) {
      if (position && t !== null) curve.getPointAt(0.035 + 0.93 * t, position);
      driven = t;
    },
  };
}
