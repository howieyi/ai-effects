import { ContactShadows, parquet } from "./finishes";
import * as THREE from "three";
import { MeshBuilder } from "./builder";
import { mulberry32, pick } from "./random";
import type { WalkFloor } from "./walk";

const tau = Math.PI * 2;
const color = (hex: string) => new THREE.Color(hex);
const cream = color("#f8f1e2"),
  ash = color("#292d34"),
  gold = color("#d8a259"),
  warm = color("#ffe5ba");
const cyan = color("#57bbff"),
  violet = color("#776aff");
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const radial = (angle: number, r: number, y: number) => v(Math.cos(angle) * r, y, Math.sin(angle) * r);
function solid(b: MeshBuilder, dark = false) {
  return new THREE.Mesh(
    b.build(),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      metalness: dark ? 0.64 : 0.14,
      roughness: dark ? 0.24 : 0.42,
      emissive: dark ? "#06071a" : "#221e19",
    }),
  );
}
function lit(b: MeshBuilder, strength: number) {
  return new THREE.Mesh(
    b.build(),
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      color: new THREE.Color().setScalar(strength),
    }),
  );
}
function tube(b: MeshBuilder, points: THREE.Vector3[], radius: number, tint: THREE.Color, loop = false) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, loop), points.length * 2, radius, 8, loop);
  b.append(g, new THREE.Matrix4(), tint, 1);
  g.dispose();
}
function ring(b: MeshBuilder, r: number, y: number, radius: number, tint: THREE.Color) {
  tube(
    b,
    Array.from({ length: 32 }, (_, i) => radial((i * tau) / 32, r, y)),
    radius,
    tint,
    true,
  );
}
function disk(b: MeshBuilder, r: number, y: number, h: number, c: THREE.Color) {
  const g = new THREE.CylinderGeometry(r, r, h, 96);
  b.append(g, new THREE.Matrix4().makeTranslation(0, y + h / 2, 0), c, 1);
  g.dispose();
}
const rows = [-13, -9, -5, -1, 3, 7, 11, 15];
const tables = [-12, -7, 7, 12];
const stations = [-20, 20];
function canBrowse(x: number, z: number) {
  if (Math.abs(x) > 15.45 || Math.abs(z) > 23.45) return false;
  if (rows.some((row) => Math.abs(z - row) < 0.65) && Math.abs(x) > 1.24 && Math.abs(x) < 12.35) return false;
  return stations.every((row) => Math.abs(z - row) > 1.14 || tables.every((at) => Math.abs(x - at) > 1.85));
}

// One shared atlas of book spines for both faces of every shelf.
function books() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext("2d")!;
  const rnd = mulberry32(520239);
  ctx.fillStyle = "#382c29";
  ctx.fillRect(0, 0, c.width, c.height);
  const colors = [
    "#f4edda",
    "#b6c8c6",
    "#ba533b",
    "#213344",
    "#d2a462",
    "#dacaba",
    "#8d4447",
    "#798681",
    "#f4f5f0",
  ];
  ctx.font = "13px serif";
  for (let y = 0; y < 1024; y += 128) {
    for (let x = 0; x < 2048;) {
      const width = 9 + Math.floor(rnd() * 17),
        h = 76 + rnd() * 51;
      ctx.fillStyle = pick(rnd, colors);
      ctx.fillRect(x, y + 128 - h, width - 1, h);
      ctx.fillStyle = rnd() < 0.45 ? "#f5dfaf" : "#232529";
      ctx.fillRect(x + 1, y + 120, width - 3, 2);
      const title = pick(rnd, ["山水", "城市", "艺术", "上海", "文学", "诗集", "书画"]);
      if (width >= 15) Array.from(title).forEach((ch, i) => ctx.fillText(ch, x + 1, y + 146 - h + i * 15));
      x += width;
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function bookstore() {
  const room = new THREE.Group(),
    fit = new MeshBuilder(),
    light = new MeshBuilder(),
    spines = new MeshBuilder();
  const oak = color("#a97956");
  fit.box(0, 0, 32, 48, 0.18, 0, color("#c8bfb0"), -0.18);
  // MeshBuilder boxes are open underneath, close the soffit separately.
  fit.quad(v(-16, 5, -24), v(16, 5, -24), v(16, 5, 24), v(-16, 5, 24), [0, 0], [1, 0], [1, 1], [0, 1], cream);
  for (let z = -23; z < 24; z++) {
    if (z % 2 === 0) for (const s of [-1, 1]) fit.box(s * 15.92, z, 0.12, 0.09, 5, 0, ash);
  }
  for (let x = -16; x <= 16; x += 2) {
    for (const s of [-1, 1]) fit.box(x, s * 23.92, 0.09, 0.12, 5, 0, ash);
    light.box(x, 0, 0.07, 47, 0.06, 0, warm, 4.89);
  }
  for (const s of [-1, 1]) {
    for (const y of [0, 1, 4.7]) {
      fit.box(0, s * 23.9, 32, 0.15, 0.085, 0, ash, y);
      fit.box(s * 15.9, 0, 0.15, 48, 0.085, 0, ash, y);
    }
  }
  // Alternating dark and ivory galleries, arch soffits and shelves with stepped crests.
  const shadows = new ContactShadows();
  room.add(parquet(32, 48));
  for (const z of rows) {
    for (const s of [-1, 1]) shadows.add(s * 6.8, z, 16.8, 2.5);
    const shade = z < -4 ? ash : cream;
    const curve = Array.from({ length: 25 }, (_, i) =>
      v(1.76 * Math.cos((i * Math.PI) / 24), 1.9 + 1.76 * Math.sin((i * Math.PI) / 24), z),
    );
    tube(fit, curve, 0.225, shade);
    for (const s of [-1, 1]) {
      tube(
        light,
        curve.map((p) => p.clone().add(v(0, 0, s * 0.225))),
        0.022,
        warm,
      );
      fit.box(s * 1.76, z, 0.45, 0.48, 1.95, 0, shade);
      for (let j = 0; j < 10; j++) {
        const x = s * (2.48 + j);
        const n = Math.round(8.8 - 2 * Math.sin(j * 0.54 + z / 8));
        for (let k = 0; k <= n; k++) {
          fit.box(x, z, 1, 0.57, 0.046, 0, shade, k * 0.34);
          if (k === n) break;
          for (const side of [-1, 1]) {
            const p = z + side * 0.239,
              y = k * 0.34 + 0.046,
              u = j * 0.21 + (z + 13) * 0.17,
              t = k / 8;
            spines.quad(
              v(x - 0.49, y, p),
              v(x + 0.49, y, p),
              v(x + 0.49, y + 0.29, p),
              v(x - 0.49, y + 0.29, p),
              [u, t],
              [u + 0.21, t],
              [u + 0.21, t + 0.125],
              [u, t + 0.125],
              cream,
            );
          }
        }
        for (const d of [-0.48, 0.48]) fit.box(x + d, z, 0.04, 0.55, n * 0.34, 0, shade);
        light.box(x, z, 0.98, 0.06, 0.026, 0, warm, n * 0.34 + 0.05);
      }
    }
  }
  for (const z of stations)
    for (const x of tables) {
      shadows.add(x, z, 4.3, 2.15);
      fit.box(x, z, 1.52, 0.84, 0.08, 0, oak, 0.71);
      fit.box(x, z, 0.42, 0.46, 0.71, 0, ash);
      for (const s of [-1, 1]) {
        fit.box(x + s * 1.06, z, 0.58, 0.61, 0.45, 0, ash);
        fit.box(x + s * 1.31, z, 0.085, 0.61, 0.91, 0, oak);
        fit.box(x + s * 0.42, z, 0.23, 0.31, 0.047, 0, cream, 0.79);
      }
      fit.box(x, z, 0.04, 0.04, 0.48, 0, gold, 0.79);
      light.box(x, z, 0.29, 0.29, 0.16, 0, warm, 1.18);
    }
  shadows.attach(room);
  const map = books();
  room.add(
    solid(fit),
    lit(light, 1.4),
    new THREE.Mesh(
      spines.build(),
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: 0x898989,
        side: THREE.DoubleSide,
        roughness: 0.9,
      }),
    ),
  );
  return room;
}

// Interpret the illuminated glazed sculpture above the damper in the 126F gallery.
function eyeGallery() {
  const room = new THREE.Group(),
    fit = new MeshBuilder(),
    glow = new MeshBuilder(),
    jade = new MeshBuilder();
  const rng = mulberry32(126);
  disk(fit, 12, -0.24, 0.24, ash);
  disk(fit, 12, 14, 0.24, ash);
  const wall = new THREE.CylinderGeometry(12, 12, 14, 96, 1, true);
  fit.append(wall, new THREE.Matrix4().makeTranslation(0, 7, 0), color("#111227"), 1);
  wall.dispose();
  disk(fit, 4.55, 0, 0.42, gold);
  for (let i = 0; i < 11; i++) {
    const radius = 4.53 - i * 0.36;
    ring(fit, radius, 0.45, 0.09, gold);
    ring(glow, radius - 0.11, 0.46, 0.018, warm);
  }
  for (const r of [5.8, 7, 9, 11.8]) {
    ring(glow, r, 0.018, 0.012, r === 7 ? violet : cyan);
    ring(glow, r, 13.9, 0.055, violet);
  }
  ring(fit, 5.8, 1.02, 0.045, gold);
  ring(glow, 5.8, 0.97, 0.015, warm);
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48;
    const p = radial(a, 5.8, 0);
    fit.box(p.x, p.z, 0.05, 0.05, 1.02, -a, gold);
    const q = radial(a, 11.88, 0);
    fit.box(q.x, q.z, 0.17, 0.1, 14, -a, ash);
    for (let k = 0; k < 40; k++) {
      const star = radial(a + (rng() * tau) / 48, 11.72, 0);
      glow.box(
        star.x,
        star.z,
        0.027,
        0.033,
        0.028 + rng() * 0.04,
        -a,
        pick(rng, [violet, cyan, cream]),
        rng() * 13.85,
      );
    }
    if (i % 4 === 0) {
      const cable = radial(a + tau / 96, 4.15, 0);
      fit.box(cable.x, cable.z, 0.1, 0.1, 13.5, -a, ash, 0.5);
      glow.box(cable.x, cable.z, 0.11, 0.11, 1.2, -a, cyan, 0.5);
      const light = radial(a, 11.74, 0);
      glow.box(light.x, light.z, 0.04, 0.036, 13.8, -a, violet);
    }
  }
  // 7.7 m high, 3.89 m wide. Separate tesserae leave fine seams between glazed tiles.
  const tile = (a: number, b: number) => {
    const radius = 0.58 + 0.14 * Math.cos(2 * a);
    return v(
      (1.225 + radius * Math.cos(b)) * Math.cos(a),
      4.4 + (3.41 + radius * Math.cos(b)) * Math.sin(a),
      radius * Math.sin(b) + 0.23 * Math.sin(2 * a),
    );
  };
  for (let i = 0; i < 52; i++)
    for (let j = 0; j < 10; j++) {
      const a = (i * tau) / 52,
        b = (j * tau) / 10,
        A = ((i + 0.986) * tau) / 52,
        B = ((j + 0.98) * tau) / 10;
      const tint = cyan.clone().lerp(cream, 0.48 + 0.28 * Math.sin(a * 3) + rng() * 0.16);
      jade.quad(tile(a, b), tile(A, b), tile(A, B), tile(a, B), [0, 0], [1, 0], [1, 1], [0, 1], tint);
    }
  const glass = solid(jade, true);
  glass.material.metalness = 0.22;
  glass.material.roughness = 0.18;
  glass.material.emissive.set("#36718e");
  const wash = new THREE.PointLight("#54cfff", 61, 12, 2);
  wash.position.set(0, 3.8, 0);
  const uplight = new THREE.PointLight("#ff9944", 42, 10, 2);
  uplight.position.set(0, 1.45, 3.4);
  room.add(solid(fit, true), lit(glow, 1.6), glass, wash, uplight);
  return room;
}

export const shRooms: WalkFloor[] = [
  {
    floor: 52,
    height: 239,
    name: "朵云书院",
    description: "沿白色拱门穿过山形书架，走到南北两端的窗前阅读区。",
    spawn: [-0.48, 18.7, 0.1, 0.035],
    canWalk: canBrowse,
    build: bookstore,
    sources: ["https://www.shanghaitower.com/skylobby.html", "https://www.shanghaitower.com/news_2/44.html"],
  },
  {
    floor: 126,
    height: 583.4,
    name: "上海慧眼",
    description: "绕行阻尼器上方的展廊，近看琉璃雕塑、鎏金水波底座与悬索。",
    spawn: [0, 10.7, 0, 0.245],
    canWalk: (x, z) => Math.hypot(x, z) >= 6.17 && Math.hypot(x, z) <= 11.39,
    build: eyeGallery,
    sources: [
      "https://sh.people.com.cn/n2/2022/0105/c134768-35082581.html",
      "https://www.prnasia.com/story/199513-1.shtml",
    ],
  },
];
