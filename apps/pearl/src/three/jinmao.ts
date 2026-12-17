import * as THREE from "three";
import { MeshBuilder } from "./builder";
import { mulberry32 } from "./random";

const tau = Math.PI * 2;
const silver = new THREE.Color("#c0c8cc");
const steel = new THREE.Color("#626f7b");
const bronze = new THREE.Color("#aa764d");
const dark = new THREE.Color("#293640");
const warm = new THREE.Color("#ffe1a6");
const frost = new THREE.Color("#a7e3ff");
const polar = (a: number, r: number, y: number, x = 0) =>
  new THREE.Vector3(Math.sin(a) * r + Math.cos(a) * x, y, Math.cos(a) * r - Math.sin(a) * x);

function face(
  b: MeshBuilder,
  color: THREE.Color,
  p: THREE.Vector3,
  q: THREE.Vector3,
  s: THREE.Vector3,
  t: THREE.Vector3,
) {
  b.quad(p, q, s, t, [0, 0], [1, 0], [1, 1], [0, 1], color);
}

// 任意两个同轴截面之间的环面；截面等高时是楼板，等径时是立面。
function band(b: MeshBuilder, color: THREE.Color, r: number, y: number, R: number, Y: number, n = 64) {
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n,
      c = (tau * (i + 1)) / n;
    face(b, color, polar(a, r, y), polar(c, r, y), polar(c, R, Y), polar(a, R, Y));
  }
}

function beam(
  b: MeshBuilder,
  color: THREE.Color,
  a: number,
  r: number,
  y: number,
  width: number,
  depth: number,
  height: number,
  x = 0,
) {
  const p = polar(a, r, y, x);
  b.box(p.x, p.z, width, depth, height, a, color, y);
}

function finish(parent: THREE.Group, b: MeshBuilder, metalness: number, roughness: number) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness, side: THREE.DoubleSide });
  parent.add(new THREE.Mesh(b.build(), mat));
  return mat;
}

function exterior(group: THREE.Group) {
  const trim = new MeshBuilder(),
    glass = new MeshBuilder(),
    lights = new MeshBuilder();
  const rng = mulberry32(8808);
  const panes = ["#41505b", "#58646b", "#495766", "#67767c"].map((hex) => new THREE.Color(hex));
  // 下部办公层、上部酒店、塔冠。退台标高与进深按照片估算，单位米。
  const heights = [0, 66, 114, 158, 198, 231, 260, 284, 305, 322, 336, 346, 355, 363, 370, 376, 382];
  const radii = [30, 29, 28, 27, 26, 25, 24, 23, 22, 21, 20, 18, 16, 14, 11, 8];
  for (let k = 0; k < radii.length; k++) {
    const base = heights[k]!,
      top = heights[k + 1]!,
      h = top - base;
    const r = radii[k]!,
      w = r * Math.tan(Math.PI / 8);
    const rows = Math.max(1, Math.round(h / (k < 4 ? 4 : 3.65)));
    const bays = Math.max(4, 2 * Math.round(w / 2.1));
    const dx = (w * 2) / bays;
    band(trim, steel, r / Math.cos(Math.PI / 8) + 0.8, top, 0, top, 16);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8;
      const wing = i % 2 === 0;
      for (let row = 0; row < rows; row++) {
        const y = base + (h * row) / rows,
          Y = base + (h * (row + 1)) / rows;
        beam(trim, steel, a, r, y, w * 2, 0.38, 0.56);
        beam(trim, silver, a, r + 0.21, y + 0.46, w * 2, 0.12, 0.12);
        beam(trim, dark, a, r + 0.14, Y - 0.27, w * 2, 0.26, 0.27);
        beam(trim, steel, a, r + 0.075, Y - 0.94, w * 2, 0.14, 0.055);
        for (let j = 0; j < bays; j++) {
          const x = j * dx - w;
          const lit = rng() < (k < 4 ? 0.22 : 0.36);
          // The left half of the emissive atlas represents unlit offices.
          const u = lit ? 0.5 : 0;
          const tint = panes[Math.floor(rng() * panes.length)]!;
          glass.quad(
            polar(a, r, y + 0.48, x),
            polar(a, r, y + 0.48, x + dx),
            polar(a, r, Y, x + dx),
            polar(a, r, Y, x),
            [u, 0],
            [u + 0.5, 0],
            [u + 0.5, 1],
            [u, 1],
            tint,
          );
        }
      }
      for (let j = 1; j < bays; j++) {
        beam(trim, silver, a, r + 0.14, base, 0.13, 0.4, h, j * dx - w);
      }
      // 八组角柱，四个正立面突出成束的竖向金属肋。
      beam(trim, steel, a + tau / 16, r / Math.cos(tau / 16), base, 1.65, 1.7, h);
      for (const sign of [-1, 1]) {
        const x = sign * w * (wing ? 0.68 : 0.87);
        beam(trim, silver, a, r + 0.47, base, 0.82, 1.48, h + 0.75, x);
        beam(lights, warm, a, r + 1.22, base, 0.22, 0.06, h + 0.7, x);
      }
      if (wing) {
        beam(trim, dark, a, r + 0.69, base, w * 0.78, 1.58, h);
        for (let j = -2; j <= 2; j++) {
          beam(trim, silver, a, r + 1.6, base, 0.4, 1.9 - Math.abs(j) * 0.42, h + 1.4, j * w * 0.19);
        }
        beam(lights, frost, a, r + 2.58, base, 0.25, 0.1, h + 1.4);
      }
      // Deep shadow lines below each projecting cornice and stepped end caps.
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          beam(trim, silver, a, r + 0.82, top - 3.4, 0.28, 1.5, 3.55 + j * 0.38, side * (w - 0.7 - j * 0.48));
        }
      }
      for (let j = 0; j < 3; j++) {
        beam(trim, silver, a, r, top - 1.82 + j * 0.72, 2 * w + j * 0.53, 1.6 + 0.72 * j, 0.37);
      }
      beam(lights, warm, a, r + 1.53, top - 0.44, 2 * w + 1, 0.1, 0.21);
      if (k === 0) {
        beam(trim, silver, a, 34, 6.2, 24, 10, 0.74);
        for (let j = -2; j <= 2; j++) beam(trim, steel, a, 37, 0, 0.6, 0.6, 6.2, j * 5);
      }
    }
  }
  // Tapered open steel spire. Each collar carries eight paired diagonal braces.
  const bar = new THREE.BoxGeometry().toNonIndexed();
  const brace = (p: THREE.Vector3, q: THREE.Vector3, width: number) => {
    const axis = q.clone().sub(p);
    trim.append(
      bar,
      new THREE.Matrix4().compose(
        p.clone().lerp(q, 0.5),
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize()),
        new THREE.Vector3(width, axis.length(), width),
      ),
      silver,
      1,
    );
  };
  for (let j = 0; j < 8; j++) {
    const y = 382 + 3 * j,
      r = 8 - j * 0.84;
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8,
        b = ((i + 1) * tau) / 8;
      const p = polar(a, r, y),
        q = polar(b, r, y),
        P = polar(a, r - 0.84, y + 3),
        Q = polar(b, r - 0.84, y + 3);
      brace(p, q, 0.38);
      brace(p, P, 0.44);
      brace(p, Q, 0.15);
      brace(q, P, 0.15);
    }
    band(lights, warm, r + 0.22, y + 0.12, r + 0.22, y + 0.24, 8);
  }
  bar.dispose();
  band(trim, steel, 2.3, 382, 0.46, 420.3, 16);
  for (let i = 0; i < 6; i++) {
    const y = 406 + i * 2.25;
    band(trim, silver, 1.46 - i * 0.15, y, 1.46 - i * 0.15, y + 0.38, 12);
  }
  band(lights, new THREE.Color("#ff482d"), 0.5, 419.8, 0.5, 420.5, 12);
  finish(group, trim, 0.56, 0.31);
  const atlas = document.createElement("canvas");
  atlas.width = 128;
  atlas.height = 96;
  const ctx = atlas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 128, 96);
  const gradient = ctx.createLinearGradient(0, 0, 0, 96);
  gradient.addColorStop(0, "#321b12");
  gradient.addColorStop(0.25, "#ffedbb");
  gradient.addColorStop(1, "#c88c58");
  ctx.fillStyle = gradient;
  ctx.fillRect(66, 4, 60, 86);
  ctx.fillStyle = "#291a12";
  ctx.fillRect(65, 21, 62, 2);
  for (let i = 0; i < 6; i++) ctx.fillRect(66, 5 + i * 2, 60, 1);
  const paneMaterial = new THREE.MeshStandardMaterial({
    metalness: 0.63,
    roughness: 0.18,
    vertexColors: true,
    emissiveMap: new THREE.CanvasTexture(atlas),
    emissive: 0xffffff,
    side: THREE.DoubleSide,
  });
  paneMaterial.emissiveMap!.colorSpace = THREE.SRGBColorSpace;
  const curtain = new THREE.Mesh(glass.build(), paneMaterial);
  curtain.name = "curtain";
  group.add(curtain);
  const lamps = new THREE.MeshBasicMaterial({ vertexColors: true });
  group.add(new THREE.Mesh(lights.build(), lamps));
  return (night: number) => {
    paneMaterial.emissiveIntensity = 0.9 * night;
    lamps.color.setRGB(0.12 + night * 0.86, 0.18 + night * 0.55, 0.23 + night * 0.28);
  };
}

function gallery(room: THREE.Group) {
  const metal = new MeshBuilder(),
    plaster = new MeshBuilder(),
    strip = new MeshBuilder();
  const tile = new THREE.Color("#d7c6ae"),
    oak = new THREE.Color("#74422e");
  const vermilion = new THREE.Color("#a23823");
  const pane = new MeshBuilder();
  // 观景廊石材拼花，窗边与中庭各设一道栏杆。
  band(plaster, tile, 20.7, 0, 7, 0);
  band(plaster, dark, 7, -0.45, 7, 0);
  band(plaster, tile, 20.7, 4.95, 0, 4.95);
  for (const r of [7.2, 9, 13, 17.9, 19.7]) {
    band(metal, bronze, r + 0.09, 0.012, r, 0.012);
    band(plaster, dark, r + 0.25, 0.01, r + 0.12, 0.01);
    band(metal, bronze, r, 4.72, r + 0.18, 4.95);
    band(strip, warm, r, 4.71, r + 0.1, 4.71);
  }
  for (const r of [7.12, 19.55]) {
    band(pane, frost, r, 0, r, 1.06);
    for (const y of [0.1, 1.04]) {
      band(metal, bronze, r - 0.05, y, r - 0.05, y + 0.07);
      band(metal, bronze, r + 0.05, y, r + 0.05, y + 0.07);
      band(metal, bronze, r + 0.05, y + 0.07, r - 0.05, y + 0.07);
    }
    for (let i = 0; i < 32; i++) beam(metal, steel, (tau * i) / 32, r, 0, 0.065, 0.12, 1.1);
  }
  for (let i = 0; i < 64; i++) {
    const a = (tau * i) / 64 + tau / 128;
    beam(metal, steel, a, 20.45, 0, 0.12, 0.34, 4.95);
    beam(plaster, oak, a, 13.54, 0.003, 0.015, 12.65, 0.003);
    beam(metal, bronze, a, 13.54, 4.85, 0.06, 12.65, 0.08);
    if (i % 8 === 3) {
      beam(plaster, vermilion, a, 20.1, 0, 0.62, 0.64, 4.95);
      for (const sign of [-1, 1]) {
        const p = polar(a, 19.99, 2.42, sign * 1.5);
        const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, -sign * 0.58));
        plaster.append(
          new THREE.BoxGeometry(0.32, 5.92, 0.45),
          new THREE.Matrix4().makeRotationFromQuaternion(rot).setPosition(p),
          vermilion,
          1,
        );
      }
    }
  }
  // 观景望远镜、双筒目镜和底座，避开环行机位。
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 16);
  for (let i = 0; i < 8; i++) {
    const a = (tau * (i + 0.25)) / 8;
    const post = (r: number, y: number, radius: number, height: number, color: THREE.Color) =>
      metal.append(
        cylinder,
        new THREE.Matrix4().makeScale(radius, height, radius).setPosition(polar(a, r, y)),
        color,
        1,
      );
    post(18.65, 0.04, 0.31, 0.08, dark);
    post(18.65, 0.105, 0.22, 0.05, bronze);
    post(18.65, 0.73, 0.078, 1.22, steel);
    post(18.65, 1.34, 0.14, 0.21, bronze);
    beam(metal, silver, a, 18.65, 1.43, 0.36, 0.35, 0.2);
    for (const sign of [-1, 1]) {
      const barrel = new THREE.Matrix4()
        .makeRotationY(a)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))
        .scale(new THREE.Vector3(0.072, 0.58, 0.072));
      metal.append(cylinder, barrel.setPosition(polar(a, 18.65, 1.53, sign * 0.089)), dark, 1);
    }
  }
  cylinder.dispose();
  band(pane, frost, 20.47, 0.32, 20.47, 4.95);
  band(metal, steel, 20.45, 3.82, 20.45, 3.94);
  band(plaster, dark, 20.45, 0, 20.45, 0.32);
  hotelAtrium(plaster, metal, strip);
  // 暖色筒灯与顶棚分格。
  for (let i = 0; i < 64; i++) {
    const a = (i * tau) / 64;
    for (const r of [10, 16, 19]) {
      beam(metal, dark, a, r, 4.85, 0.24, 0.24, 0.1);
      beam(strip, warm, a, r, 4.84, 0.18, 0.18, 0.03);
    }
    beam(plaster, oak, a, 19.86, 0.75, 1.9, 0.12, 0.12);
  }
  const stone = finish(room, plaster, 0.1, 0.48);
  stone.emissive.set("#39291d");
  finish(room, metal, 0.58, 0.28);
  room.add(
    new THREE.Mesh(
      strip.build(),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(2, 1.75, 1.36),
        side: THREE.DoubleSide,
      }),
    ),
  );
  room.add(
    new THREE.Mesh(
      pane.build(),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.095,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
  );
}

export function createJinmao() {
  const group = new THREE.Group(),
    room = new THREE.Group();
  const setNight = exterior(group);
  setNight(0);
  gallery(room);
  return { group, room, setNight };
}

export function canWalkJin(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r < 7.43 || r > 19.2) return false;
  if (r < 18) return true;
  const a = Math.atan2(x, z) - tau / 32;
  const nearest = tau / 32 + (Math.round((a * 8) / tau) * tau) / 8;
  return Math.hypot(x - 18.65 * Math.sin(nearest), z - 18.65 * Math.cos(nearest)) > 0.64;
}

// Reuse the same atrium from above and below. Geometry relative to the 88F deck.
export function hotelAtrium(plaster: MeshBuilder, metal: MeshBuilder, strip: MeshBuilder) {
  const tile = new THREE.Color("#d7c6ae"),
    oak = new THREE.Color("#74422e");
  const ink = new THREE.Color("#201920");
  // 酒店中庭：天井向下展开至直径 27 米，28 层回廊随楼层错动。
  band(plaster, oak, 13.5, -115, 13.5, -0.45);
  band(plaster, ink, 13.5, -0.45, 7, -0.45);
  band(plaster, tile, 13.5, -115.02, 0, -115.02);
  for (let i = 0; i < 28; i++) {
    const y = -110 + i * 3.85;
    const r = 10.5;
    band(plaster, oak, r, y, r, y + 0.85);
    band(plaster, tile, 13.5, y, r, y);
    band(plaster, tile, 13.5, y + 0.85, r, y + 0.85);
    band(strip, warm, r - 0.025, y + 0.56, r - 0.025, y + 0.83);
    band(metal, bronze, r, y + 1.8, r, y + 1.94);
    for (let j = 0; j < 24; j++) {
      const a = (tau * j) / 24 + (i * tau) / 28;
      beam(metal, bronze, a, r, y + 0.85, 0.06, 0.1, 1);
      beam(plaster, ink, a, 13.3, y + 0.86, 1.47, 0.12, 2.6);
      beam(strip, warm, a, 13.1, y + 2.39, 0.18, 0.18, 0.47, 1.1);
      if (j % 6 === 0) beam(plaster, oak, a, 10.2, y, 2.45, 1.4, 3.85);
    }
  }
}
