import * as THREE from "three";
import { MeshBuilder } from "./builder";
import {
  createRiverMeshes,
  RIVER_HALF,
  River,
  WATER_Y,
  type RiverFrame,
} from "./river";
import { mulberry32, pick } from "./random";
import { createFacadeTextures, createGroundTexture, createWaterNormal } from "./textures";

/** 一个开间的宽度与层高（米），立面贴图一张 = 16 × 16 个开间 */
const BAY = 3.4;
const FLOOR_H = 3.6;
const TILE_U = BAY * 16;
const TILE_V = FLOOR_H * 16;

export interface City {
  group: THREE.Group;
  river: River;
  update(dt: number, elapsed: number): void;
  setNight(night: number): void;
}

interface Reserved {
  x: number;
  z: number;
  r: number;
}

interface Level {
  y: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** 由若干水平截面叠成的棱柱（四个侧面 + 顶面），用于收分、开口的塔楼 */
function prism(b: MeshBuilder, levels: Level[], color: THREE.Color, m: THREE.Matrix4): void {
  const pt = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(m);
  for (let i = 0; i + 1 < levels.length; i++) {
    const a = levels[i]!;
    const c = levels[i + 1]!;
    const h = c.y - a.y;
    const side = (
      p0: THREE.Vector3,
      p1: THREE.Vector3,
      p2: THREE.Vector3,
      p3: THREE.Vector3,
      u: number,
      width: number,
    ) =>
      b.quad(p0, p1, p2, p3, [u, a.y], [u + width, a.y], [u + width, a.y + h], [u, a.y + h], color);
    side(pt(a.x1, a.y, a.z1), pt(a.x1, a.y, a.z0), pt(c.x1, c.y, c.z0), pt(c.x1, c.y, c.z1), a.z1, a.z1 - a.z0);
    side(pt(a.x0, a.y, a.z0), pt(a.x0, a.y, a.z1), pt(c.x0, c.y, c.z1), pt(c.x0, c.y, c.z0), a.z0, a.z1 - a.z0);
    side(pt(a.x0, a.y, a.z1), pt(a.x1, a.y, a.z1), pt(c.x1, c.y, c.z1), pt(c.x0, c.y, c.z1), a.x0, a.x1 - a.x0);
    side(pt(a.x1, a.y, a.z0), pt(a.x0, a.y, a.z0), pt(c.x0, c.y, c.z0), pt(c.x1, c.y, c.z0), a.x1, a.x1 - a.x0);
  }
  const t = levels[levels.length - 1]!;
  b.quad(pt(t.x0, t.y, t.z1), pt(t.x1, t.y, t.z1), pt(t.x1, t.y, t.z0), pt(t.x0, t.y, t.z0), [0, 0], [0, 0], [0, 0], [0, 0], color);
}

/** 上海中心大厦：圆角三角截面、约 112° 扭转、向上收分，顶部斜切 */
function shanghaiTower(b: MeshBuilder, cx: number, cz: number, H: number, color: THREE.Color): void {
  const cols = 48;
  const rows = 44;
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const scale = THREE.MathUtils.lerp(1, 0.5, Math.pow(t, 1.2));
    const twist = t * 1.95;
    const ring: THREE.Vector3[] = [];
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * Math.PI * 2;
      const r = 44 * (1 + 0.13 * Math.cos(3 * a)) * scale;
      const crown = 30 * (0.5 - 0.5 * Math.cos(a - 0.8));
      ring.push(v(cx + r * Math.cos(a + twist), t * (H - crown), cz + r * Math.sin(a + twist)));
    }
    rings.push(ring);
  }
  b.grid(rings, color, (_i, j, p) => [(j / cols) * 260, p.y]);
  const top = rings[rows]!;
  const apex = v(cx, H - 15, cz);
  for (let j = 0; j < cols; j++) {
    b.quad(top[j + 1]!, top[j]!, apex, apex, [0, 0], [0, 0], [0, 0], [0, 0], color);
  }
}

/** 环球金融中心：方形塔身向上收成薄片，顶部开梯形洞口 */
function swfc(b: MeshBuilder, cx: number, cz: number, H: number, rot: number, color: THREE.Color): void {
  const hw = 29;
  const m = new THREE.Matrix4().makeRotationY(rot).setPosition(cx, 0, cz);
  const thick = (y: number) =>
    hw * THREE.MathUtils.lerp(1, 0.2, THREE.MathUtils.smoothstep(y, 330, H));
  const body: Level[] = [];
  for (let y = 0; y <= 424; y += 16) body.push({ y, x0: -hw, x1: hw, z0: -thick(y), z1: thick(y) });
  body.push({ y: 424, x0: -hw, x1: hw, z0: -thick(424), z1: thick(424) });
  prism(b, body, color, m);
  const leg = (sign: number) => {
    const levels: Level[] = [];
    for (let y = 424; y <= 470; y += 11.5) {
      const inner = THREE.MathUtils.lerp(17, 10.5, (y - 424) / 46);
      const x0 = sign > 0 ? inner : -hw;
      const x1 = sign > 0 ? hw : -inner;
      levels.push({ y, x0, x1, z0: -thick(y), z1: thick(y) });
    }
    prism(b, levels, color, m);
  };
  leg(1);
  leg(-1);
  const beam: Level[] = [];
  for (let y = 470; y <= H; y += 11) beam.push({ y, x0: -hw, x1: hw, z0: -thick(y), z1: thick(y) });
  prism(b, beam, color, m);
}

/** 金茂大厦：逐层收分的塔身 + 塔冠 + 尖顶 */
function jinMao(b: MeshBuilder, cx: number, cz: number, rot: number, color: THREE.Color): void {
  const tiers: [number, number][] = [
    [0, 54], [52, 52], [104, 50], [150, 47.5], [190, 45], [226, 42], [258, 39],
    [286, 36], [310, 33], [330, 30], [347, 27], [361, 24], [372, 21],
  ];
  tiers.forEach(([y, w], i) => {
    const next = tiers[i + 1];
    const h = (next ? next[0] : 381) - y;
    b.box(cx, cz, w, w, h, rot, color, y, i * 7, i * 3);
  });
  b.box(cx, cz, 15, 15, 11, rot, color, 381);
  b.box(cx, cz, 9, 9, 8, rot, color, 392);
  b.box(cx, cz, 2.6, 2.6, 20.5, rot, color, 400);
}

export function createCity(): City {
  const group = new THREE.Group();
  const rnd = mulberry32(19940501);
  const river = new River();
  const facade = createFacadeTextures();

  // ---------- 材质 ----------
  const glassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: facade.map,
    emissiveMap: facade.windows,
    emissive: "#ffffff",
    emissiveIntensity: 0,
    roughness: 0.32,
    metalness: 0.5,
  });
  const genMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: facade.map,
    emissiveMap: facade.windows,
    emissive: "#ffffff",
    emissiveIntensity: 0,
    roughness: 0.85,
    metalness: 0.05,
  });
  const bundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: facade.map,
    emissiveMap: facade.flood,
    emissive: "#ffffff",
    emissiveIntensity: 0,
    roughness: 0.92,
    metalness: 0,
  });

  const groundTex = createGroundTexture();
  groundTex.repeat.set(1 / 400, 1 / 400);
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0 });
  const quayMat = new THREE.MeshStandardMaterial({ color: "#9a9d9f", roughness: 0.9, side: THREE.DoubleSide });
  const waterNormal = createWaterNormal();
  const waterDay = new THREE.Color("#3f7396");
  const waterNight = new THREE.Color("#0b1730");
  const waterMat = new THREE.MeshStandardMaterial({
    color: waterDay.clone(),
    roughness: 0.16,
    metalness: 0.72,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
  });
  group.add(createRiverMeshes(river, groundMat, quayMat, waterMat));

  // ---------- 楼群 ----------
  const glass = new MeshBuilder();
  const gen = new MeshBuilder();
  const bund = new MeshBuilder();
  const tint = (hex: string) => new THREE.Color(hex);
  const GLASS = ["#7898b3", "#6989a6", "#86a1b0", "#a0aeb9", "#5b7b95", "#8fa0b2", "#75909a", "#aab4be"];
  const MIXED = ["#a39c90", "#93908a", "#b0aa9d", "#87847f", "#9a9283", "#989fa4", "#a9adb0"];
  const STONE = ["#bfb196", "#b5a589", "#c9bea8", "#ab9a7e", "#b3ab9b"];

  // 世纪大道：自塔下向东南偏东延伸
  const [ax, az, bx, bz] = [160, 40, 6000, 1860];
  const avLen = Math.hypot(bx - ax, bz - az);
  const avx = (bx - ax) / avLen;
  const avz = (bz - az) / avLen;

  const reserved: Reserved[] = [
    { x: 1150, z: 1050, r: 78 },
    { x: 1300, z: 720, r: 64 },
    { x: 980, z: 640, r: 60 },
    { x: -135, z: -350, r: 96 },
    { x: -95, z: 400, r: 108 },
    { x: 170, z: -400, r: 92 },
  ];
  // 陆家嘴的几座高层（x, z, 面宽, 进深, 高度）
  const towers: [number, number, number, number, number][] = [
    [330, 260, 46, 46, 248],
    [520, 790, 50, 44, 268],
    [770, 300, 44, 44, 220],
    [430, -190, 42, 48, 198],
    [190, 640, 44, 44, 176],
    [860, 900, 48, 48, 256],
    [1450, 420, 46, 46, 230],
    [1560, 1010, 50, 50, 262],
    [640, 1300, 46, 46, 210],
  ];
  for (const [x, z] of towers) reserved.push({ x, z, r: 48 });

  const frame: RiverFrame = { p: v(0, 0, 0), t: v(0, 0, 0), n: v(0, 0, 0) };
  const near = v(0, 0, 0);
  /** 是否落在河道、塔下广场、地标或大道上 */
  const blocked = (x: number, z: number, r: number): boolean => {
    if (Math.hypot(x, z) < 285 + r) return true;
    river.frame(river.arcNear(x, z), frame);
    const side = near.set(x, z, 0).sub(frame.p).dot(frame.n);
    const dist = Math.hypot(x - frame.p.x, z - frame.p.z);
    if (dist < RIVER_HALF + (side < 0 ? 132 : 42) + r) return true;
    for (const k of reserved) if (Math.hypot(x - k.x, z - k.z) < k.r + r) return true;
    const along = THREE.MathUtils.clamp((x - ax) * avx + (z - az) * avz, 0, avLen);
    if (Math.hypot(x - (ax + avx * along), z - (az + avz * along)) < 58 + r) return true;
    return false;
  };

  const tallTops: number[] = [];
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
    tints: readonly string[],
    target: MeshBuilder,
    inZone?: (x: number, z: number) => boolean,
  ) => {
    for (let gx = x0; gx < x1; gx += step) {
      for (let gz = z0; gz < z1; gz += step) {
        if (rnd() > p) continue;
        const x = gx + (rnd() - 0.5) * step * 0.34;
        const z = gz + (rnd() - 0.5) * step * 0.34;
        if (inZone && !inZone(x, z)) continue;
        const w = 30 + rnd() * 30;
        const d = 30 + rnd() * 30;
        if (blocked(x, z, Math.hypot(w, d) / 2)) continue;
        let h = hMin + (hMax - hMin) * Math.pow(rnd(), 1.7);
        if (rnd() < tall) h += tallAdd * (0.45 + rnd() * 0.55);
        const rot = (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.12;
        target.box(x, z, w, d, h, rot, tint(pick(rnd, tints)), 0, Math.floor(rnd() * 16) * BAY, Math.floor(rnd() * 16) * FLOOR_H);
        if (h > 150) tallTops.push(x, h + 4, z);
      }
    }
  };

  // 陆家嘴核心区
  scatter(-650, 1950, -750, 1850, 100, 0.8, 80, 230, 0.22, 100, GLASS, glass, (x, z) => Math.hypot(x - 640, z - 540) < 1300);
  // 浦东其余地区
  scatter(-300, 5200, -560, 5200, 120, 0.55, 24, 90, 0.06, 110, MIXED, gen);
  // 浦西
  scatter(-5200, -600, -3600, 5200, 115, 0.62, 18, 80, 0.05, 150, MIXED, gen);
  // 浦西北岸
  scatter(-5200, 5200, -5200, -900, 125, 0.5, 20, 80, 0.05, 140, MIXED, gen);

  for (const [x, z, w, d, h] of towers) {
    glass.box(x, z, w, d, h, 0.3, tint(pick(rnd, GLASS)), 0, 0, 0);
    tallTops.push(x, h + 4, z);
  }

  // 地标
  shanghaiTower(glass, 1150, 1050, 632, tint("#9fc3dd"));
  swfc(glass, 1300, 720, 492, 0.35, tint("#8fb2cf"));
  jinMao(glass, 980, 640, 0.2, tint("#b3bcc6"));
  gen.box(-95, 400, 170, 80, 48, 0.05, tint("#d8d2c6")); // 正大广场
  gen.box(-135, -350, 130, 46, 26, 0.927, tint("#c9d2d8")); // 国际会议中心基座（长轴沿江）
  gen.box(170, -400, 120, 80, 30, 0.1, tint("#b9c7c9")); // 上海海洋水族馆

  const domeMat = new THREE.MeshStandardMaterial({ color: "#7fa8c9", roughness: 0.18, metalness: 0.75 });
  const domeA = new THREE.Mesh(new THREE.SphereGeometry(24, 40, 28), domeMat);
  domeA.position.set(-135 + 34 * 0.6, 30, -350 - 34 * 0.8);
  const domeB = new THREE.Mesh(new THREE.SphereGeometry(17, 32, 24), domeMat);
  domeB.position.set(-135 - 36 * 0.6, 24, -350 + 36 * 0.8);
  const pyramid = new THREE.Mesh(
    new THREE.ConeGeometry(50, 20, 4),
    new THREE.MeshStandardMaterial({ color: "#5fa3a0", roughness: 0.4, metalness: 0.3 }),
  );
  pyramid.rotation.y = Math.PI / 4 + 0.1;
  pyramid.position.set(170, 40, -400);
  group.add(domeA, domeB, pyramid);

  // 外滩：沿浦西岸线的一排历史建筑
  const sSouth = river.arcNear(-470, 1500);
  const sNorth = river.arcNear(-230, -640);
  for (let s = sSouth; s < sNorth; ) {
    const w = 36 + rnd() * 34;
    const dep = 46 + rnd() * 30;
    const h = 20 + rnd() * 34;
    river.frame(s + w / 2, frame);
    const off = RIVER_HALF + 46 + dep / 2;
    const x = frame.p.x - frame.n.x * off;
    const z = frame.p.z - frame.n.z * off;
    const rot = Math.atan2(-frame.t.z, frame.t.x);
    const color = tint(pick(rnd, STONE));
    const u = Math.floor(rnd() * 16) * BAY;
    bund.box(x, z, w, dep, h, rot, color, 0, u, 0);
    if (rnd() < 0.26) {
      const th = 14 + rnd() * 22;
      const tx = x + frame.n.x * (dep / 2 - 9);
      const tz = z + frame.n.z * (dep / 2 - 9);
      bund.box(tx, tz, 11, 11, th, rot, color, h, u, 0);
      bund.box(tx, tz, 7, 7, 7, rot, color, h + th, u, 0);
    }
    s += w + 5 + rnd() * 8;
  }

  const scaleUV = (g: THREE.BufferGeometry) => {
    const uv = g.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TILE_U, uv.getY(i) / TILE_V);
  };
  for (const [builder, mat, smooth] of [
    [glass, glassMat, true],
    [gen, genMat, false],
    [bund, bundMat, false],
  ] as const) {
    const g = builder.build(smooth);
    scaleUV(g);
    group.add(new THREE.Mesh(g, mat));
  }

  // ---------- 世纪大道与路灯 ----------
  const roadMat = new THREE.MeshStandardMaterial({
    color: "#4a4e54",
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const roadGeo = new THREE.PlaneGeometry(72, avLen);
  roadGeo.rotateX(-Math.PI / 2);
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.position.set((ax + bx) / 2, 0.15, (az + bz) / 2);
  road.rotation.y = Math.atan2(avx, avz);
  group.add(road);

  const lampPos: number[] = [];
  for (let d = 0; d < avLen; d += 42) {
    const x = ax + avx * d;
    const z = az + avz * d;
    for (const side of [-1, 1]) lampPos.push(x - avz * side * 40, 9, z + avx * side * 40);
  }
  // 浦东滨江步道
  for (let s = sSouth; s < river.arcNear(3000, -700); s += 36) {
    river.frame(s, frame);
    lampPos.push(frame.p.x + frame.n.x * (RIVER_HALF + 16), 7, frame.p.z + frame.n.z * (RIVER_HALF + 16));
  }
  const lampGeo = new THREE.BufferGeometry();
  lampGeo.setAttribute("position", new THREE.Float32BufferAttribute(lampPos, 3));
  const lampMat = new THREE.PointsMaterial({
    color: "#ffd9a0",
    size: 3.6,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  group.add(new THREE.Points(lampGeo, lampMat));

  const beaconGeo = new THREE.BufferGeometry();
  beaconGeo.setAttribute("position", new THREE.Float32BufferAttribute(tallTops, 3));
  const beaconMat = new THREE.PointsMaterial({
    color: "#ff3b30",
    size: 5.5,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  group.add(new THREE.Points(beaconGeo, beaconMat));

  // ---------- 游船 ----------
  const hullMat = new THREE.MeshStandardMaterial({ color: "#f2f4f6", roughness: 0.6 });
  const deckMat = new THREE.MeshStandardMaterial({ color: "#d9dee4", roughness: 0.7 });
  const boatGlow = new THREE.MeshStandardMaterial({ color: "#20242a", emissive: "#ffd28a", emissiveIntensity: 0 });
  const hullGeo = new THREE.BoxGeometry(9, 2.6, 36);
  const cabinGeo = new THREE.BoxGeometry(7, 3, 24);
  const topGeo = new THREE.BoxGeometry(5.4, 2.4, 14);
  const glowGeo = new THREE.BoxGeometry(7.2, 0.7, 24.2);
  const sBoatA = river.arcNear(-480, 2600);
  const sBoatB = river.arcNear(2800, -690);
  const boats = Array.from({ length: 7 }, (_, i) => {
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
      s: sBoatA + ((sBoatB - sBoatA) * (i + 0.5)) / 7,
      lane: dir * (70 + rnd() * 80),
      speed: dir * (7 + rnd() * 3),
      phase: rnd() * 6,
    };
  });

  let night = 0;
  return {
    group,
    river,
    update(dt, elapsed) {
      for (const b of boats) {
        b.s += b.speed * dt;
        if (b.s > sBoatB) b.s = sBoatA;
        if (b.s < sBoatA) b.s = sBoatB;
        river.frame(b.s, frame);
        const dir = b.speed >= 0 ? 1 : -1;
        b.boat.position.set(
          frame.p.x + frame.n.x * b.lane,
          WATER_Y + 0.3 + Math.sin(elapsed * 0.9 + b.phase) * 0.12,
          frame.p.z + frame.n.z * b.lane,
        );
        b.boat.rotation.y = Math.atan2(frame.t.x * dir, frame.t.z * dir);
      }
      waterNormal.offset.y -= dt * 0.012;
      beaconMat.opacity = night * (0.35 + 0.65 * (Math.sin(elapsed * 2.2) > 0 ? 1 : 0.15));
    },
    setNight(n) {
      night = n;
      glassMat.emissiveIntensity = n * 1.5;
      genMat.emissiveIntensity = n * 1.1;
      bundMat.emissiveIntensity = n * 0.95;
      boatGlow.emissiveIntensity = n * 2.4;
      lampMat.opacity = n * 0.9;
      waterMat.color.lerpColors(waterDay, waterNight, n);
    },
  };
}
