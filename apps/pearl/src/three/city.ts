import * as THREE from "three";
import osmJson from "../data/osm.json";
import { MeshBuilder } from "./builder";
import { createFacades, FACADE_TINTS, ROOF_TINTS, type Facade } from "./facades";
import { FlatBuilder, inside, signedArea } from "./flat";
import { centroid, extrude, roofPlant, scaleRing } from "./footprints";
import { mulberry32, pick } from "./random";
import { createDotTexture, createGroundTexture, createNoiseTexture, createWaterNormal } from "./textures";

/**
 * 城区：建筑轮廓、道路、绿地和水面都来自 OpenStreetMap（见 scripts/build-osm.mjs），
 * 以东方明珠为原点；轮廓范围以外用程序生成的楼群补足远景。
 */
type Building = [kind: number, height: number, min: number, ring: number[], crown?: number];
type Road = [cls: number, width: number, line: number[]];
type Area = [kind: number, ring: number[]];

interface Osm {
  buildings: Building[];
  roads: Road[];
  green: Area[];
  water: Area[];
  riverLine: number[];
}

const osm = osmJson as unknown as Osm;

export interface City {
  group: THREE.Group;
  buildings: THREE.Group;
  update(dt: number, elapsed: number): void;
  setNight(night: number): void;
}

const color = (hex: string) => new THREE.Color(hex);
/** 道路等级 → 路面颜色：0 快速路 … 4 支路，5 内部通道，6 步行街，7 步道 */
const ROAD_COLORS = ["#4c4c4d", "#515152", "#565657", "#5c5c5d", "#656566", "#737374", "#b7b1a6", "#a9a59c"].map(color);
/** 绿地类型 → 颜色：0 公园，1 草地，2 林地，3 步行广场 */
const GREEN_COLORS = ["#66885a", "#78965f", "#50744a", "#b9b4aa"].map(color);
/** 各立面类型夜里的窗灯强度 */
const NIGHT_GLOW = [0.8, 0.62, 0.6, 0.38, 0.25, 1.0, 0.5, 0.8];

export function createCity(): City {
  const group = new THREE.Group();
  const buildings = new THREE.Group();
  group.add(buildings);
  const rnd = mulberry32(19940501);
  const facades = createFacades();

  // ---------- 真实数据的覆盖范围 ----------
  const data = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const [, , , ring] of osm.buildings) {
    for (let i = 0; i < ring.length; i += 2) {
      data.minX = Math.min(data.minX, ring[i]!);
      data.maxX = Math.max(data.maxX, ring[i]!);
      data.minZ = Math.min(data.minZ, ring[i + 1]!);
      data.maxZ = Math.max(data.maxZ, ring[i + 1]!);
    }
  }

  // ---------- 水域栅格（16 m 一格）：远处楼群和行道树避开河道 ----------
  const CELL = 16;
  const HALF = 6400;
  const N = (HALF * 2) / CELL;
  const waterMask = new Uint8Array(N * N);
  const rasterize = (ring: number[]) => {
    const n = ring.length / 2;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < n; i++) {
      z0 = Math.min(z0, ring[i * 2 + 1]!);
      z1 = Math.max(z1, ring[i * 2 + 1]!);
    }
    const r0 = Math.max(0, Math.floor((z0 + HALF) / CELL));
    const r1 = Math.min(N - 1, Math.ceil((z1 + HALF) / CELL));
    const xs: number[] = [];
    for (let r = r0; r <= r1; r++) {
      const z = (r + 0.5) * CELL - HALF;
      xs.length = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const zi = ring[i * 2 + 1]!;
        const zj = ring[j * 2 + 1]!;
        if (zi > z !== zj > z) xs.push(ring[i * 2]! + ((z - zi) / (zj - zi)) * (ring[j * 2]! - ring[i * 2]!));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil((xs[k]! + HALF) / CELL - 0.5));
        const b = Math.min(N - 1, Math.floor((xs[k + 1]! + HALF) / CELL - 0.5));
        for (let c = a; c <= b; c++) waterMask[r * N + c] = 1;
      }
    }
  };
  for (const [kind, ring] of osm.water) if (kind === 0) rasterize(ring);
  /** 是否在水里或紧贴水边 */
  const inWater = (x: number, z: number): boolean => {
    const c = Math.floor((x + HALF) / CELL);
    const r = Math.floor((z + HALF) / CELL);
    if (c < 1 || r < 1 || c >= N - 1 || r >= N - 1) return false;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (waterMask[(r + dr) * N + c + dc]) return true;
    return false;
  };

  // ---------- 地面 ----------
  const decal = (extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      ...extra,
    });
  const paving = createNoiseTexture(11, 0.86, 0.14, 0.06);
  const FAR = 30000;
  paving.repeat.set(FAR / 24, FAR / 24);
  const groundMat = new THREE.MeshStandardMaterial({ color: "#8a8781", map: paving, roughness: 0.96, metalness: 0, emissive: "#a87850", emissiveIntensity: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(FAR, FAR).rotateX(-Math.PI / 2), groundMat);
  ground.renderOrder = -30;
  group.add(ground);

  // 真实数据范围以外：街区贴图铺底，边缘渐隐，接回素色地面
  const TILE = 20000;
  const fade = document.createElement("canvas");
  fade.width = fade.height = 1024;
  const fadeCtx = fade.getContext("2d")!;
  fadeCtx.fillStyle = "#fff";
  fadeCtx.fillRect(0, 0, 1024, 1024);
  fadeCtx.filter = "blur(7px)";
  fadeCtx.fillStyle = "#000";
  const toPx = (v: number) => ((v + TILE / 2) / TILE) * 1024;
  fadeCtx.fillRect(toPx(data.minX), toPx(data.minZ), toPx(data.maxX) - toPx(data.minX), toPx(data.maxZ) - toPx(data.minZ));
  const blocks = createGroundTexture();
  blocks.repeat.set(TILE / 400, TILE / 400);
  const outskirts = new THREE.Mesh(
    new THREE.PlaneGeometry(TILE, TILE).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: blocks,
      alphaMap: new THREE.CanvasTexture(fade),
      transparent: true,
      roughness: 1,
      metalness: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  outskirts.position.y = 0.01;
  outskirts.renderOrder = -29;
  group.add(outskirts);

  const greens = new FlatBuilder();
  greens.uvScale = 1 / 36;
  for (const [kind, ring] of osm.green) greens.polygon(ring, 0.03, GREEN_COLORS[kind] ?? GREEN_COLORS[0]!);
  const greenMesh = new THREE.Mesh(greens.build(), decal({ map: createNoiseTexture(23, 0.74, 0.26, 0.1), roughness: 1 }));
  greenMesh.renderOrder = -28;
  group.add(greenMesh);

  const waters = new FlatBuilder();
  waters.uvScale = 1 / 190;
  const white = color("#ffffff");
  for (const [kind, ring] of osm.water) waters.polygon(ring, kind === 0 ? 0.02 : 0.035, white);
  const waterNormal = createWaterNormal();
  const waterDay = color("#5c6c64");
  const waterNight = color("#0d1524");
  const waterMat = decal({
    color: waterDay.clone(),
    roughness: 0.2,
    metalness: 0.5,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
  });
  const waterMesh = new THREE.Mesh(waters.build(), waterMat);
  waterMesh.renderOrder = -27;
  group.add(waterMesh);

  const roads = new FlatBuilder();
  roads.uvScale = 1 / 9;
  const marks = new FlatBuilder();
  const chalk = color("#bdb9ad");
  for (const [cls, width, line] of osm.roads) {
    roads.ribbon(line, width, 0.05, ROAD_COLORS[cls] ?? ROAD_COLORS[4]!);
    if (cls <= 3) marks.dashes(line, 6, 9, 0.28, 0.07, chalk);
  }
  const roadMat = decal({ map: createNoiseTexture(37, 0.84, 0.16, 0.08), roughness: 0.92, emissive: "#ffb060", emissiveIntensity: 0 });
  const roadMesh = new THREE.Mesh(roads.build(), roadMat);
  roadMesh.renderOrder = -26;
  const markMesh = new THREE.Mesh(marks.build(), decal({ roughness: 0.8 }));
  markMesh.renderOrder = -25;
  group.add(roadMesh, markMesh);

  // ---------- 楼体 ----------
  const walls = facades.map(() => new MeshBuilder());
  const roofs = new FlatBuilder();
  roofs.uvScale = 1 / 16;
  const plant = new MeshBuilder();
  // 外滩几座历史建筑的屋顶：铜顶（夜里泛绿光）与石材顶（夜里泛暖光）
  const copper = new MeshBuilder();
  const crownStone = new MeshBuilder();
  /** 轮廓自 y0 收到 y1：k = 1 是直壁，k → 0 是尖顶 */
  const taper = (b: MeshBuilder, ring: number[], y0: number, y1: number, k: number, tint: THREE.Color) => {
    const n = ring.length / 2;
    const [cx, cz] = centroid(ring);
    const reversed = signedArea(ring) > 0;
    for (let i = 0; i < n; i++) {
      const a = reversed ? n - 1 - i : i;
      const c = reversed ? (n - 2 - i + n) % n : (i + 1) % n;
      const ax = ring[a * 2]!;
      const az = ring[a * 2 + 1]!;
      const bx = ring[c * 2]!;
      const bz = ring[c * 2 + 1]!;
      b.quad(
        new THREE.Vector3(ax, y0, az),
        new THREE.Vector3(bx, y0, bz),
        new THREE.Vector3(cx + (bx - cx) * k, y1, cz + (bz - cz) * k),
        new THREE.Vector3(cx + (ax - cx) * k, y1, cz + (az - cz) * k),
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        tint,
      );
    }
  };
  const beaconTops: number[] = [];
  const shade = (hex: string) => color(hex).multiplyScalar(0.9 + rnd() * 0.2);
  const addBuilding = (kind: number, ring: number[], min: number, height: number, crown = 0) => {
    const facade = facades[kind]!;
    const wallTint = shade(pick(rnd, FACADE_TINTS[kind]!));
    const roofTint = shade(pick(rnd, ROOF_TINTS[kind]!));
    // 上海大厦：主体矮一截，上面两级退台
    let body = crown === 4 ? height - 18 : height;
    extrude(walls[kind]!, ring, min, body, wallTint, facade, rnd());
    roofs.polygon(ring, body, roofTint);
    const area = Math.abs(signedArea(ring));
    if (crown) {
      const [cx, cz] = centroid(ring);
      const stone = facades[6]!;
      if (crown === 1) {
        // 和平饭店：屋顶的绿色铜金字塔
        taper(copper, scaleRing(ring, 0.36), height, height + 20, 0.02, color("#4f7f68"));
      } else if (crown === 2) {
        // 江海关大楼：钟楼
        const tower = [cx - 6.5, cz - 6.5, cx - 6.5, cz + 6.5, cx + 6.5, cz + 6.5, cx + 6.5, cz - 6.5];
        extrude(walls[6]!, tower, height, height + 27, wallTint, stone, 0.3);
        roofs.polygon(tower, height + 27, roofTint);
        taper(crownStone, tower, height + 27, height + 32, 0.06, wallTint);
      } else if (crown === 3) {
        // 汇丰银行大楼旧址：穹顶
        const drum = scaleRing(ring, 0.45);
        extrude(walls[6]!, drum, height, height + 5, wallTint, stone, 0.6);
        roofs.polygon(drum, height + 5, roofTint);
        crownStone.append(
          new THREE.SphereGeometry(9, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.Matrix4().makeTranslation(cx, height + 5, cz),
          color("#8f9496"),
          1,
        );
      } else if (crown === 4) {
        // 上海大厦：自下而上逐级收进
        for (const k of [0.74, 0.5]) {
          const step = scaleRing(ring, k);
          extrude(walls[kind]!, step, body, body + 9, wallTint, facade, 0.5);
          roofs.polygon(step, body + 9, roofTint);
          body += 9;
        }
      } else {
        // 中国银行大楼：低矮的攒尖顶
        taper(crownStone, scaleRing(ring, 0.72), height, height + 6, 0.08, wallTint);
      }
    } else if ((kind === 0 || kind === 1) && height > 70) {
      // 高楼顶部的设备层：收进一圈的塔冠
      const top = scaleRing(ring, 0.58);
      const crown = 5 + rnd() * 5;
      extrude(walls[kind]!, top, height, height + crown, wallTint.clone().multiplyScalar(0.72), facade, rnd());
      roofs.polygon(top, height + crown, roofTint);
      roofPlant(plant, top, height + crown, roofTint.clone().multiplyScalar(0.8), rnd, 1);
    } else if (area > 300 && height > 11) {
      roofPlant(plant, ring, height, roofTint.clone().multiplyScalar(0.82), rnd, 1 + Math.floor(rnd() * 2.4));
    }
    if (height > 120) {
      const [cx, cz] = centroid(ring);
      beaconTops.push(cx, height + 4, cz);
    }
  };
  for (const [kind, height, min, ring, crown] of osm.buildings) addBuilding(kind, ring, min, height, crown ?? 0);

  // 真实数据范围以外：程序生成的楼群
  const inData = (x: number, z: number, margin: number) =>
    x > data.minX - margin && x < data.maxX + margin && z > data.minZ - margin && z < data.maxZ + margin;
  const box = (x: number, z: number, w: number, d: number, rot: number): number[] => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const corner = (lx: number, lz: number) => [x + lx * c + lz * s, z - lx * s + lz * c];
    return [...corner(-w / 2, -d / 2), ...corner(-w / 2, d / 2), ...corner(w / 2, d / 2), ...corner(w / 2, -d / 2)];
  };
  const scatter = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    step: number,
    p: number,
    hMin: number,
    hMax: number,
    tall: number,
    tallAdd: number,
    rot: (x: number, z: number) => number,
  ) => {
    for (let gx = x0; gx < x1; gx += step) {
      for (let gz = z0; gz < z1; gz += step) {
        if (rnd() > p) continue;
        const x = gx + (rnd() - 0.5) * step * 0.6;
        const z = gz + (rnd() - 0.5) * step * 0.6;
        if (inData(x, z, 45) || inWater(x, z)) continue;
        const w = 26 + rnd() * 34;
        const d = 18 + rnd() * 26;
        let h = hMin + (hMax - hMin) * Math.pow(rnd(), 1.7);
        if (rnd() < tall) h += tallAdd * (0.45 + rnd() * 0.55);
        const roll = rnd();
        let kind = roll < 0.42 ? 2 : roll < 0.6 ? 1 : roll < 0.78 ? 3 : roll < 0.86 ? 4 : 0;
        if (kind === 3 && h > 14) h = 8 + rnd() * 5;
        if (kind === 0 && h < 42) kind = 1;
        if (kind === 2 && h < 12) h = 15 + rnd() * 6;
        addBuilding(kind, box(x, z, w, d, rot(x, z)), 0, h);
      }
    }
  };
  // 浦东：街道随江岸和世纪大道偏转
  scatter(-400, 6200, -600, 6200, 90, 0.8, 15, 80, 0.06, 110, (x, z) => (rnd() < 0.34 ? Math.PI / 2 : 0) - 0.3 + 0.15 * Math.sin(z * 0.008));
  // 浦西：老城区
  scatter(-6200, -400, -4200, 6200, 90, 0.82, 10, 62, 0.04, 110, () => (rnd() < 0.3 ? Math.PI / 2 : 0) + 0.05);
  // 浦西北岸
  scatter(-6200, 6200, -6200, -600, 96, 0.76, 14, 66, 0.05, 110, () => (rnd() < 0.3 ? Math.PI / 2 : 0) + 0.05);

  const wallMaterials = facades.map(
    (f: Facade) =>
      new THREE.MeshStandardMaterial({
        map: f.map,
        emissiveMap: f.emissive,
        emissive: 0xffffff,
        emissiveIntensity: 0,
        roughnessMap: f.orm,
        metalnessMap: f.orm,
        roughness: 1,
        metalness: 1,
        normalMap: f.normal,
        normalScale: new THREE.Vector2(0.25, 0.25),
        vertexColors: true,
      }),
  );
  walls.forEach((builder, kind) => {
    buildings.add(new THREE.Mesh(builder.build(), wallMaterials[kind]!));
  });
  const copperMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, emissive: "#3f9a70", emissiveIntensity: 0 });
  const crownMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05, emissive: "#c98f52", emissiveIntensity: 0 });
  buildings.add(
    new THREE.Mesh(roofs.build(), new THREE.MeshStandardMaterial({ vertexColors: true, map: createNoiseTexture(53, 0.78, 0.22, 0.08), roughness: 0.92, metalness: 0.05 })),
    new THREE.Mesh(plant.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.2 })),
    new THREE.Mesh(copper.build(), copperMat),
    new THREE.Mesh(crownStone.build(), crownMat),
  );

  // ---------- 树 ----------
  const spots: number[] = [];
  const treeSpots = (ring: number[], count: number) => {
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
    for (let i = 0; i < count; i++) {
      const x = minX + rnd() * (maxX - minX);
      const z = minZ + rnd() * (maxZ - minZ);
      if (inside([x, z], ring) && !inWater(x, z)) spots.push(x, z, 2.4 + rnd() * 2.4);
    }
  };
  for (const [kind, ring] of osm.green) {
    if (kind === 3) continue;
    treeSpots(ring, Math.min(240, Math.floor(Math.abs(signedArea(ring)) / 95)));
  }
  /** 沿折线每隔 step 米回调一次 */
  const walk = (line: number[], step: number, fn: (x: number, z: number, ux: number, uz: number) => void) => {
    let carry = step / 2;
    for (let i = 0; i + 1 < line.length / 2; i++) {
      const ax = line[i * 2]!;
      const az = line[i * 2 + 1]!;
      const dx = line[i * 2 + 2]! - ax;
      const dz = line[i * 2 + 3]! - az;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      for (let s = carry; s < len; s += step) fn(ax + (dx / len) * s, az + (dz / len) * s, dx / len, dz / len);
      carry = (carry + Math.ceil((len - carry) / step) * step) % step;
    }
  };
  const lampPos: number[] = [];
  const headPos: number[] = [];
  const tailPos: number[] = [];
  for (const [cls, width, line] of osm.roads) {
    if (cls > 4) continue;
    // 行道树：支路和次干道两侧
    if (cls >= 3) {
      walk(line, 15, (x, z, ux, uz) => {
        if (Math.hypot(x, z) > 1900) return;
        for (const side of [-1, 1]) {
          if (rnd() > 0.5) continue;
          const tx = x - uz * side * (width / 2 + 2.6);
          const tz = z + ux * side * (width / 2 + 2.6);
          if (!inWater(tx, tz)) spots.push(tx, tz, 2 + rnd() * 1.8);
        }
      });
    }
    // 路灯
    walk(line, 38, (x, z, ux, uz) => {
      if (Math.hypot(x, z) > 2200) return;
      for (const side of [-1, 1]) lampPos.push(x - uz * side * (width / 2 - 0.8), 8.5, z + ux * side * (width / 2 - 0.8));
    });
    // 夜里的车灯：主干道双向各一串
    if (cls <= 3) {
      walk(line, 21, (x, z, ux, uz) => {
        if (Math.hypot(x, z) > 1700 || rnd() > 0.55) return;
        const off = width * 0.23;
        headPos.push(x - uz * off, 0.9, z + ux * off);
        tailPos.push(x + uz * off, 0.9, z - ux * off);
      });
    }
  }
  const treeCount = Math.min(spots.length / 3, 14000);
  const crowns = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true }),
    treeCount,
  );
  const leaves = ["#3c5d37", "#496a3b", "#34543a", "#55753e", "#3f623e", "#5d7a45"].map(color);
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const q = new THREE.Quaternion();
  for (let i = 0; i < treeCount; i++) {
    const r = spots[i * 3 + 2]!;
    m4.compose(pos.set(spots[i * 3]!, 2.2 + r * 0.8, spots[i * 3 + 1]!), q.identity(), scale.set(r, r * 0.82, r));
    crowns.setMatrixAt(i, m4);
    crowns.setColorAt(i, pick(rnd, leaves));
  }
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  crowns.computeBoundingSphere();
  group.add(crowns);

  // ---------- 灯光 ----------
  const dot = createDotTexture();
  const points = (positions: number[], hex: string, size: number) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: hex,
      map: dot,
      size,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return new THREE.Points(geometry, material);
  };
  const lamps = points(lampPos, "#ffd9a0", 4.6);
  const heads = points(headPos, "#fff3da", 2.2);
  const tails = points(tailPos, "#ff3a2a", 2.0);
  const beacons = points(beaconTops, "#ff3b30", 5.5);
  buildings.add(beacons);
  group.add(lamps, heads, tails);

  // ---------- 游船：沿黄浦江中心线行驶 ----------
  const curve = new THREE.CatmullRomCurve3(
    Array.from({ length: osm.riverLine.length / 2 }, (_, i) => new THREE.Vector3(osm.riverLine[i * 2]!, 0, osm.riverLine[i * 2 + 1]!)),
    false,
    "centripetal",
  );
  curve.arcLengthDivisions = 1200;
  const riverLength = curve.getLength();
  let home = 0;
  let nearest = Infinity;
  for (let i = 0; i <= 600; i++) {
    const p = curve.getPointAt(i / 600);
    const d = Math.hypot(p.x, p.z);
    if (d < nearest) {
      nearest = d;
      home = i / 600;
    }
  }
  const span = 2600 / riverLength;
  const hullMat = new THREE.MeshStandardMaterial({ color: "#f1f3f4", roughness: 0.6 });
  const deckMat = new THREE.MeshStandardMaterial({ color: "#d9dee2", roughness: 0.7 });
  const boatGlow = new THREE.MeshStandardMaterial({ color: "#20242a", emissive: "#ffd28a", emissiveIntensity: 0 });
  const hullGeo = new THREE.BoxGeometry(9, 2.6, 36);
  const cabinGeo = new THREE.BoxGeometry(7, 3, 24);
  const topGeo = new THREE.BoxGeometry(5.4, 2.4, 14);
  const glowGeo = new THREE.BoxGeometry(7.2, 0.7, 24.2);
  const boats = Array.from({ length: 9 }, (_, i) => {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.position.y = 0.6;
    const cabin = new THREE.Mesh(cabinGeo, deckMat);
    cabin.position.set(0, 3.2, -1);
    const top = new THREE.Mesh(topGeo, deckMat);
    top.position.set(0, 5.8, -2);
    const glow = new THREE.Mesh(glowGeo, boatGlow);
    glow.position.set(0, 3.3, -1);
    boat.add(hull, cabin, top, glow);
    group.add(boat);
    const dir = i % 2 === 0 ? 1 : -1;
    return {
      boat,
      s: home - span + (2 * span * (i + 0.5)) / 9,
      lane: dir * (45 + rnd() * 75),
      speed: (dir * (6 + rnd() * 3)) / riverLength,
      phase: rnd() * 6,
    };
  });
  const at = new THREE.Vector3();
  const along = new THREE.Vector3();

  let night = 0;
  return {
    group,
    buildings,
    update(dt, elapsed) {
      for (const b of boats) {
        b.s += b.speed * dt;
        if (b.s > home + span) b.s = home - span;
        if (b.s < home - span) b.s = home + span;
        curve.getPointAt(b.s, at);
        curve.getTangentAt(b.s, along);
        const dir = b.speed >= 0 ? 1 : -1;
        b.boat.position.set(at.x - along.z * b.lane, 0.3 + Math.sin(elapsed * 0.9 + b.phase) * 0.12, at.z + along.x * b.lane);
        b.boat.rotation.y = Math.atan2(along.x * dir, along.z * dir);
      }
      waterNormal.offset.y -= dt * 0.012;
      beacons.material.opacity = night * (0.35 + 0.65 * (Math.sin(elapsed * 2.2) > 0 ? 1 : 0.15));
    },
    setNight(n) {
      night = n;
      wallMaterials.forEach((material, kind) => (material.emissiveIntensity = NIGHT_GLOW[kind]! * n));
      boatGlow.emissiveIntensity = n * 2.4;
      copperMat.emissiveIntensity = n * 0.55;
      crownMat.emissiveIntensity = n * 0.4;
      roadMat.emissiveIntensity = n * 0.022;
      groundMat.emissiveIntensity = n * 0.012;
      lamps.material.opacity = n * 0.9;
      heads.material.opacity = n * 0.85;
      tails.material.opacity = n * 0.75;
      waterMat.color.lerpColors(waterDay, waterNight, n);
    },
  };
}
