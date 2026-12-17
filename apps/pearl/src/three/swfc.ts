import * as THREE from "three";
import { MeshBuilder } from "./builder";
import { mulberry32 } from "./random";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const white = new THREE.Color(0xffffff);
const silver = new THREE.Color(0xc7d6db);
const graphite = new THREE.Color(0x273748);
const steel = new THREE.Color(0x667b90);
const unit = new THREE.BoxGeometry().toNonIndexed();

function beam(b: MeshBuilder, a: THREE.Vector3, end: THREE.Vector3, w: number, color: THREE.Color) {
  const axis = end.clone().sub(a);
  const m = new THREE.Matrix4().compose(
    a.clone().lerp(end, 0.5),
    new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), axis.clone().normalize()),
    v(w, axis.length(), w),
  );
  b.append(unit, m, color, 1);
}

function box(
  b: MeshBuilder,
  color: THREE.Color,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
) {
  b.append(unit, new THREE.Matrix4().makeScale(width, height, depth).setPosition(x, y, z), color, 1);
}

// 独立的窄窗幕墙。每个开间的遮阳帘和亮灯概率随相邻办公室变化。
function glazing() {
  const random = mulberry32(492);
  const layer = (lit: boolean) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = lit ? "#000" : "#7f97a4";
    ctx.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y += 64) {
      let on = false;
      const bias = random() * 0.68;
      for (let x = 0; x < 1024; x += 32) {
        if (x % 64 === 0) on = random() < bias;
        if (lit && !on) continue;
        const g = Math.floor(random() * 16);
        ctx.fillStyle = lit ? (random() < 0.7 ? "#e6f4ff" : "#ffe3b0") : `rgb(${68 + g},${103 + g},${122 + g})`;
        ctx.fillRect(x + 1, y + 2, 30, 61);
        ctx.fillStyle = lit ? "#000" : "#2c4858";
        ctx.fillRect(x + 1, y + 48, 30, 14);
        ctx.fillStyle = lit ? "#424150" : "#6991ab";
        const blind = random() < 0.16 ? 26 : 3;
        ctx.fillRect(x + 1, y + 2, 30, blind);
        ctx.fillStyle = lit ? "#09101c" : "#203747";
        ctx.fillRect(x, y, 1, 64);
        ctx.fillRect(x + 1, y + 43, 30, 2);
        ctx.fillRect(x + 1, y + 62, 30, 2);
        if (blind > 3) for (let j = 4; j < blind; j += 3) ctx.fillRect(x + 1, y + j, 30, 1);
        if (!lit) {
          ctx.fillStyle = "#a7c0c8";
          ctx.fillRect(x + 1, y + 46, 30, 1);
          ctx.fillRect(x + 1, y + 48, 30, 1);
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  return new THREE.MeshStandardMaterial({
    map: layer(false),
    emissiveMap: layer(true),
    emissive: 0xffffff,
    roughness: 0.14,
    metalness: 0.62,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
}

// 58 m 正方形沿对角线布置，双弧切去相对两角，顶部保留一道窄脊。
// 弧线、开口宽度及细部根据外观估算，非施工图尺寸。
const tip = 29 * Math.SQRT2;
const depth = (y: number) => tip - (tip - 0.52) * (y / 492) ** 2.25;
const hole = (y: number) => 18 + ((y - 439) * 9.5) / 33;

export function createSwfc() {
  const group = new THREE.Group();
  const glass = new MeshBuilder();
  const metal = new MeshBuilder();
  const edge = new MeshBuilder();
  const facade = glazing();
  const trim = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.54,
    side: THREE.DoubleSide,
  });
  const rim = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x409dff, roughness: 0.29 });
  const levels = Array.from({ length: 95 }, (_, i) => i * 4.5);
  levels.push(431, 435, 439, 445, 451, 457, 463, 469, 472, 474, 478, 482, 487, 491.5);

  for (const s of [-1, 1]) {
    const corner = (y: number, side: number) => v(side * (tip - depth(y)), y, s * depth(y));
    for (let i = 1; i < levels.length; i++) {
      const a = levels[i - 1]!,
        b = levels[i]!;
      const open = a >= 439 && b <= 472;
      const tint = [81, 171, 261, 351, 423, 478].includes(a) ? steel : white;
      for (const side of [-1, 1]) {
        const p = corner(a, side),
          q = corner(b, side);
        const r = v(open ? side * hole(a) : 0, a, p.z);
        const t = v(open ? side * hole(b) : 0, b, q.z);
        const uv = (pt: THREE.Vector3) => [pt.x / 48, pt.y / 72] as const;
        glass.quad(r, p, q, t, uv(r), uv(p), uv(q), uv(t), tint);
        const u = v(side * tip, a, 0),
          w = v(side * tip, b, 0);
        const stair = (pt: THREE.Vector3) => [(pt.z * side * Math.SQRT2) / 48, pt.y / 72] as const;
        glass.quad(p, u, w, q, stair(p), stair(u), stair(w), stair(q), tint);
        beam(metal, p, q, 1.08, silver);
        const offset = v(side * 0.18, 0, s * 0.55);
        beam(edge, p.clone().add(offset), q.clone().add(offset), 0.42, white);
        // The sky bridge and the observation gallery have projecting metal reveals.
        if (a === 474 || a === 435) {
          for (const lift of [0.16, 0.48]) {
            beam(metal, v(0, a + lift, p.z + s * 0.09), v(p.x, a + lift, p.z + s * 0.09), 0.17, silver);
          }
          for (let n = 1; n <= 17; n++) {
            const x = side * n * 1.5;
            beam(metal, v(x, a, p.z + s * 0.07), v(x, b, q.z + s * 0.07), 0.11, silver);
          }
        }
        if (open) {
          beam(edge, r, t, 0.82, silver);
          if (s > 0) {
            for (const f of [0.25, 0.5, 0.75]) {
              const start = r.clone().lerp(t, f);
              start.x -= 0.1 * side;
              beam(metal, start, v(start.x, start.y, -start.z), 0.21, silver);
            }
            metal.quad(r, v(r.x, a, -r.z), v(t.x, b, -t.z), t, [0, 0], [1, 0], [1, 1], [0, 1], steel);
          }
        }
      }
    }
    beam(metal, v(s * tip, 0, 0), v(s * tip, 491.5, 0), 0.86, silver);
    for (const y of [439, 472, 491.5]) {
      const width = y === 491.5 ? tip : hole(y);
      beam(edge, v(-width, y, s * depth(y)), v(width, y, s * depth(y)), 0.86, white);
    }
    for (const side of [-1, 1]) {
      const canopy = new THREE.Group();
      canopy.rotation.y = Math.atan2(side, s);
      const base = new MeshBuilder();
      base.box(0, 32, 30, 8, 0.54, 0, silver, 7);
      for (let i = -6; i <= 6; i++) base.box(i * 2, 29.35, 0.27, 0.7, 13.5, 0, steel);
      for (const k of [-1, 1]) base.box(k * 12, 34.5, 0.45, 0.45, 7, 0, silver);
      canopy.add(new THREE.Mesh(base.build(), trim));
      group.add(canopy);
    }
  }
  for (const y of [439, 472, 491.5]) {
    box(metal, silver, 0, y, 0, y === 491.5 ? 2 * tip : 2 * hole(y), 1, depth(y) * 2);
  }
  // White ribs of the lower bridge roof are visible from above and through the aperture.
  for (let i = -16; i <= 16; i++) {
    box(metal, steel, i, 439.55, 0, 0.86, 0.1, 7.4);
    box(metal, silver, i + 0.48, 439.66, 0, 0.095, 0.26, 7.9);
  }
  const curtain = new THREE.Mesh(glass.build(), facade);
  curtain.name = "curtain";
  group.add(curtain, new THREE.Mesh(metal.build(), trim), new THREE.Mesh(edge.build(), rim));
  const { room, lining } = gallery();
  return {
    group,
    room,
    setNight(night: number) {
      facade.emissiveIntensity = 0.42 * night;
      rim.emissiveIntensity = 3.2 * night;
      lining.emissiveIntensity = 0.03 + 0.18 * night;
    },
  };
}

// 100F 天阁。长廊下方能看见 97 层天桥顶棚，侧面保持开放视野。
function gallery() {
  const room = new THREE.Group();
  const shell = new MeshBuilder(),
    lamps = new MeshBuilder(),
    panes = new MeshBuilder();
  const lining = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.33,
    roughness: 0.35,
    emissive: 0x6a8298,
  });
  const pale = new THREE.Color(0x91aec6);
  const ice = new THREE.Color(0x99edff);
  const amber = new THREE.Color(0xffddaa);
  const half = 27.5;
  box(shell, graphite, 0, 3.75, 0, 55, 0.2, 5.5);
  box(shell, steel, 0, 3.58, 0, 55, 0.16, 2);
  // Lower sill of the trapezoid, 97F skylight and two tapering sides.
  box(shell, steel, 0, -35.6, 0, 39, 1, 18);
  box(shell, graphite, 0, -33.2, 0, 36, 3.8, 8);
  for (const side of [-1, 1]) {
    const matrix = new THREE.Matrix4().makeRotationZ(-side * 0.277).scale(new THREE.Vector3(9, 35, 9));
    shell.append(unit, matrix.setPosition(side * 27.5, -18.5, 0), steel, 1);
    for (let i = -18; i <= 18; i += 3) {
      if (side === 1) box(shell, pale, i, -31.2, 0, 0.4, 0.42, 8);
      box(shell, steel, i, -33.1, side * 3.95, 0.4, 3.8, 0.4);
    }
  }
  for (let i = -18; i <= 18; i++) {
    box(shell, silver, i, -31.2, 0, 0.1, 0.25, 8);
    box(shell, steel, i, -31.27, 0, 0.88, 0.12, 7.85);
  }
  for (const s of [-1, 1]) {
    box(shell, graphite, s * half, 1.8, 0, 0.25, 4, 6);
    for (const k of [-1, 1]) {
      box(shell, steel, s * 27.32, 1.22, k * 0.5, 0.15, 2.44, 0.98);
      box(shell, silver, s * 27.3, 1.25, k * 1.1, 0.22, 2.5, 0.12);
      box(shell, pale, s * 27.31, 1.64, k * 2, 0.2, 3.4, 1.42);
    }
    box(lamps, amber, s * 27.26, 2.57, 0, 0.14, 0.055, 2.35);
    box(shell, graphite, 0, -0.15, s * 0.68, 55, 0.29, 0.54);
    box(shell, graphite, 0, -0.15, s * 2.16, 55, 0.29, 1.02);
    box(shell, silver, 0, 0.14, s * 2.52, 55, 0.48, 0.34);
    box(shell, steel, 0, 3.38, s * 2.54, 55, 0.66, 0.34);
    box(shell, silver, 0, 1.02, s * 2.13, 55, 0.054, 0.065);
    box(shell, graphite, 0, 0.97, s * 2.13, 55, 0.048, 0.04);
    box(lamps, ice, 0, 0.18, s * 2.34, 55, 0.045, 0.025);
    box(lamps, amber, 0, 3.5, s * 1.05, 55, 0.05, 0.065);
    box(lamps, ice, 0, 3.06, s * 2.35, 55, 0.05, 0.03);
    for (const z of [0.41, 0.95, 1.65]) {
      box(shell, silver, 0, -0.04, s * z, 55, 0.08, 0.045);
    }
    box(panes, ice, 0, 1.7, s * 2.56, 55, 3, 0.018);
  }
  for (let i = -21; i <= 21; i++) {
    const x = 1.25 * i;
    box(shell, steel, x + 0.625, -0.08, 0, 0.084, 0.16, 3.42);
    for (const s of [-1, 1]) {
      box(shell, pale, x, -0.026, s * 0.68, 1.238, 0.052, 0.48);
      box(shell, steel, x, -0.026, s * 2.05, 1.238, 0.052, 0.74);
      box(shell, graphite, x + 0.625, 1.66, s * 2.5, 0.06, 3.28, 0.12);
      box(shell, silver, x + 0.625, 0.58, s * 2.13, 0.036, 0.87, 0.045);
      box(shell, silver, x + 0.625, 1.01, s * 2.31, 0.041, 0.04, 0.37);
      if (i % 3 === 0) {
        // Slanted glazing supports form the repeating inward taper of the sky corridor.
        beam(shell, v(x, 0, s * 2.47), v(x, 3.47, s * 1.99), 0.18, pale);
        beam(shell, v(x, 2.92, s * 2.07), v(x, 3.59, s * 1.54), 0.21, pale);
        box(lamps, amber, x, 3.57, s * 1.35, 0.23, 0.12, 0.23);
      }
    }
    box(shell, steel, x, 3.61, 0, 0.056, 0.1, 5.3);
    box(shell, graphite, x, 3.52, 0, 1.22, 0.048, 1.94);
    for (const side of [-1, 1]) {
      box(shell, steel, x, 1.85, side * 2.49, 1.25, 0.05, 0.08);
      box(shell, graphite, x, 0.31, side * 2.33, 1.24, 0.12, 0.04);
      box(lamps, ice, x, 0.01, side * 1.73, 0.14, 0.012, 0.055);
    }
    box(lamps, white, x, 3.48, 0, 0.042, 0.046, 1.42);
  }
  for (const z of [-1.3, 0, 1.3]) box(panes, ice, 0, -0.046, z, 55, 0.082, z === 0 ? 0.8 : 0.68);
  room.add(
    new THREE.Mesh(shell.build(), lining),
    new THREE.Mesh(
      lamps.build(),
      new THREE.MeshBasicMaterial({ vertexColors: true, color: white.clone().multiplyScalar(2.1) }),
    ),
    new THREE.Mesh(
      panes.build(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        roughness: 0.1,
        metalness: 0.36,
      }),
    ),
  );
  return { room, lining };
}

export function canWalkSw(x: number, z: number) {
  return Math.abs(x) < 26.87 && Math.abs(z) < 1.79;
}
