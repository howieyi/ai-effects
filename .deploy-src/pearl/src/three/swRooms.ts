import { ContactShadows } from "./finishes";
import * as THREE from "three";
import { MeshBuilder } from "./builder";
import { mulberry32 } from "./random";
import type { WalkFloor } from "./walk";

const ink = new THREE.Color("#172536"),
  pearl = new THREE.Color("#e6e5df"),
  brass = new THREE.Color("#bd9767"),
  stone = new THREE.Color("#adaeaa"),
  blue = new THREE.Color("#63839e"),
  metal = new THREE.Color("#768697"),
  wood = new THREE.Color("#643d29"),
  warm = new THREE.Color("#ffe4af");
const exhibitX = [-9, 0, 9];
const tables = [-12, -6, 0, 6, 12];
const brochure = "https://swfc-shanghai.com/pdf/swfc_project_brochure_cn.pdf#page=6";

// The same positions drive the furniture and its padded walking boundaries.
function hallWalk(x: number, z: number) {
  if (Math.abs(x) > 24.2 || Math.abs(z) > 6.85) return false;
  if (Math.abs(z) < 1.22 && exhibitX.some((a) => Math.abs(x - a) < 2.36)) return false;
  if (Math.abs(z - 4.55) < 1.03 && tables.some((a) => Math.abs(x - a) < 1.5)) return false;
  return !(x < -18.35 && x > -23.8 && Math.abs(z) < 4.56);
}
export const swRooms: WalkFloor[] = [
  {
    floor: 94,
    height: 423,
    name: "观光大厅",
    description: "走过双层高的落地窗，看看中央展台上的城市模型，或在咖啡区眺望黄浦江。",
    spawn: [-14.4, -3.3, 1.91, -0.02],
    canWalk: hallWalk,
    build: () => observatory(false),
    sources: [brochure, "https://sight.qunar.com/9649"],
  },
  {
    floor: 97,
    height: 439,
    name: "观光天桥",
    description: "沿白色梁柱间的天桥漫步，抬头透过玻璃顶棚看向上方的观光天阁。",
    spawn: [-13, 0, 1.25, 0.15],
    canWalk: (x, z) => Math.abs(x) <= 17.2 && Math.abs(z) <= 3.22,
    build: () => observatory(true),
    sources: [brochure],
  },
];

// 94F dimensions use the published 760 m² area and 8 m height. Interior
// fittings are interpretive. 97F sits at the bottom of the trapezoid.
function observatory(bridge: boolean) {
  const group = new THREE.Group();
  const fit = new MeshBuilder(),
    lights = new MeshBuilder(),
    glass = new MeshBuilder();
  const unit = new THREE.BoxGeometry().toNonIndexed();
  const box = (b: MeshBuilder, c: THREE.Color, x: number, y: number, z: number, w: number, h: number, d: number) =>
    b.append(unit, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z), c, 1);
  const length = bridge ? 36 : 50,
    width = bridge ? 8 : 15.2,
    height = bridge ? 3.9 : 8;
  const X = length / 2,
    Z = width / 2;
  const rnd = mulberry32(bridge ? 97 : 94);
  const tiles = bridge ? 8 : 16;
  box(fit, ink, 0, -0.18, 0, length, 0.3, width);
  for (let x = -X; x < X; x++)
    for (let k = 0; k < tiles; k++)
      box(
        fit,
        stone.clone().multiplyScalar(0.89 + rnd() * 0.11),
        x + 0.5,
        -0.021,
        ((k + 0.5) * width) / tiles - Z,
        0.995,
        0.042,
        width / tiles - 0.005,
      );

  // Glazed walls, continuous handrails, sill lighting, double sliding doors.
  for (const sign of [-1, 1]) {
    box(glass, pearl, 0, height / 2, sign * Z, length, height, 0.012);
    box(fit, metal, 0, 0.09, sign * Z, length, 0.18, 0.23);
    box(fit, metal, 0, 1.06, sign * (Z - 0.32), length, 0.046, 0.065);
    box(lights, warm, 0, 0.066, sign * (Z - 0.14), length, 0.044, 0.04);
    box(fit, bridge ? pearl : ink, sign * X, height / 2, 0, 0.3, height, width + 0.2);
    for (const side of [-1, 1]) {
      box(fit, metal, sign * (X - 0.18), 1.3, side * 0.66, 0.12, 2.6, 1.3);
      box(fit, ink, sign * (X - 0.23), 1.35, side * 1.36, 0.18, 2.7, 0.08);
      box(lights, warm, sign * (X - 0.33), 1.32, side * 1.36, 0.02, 2.62, 0.015);
    }
    box(fit, ink, sign * (X - 0.24), 2.92, 0, 0.16, 0.52, 2.8);
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 160;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#10202a";
    ctx.fillRect(0, 0, 1024, 160);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 78px sans-serif";
    ctx.fillText(bridge ? "97   观光天桥" : "94   观光大厅", 38, 107);
    ctx.font = "42px sans-serif";
    ctx.fillText(bridge ? "SKY WALK   439 m" : "SKY ARENA   423 m", 554, 98);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 0.43), new THREE.MeshBasicMaterial({ map }));
    label.rotation.y = (-sign * Math.PI) / 2;
    label.position.set(sign * (X - 0.33), 2.92, 0);
    group.add(label);
    for (let i = -X; i <= X; i += bridge ? 1.5 : 1.25) {
      box(fit, metal, i, height / 2, sign * Z, 0.047, height, 0.13);
      box(fit, metal, i, 0.56, sign * (Z - 0.32), 0.042, 1.08, 0.04);
    }
    if (!bridge) {
      box(fit, metal, 0, 3.67, sign * Z, length, 0.13, 0.21);
      box(fit, metal, 0, 6.9, sign * Z, length, 0.1, 0.22);
    }
  }

  const shadows = new ContactShadows();
  if (bridge) {
    // Skylights, sliding rails and the underside of the 100F span overhead.
    box(glass, pearl, 0, height, 0, length, 0.025, width);
    for (const z of [-3.8, -1.3, 1.3, 3.8]) {
      box(fit, metal, 0, height, z, length, 0.15, 0.14);
      box(lights, pearl, 0, height - 0.09, z, length, 0.034, 0.044);
    }
    for (let x = -18; x <= 18; x += 3) {
      box(fit, pearl, x, height - 0.16, 0, 0.39, 0.42, width);
      box(fit, metal, x + 1.5, height, 0, 0.086, 0.12, width);
      for (const s of [-1, 1]) {
        shadows.add(x, s * 3.8, 1.45, 1.65);
        box(fit, pearl, x, height / 2, 3.89 * s, 0.42, height, 0.56);
        box(fit, pearl, x, height - 0.35, 3.52 * s, 0.47, 0.42, 1);
        box(lights, pearl, x, height - 0.39, 2 * s, 0.16, 0.03, 1.05);
      }
    }
    box(fit, blue, 0, 34.6, 0, 55, 2.4, 6);
    for (let i = -26; i <= 26; i += 2) box(fit, metal, i, 33.33, 0, 0.22, 0.22, 6);
    for (const s of [-1, 1]) {
      // Sloped inner walls of the cutout rise on both sides of the bridge.
      const m = new THREE.Matrix4().makeRotationZ(-s * 0.277).scale(new THREE.Vector3(3.6, 35, 8));
      fit.append(unit, m.setPosition(s * 24.6, 16.6, 0), blue, 1);
    }
  } else {
    box(fit, ink, 0, height + 0.15, 0, length, 0.3, width);
    for (let x = -25; x <= 25; x += 5) {
      box(fit, metal, x, 7.87, 0, 0.22, 0.26, width);
      for (const s of [-1, 1]) {
        box(fit, metal, x, 4, s * 7.5, 0.46, 8, 0.45);
        box(fit, ink, x, 4, s * 7.25, 0.24, 8, 0.08);
      }
    }
    for (const z of [-6, -3, 0, 3, 6]) {
      box(fit, metal, 0, 7.51, z, length, 0.082, 0.09);
      for (let i = -24; i <= 24; i += 2) {
        box(fit, ink, i, 7.36, z, 0.21, 0.28, 0.21);
        box(lights, warm, i, 7.21, z, 0.18, 0.024, 0.18);
      }
    }
    // Illuminated architectural models under glass vitrines.
    for (const a of exhibitX) {
      shadows.add(a, 0, 7.3, 3.1);
      box(fit, ink, a, 0.36, 0, 4, 0.72, 1.72);
      box(fit, brass, a, 0.74, 0, 4, 0.04, 1.72);
      box(lights, warm, a, 0.785, 0, 3.96, 0.052, 1.68);
      for (let j = -9; j <= 9; j++)
        for (let k = -3; k <= 3; k++) {
          const h = 0.08 + rnd() ** 3 * 0.76;
          if (k === 0 && j % 4 === 0) continue;
          box(fit, rnd() > 0.26 ? pearl : brass, a + j * 0.2, 0.81 + h / 2, k * 0.21, 0.132, h, 0.153);
        }
      box(glass, pearl, a, 1.28, 0, 4, 0.96, 1.72);
    }
    // Cafe tables, armchairs, counter and suspended shelf.
    for (const a of tables) {
      shadows.add(a, 4.55, 3.9, 2.4);
      box(fit, ink, a, 0.39, 4.55, 0.12, 0.78, 0.12);
      box(fit, wood, a, 0.79, 4.55, 0.83, 0.075, 1.05);
      for (const s of [-1, 1]) {
        box(fit, wood, a + s * 0.83, 0.24, 4.55, 0.51, 0.48, 0.59);
        box(fit, brass, a + s * 0.83, 0.49, 4.55, 0.54, 0.08, 0.62);
        box(fit, wood, a + s * 1.08, 0.72, 4.55, 0.092, 0.56, 0.62);
        box(fit, pearl, a + s * 0.21, 0.9, 4.55, 0.086, 0.145, 0.086);
      }
    }
    shadows.add(-21.1, 0, 8.5, 13);
    box(fit, wood, -21.1, 0.55, 0, 4.6, 1.1, 8);
    box(fit, ink, -21.1, 1.12, 0, 4.87, 0.12, 8.3);
    box(fit, brass, -21.1, 2.99, 0, 4.8, 0.1, 8.25);
    for (const x of [-23, -19.2]) for (const z of [-3.85, 3.85]) box(fit, brass, x, 2, z, 0.07, 1.96, 0.07);
    for (let j = -3; j <= 3; j++) {
      box(lights, warm, -19, 2.91, j, 0.1, 0.06, 0.54);
      for (let k = 0; k < 5; k++) box(fit, k % 2 ? pearl : brass, -19.8 + k * 0.15, 1.34, j, 0.1, 0.32, 0.12);
    }
  }
  shadows.attach(group);
  unit.dispose();
  group.add(
    new THREE.Mesh(
      fit.build(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.32,
        metalness: 0.29,
        emissive: "#33343c",
      }),
    ),
    new THREE.Mesh(
      lights.build(),
      new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.6, 1.6) }),
    ),
    new THREE.Mesh(
      glass.build(),
      new THREE.MeshStandardMaterial({
        transparent: true,
        opacity: 0.075,
        roughness: 0.08,
        metalness: 0.53,
        depthWrite: false,
      }),
    ),
  );
  return group;
}
