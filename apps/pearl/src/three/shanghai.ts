import { ContactShadows } from "./finishes";
import * as THREE from "three";
import { MeshBuilder } from "./builder";
import { createFacadeTextures } from "./textures";

const TAU = Math.PI * 2;
const color = (hex: string) => new THREE.Color(hex);
const point = (a: number, r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);

// Gensler's 120° twist and exponential taper. A second harmonic rounds the
// triangle, with a recessed fold at the joint of the two ends of the curtain.
function shell(u: number, y: number, offset = 0) {
  const a = u * TAU;
  const fold = Math.max(0, 1 - Math.min(u, 1 - u) * 48);
  const r = 55 * Math.pow(0.5586, y / 605) * (1 - 0.125 * fold) + offset;
  const p = point(a, r, y).add(point(-2 * a, 0.147 * r, 0));
  return p.applyAxisAngle(UP, (-TAU * y) / (3 * 605) + 0.61);
}
const UP = new THREE.Vector3(0, 1, 0);
const crown = (u: number) => 586 + 46 * (1 - u * u);
const steel = color("#bed1dc");
const slate = color("#213547");
const light = color("#91dfff");
const white = color("#ffffff");

function texture(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  draw(canvas.getContext("2d")!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function drum(b: MeshBuilder, radius: number, y: number, h: number, c: THREE.Color) {
  const g = new THREE.CylinderGeometry(radius, radius, h, 96);
  b.append(g, new THREE.Matrix4().makeTranslation(0, y + h / 2, 0), c, 1);
  g.dispose();
}

function surface(b: MeshBuilder, smooth = false) {
  return new THREE.Mesh(
    b.build(smooth),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.46,
      roughness: 0.31,
      side: THREE.DoubleSide,
    }),
  );
}

export function createShanghai() {
  const group = new THREE.Group();
  const decks = new MeshBuilder();
  const frame = new MeshBuilder();
  const leds = new MeshBuilder();
  const inner = new MeshBuilder();
  const outer = new MeshBuilder();
  const cols = 144;
  const ring = (height: (u: number) => number, offset = 0) =>
    Array.from({ length: cols + 1 }, (_, j) => shell(j / cols, height(j / cols), offset));

  // Nine independent cylindrical volumes, separated by mechanical floors.
  const levels = [0, 67, 127, 188, 249, 311, 375, 440, 505, 583];
  for (let i = 1; i < levels.length; i++) {
    const bottom = levels[i - 1]!;
    const top = levels[i]!;
    const radius = 44 * Math.pow(0.5586, top / 605);
    inner.grid(
      [bottom, top].map((y) => Array.from({ length: 97 }, (_, j) => point((j * TAU) / 96, radius, y))),
      white,
      (_, j, p) => [j / 16, p.y / 72],
    );
    drum(decks, radius + 0.25, top - 6, 6, slate);
    for (const d of [0, 2, 4]) drum(decks, radius + 0.5, top - d, 0.34, steel);
    for (let j = 0; j < 24; j++) {
      const p = shell(j / 24, top, -0.8);
      const a = Math.atan2(p.z, p.x);
      const len = Math.hypot(p.x, p.z) - radius;
      const mid = point(a, radius + len / 2, top);
      frame.box(mid.x, mid.z, len, 0.6, 1.4, -a, steel, top - 1.4);
    }
    leds.grid([ring(() => top - 0.45, 0.06), ring(() => top, 0.06)], light, () => [0, 0]);
  }
  const windows = createFacadeTextures();
  windows.flood.dispose();
  const office = new THREE.MeshStandardMaterial({
    map: windows.map,
    color: "#83acc7",
    emissive: white,
    emissiveMap: windows.windows,
    roughness: 0.39,
    metalness: 0.45,
  });
  group.add(new THREE.Mesh(inner.build(true), office));

  // The curtain continues above the last occupied level as an open spiral.
  const rows = Array.from({ length: 117 }, (_, i) => ring(() => 5 * i));
  for (let i = 1; i <= 10; i++) rows.push(ring((u) => 580 + ((crown(u) - 580) * i) / 10));
  outer.grid(rows, white, (_, j, p) => [j / 8, p.y / 9]);
  const glazing = texture((ctx) => {
    ctx.fillStyle = "#568aa7";
    ctx.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 3 ? "#56859a" : "#6391a3";
      ctx.fillRect(i * 128, 0, 128, 256);
      ctx.fillStyle = "#c7e4ed";
      ctx.fillRect(i * 128, 0, 6, 256);
    }
    for (const y of [0, 128]) {
      ctx.fillStyle = "#284658";
      ctx.fillRect(0, y, 1024, 4);
      ctx.fillStyle = "#bfd2d9";
      ctx.fillRect(0, y + 4, 1024, 2);
    }
  });
  const glass = new THREE.MeshStandardMaterial({
    map: glazing,
    transparent: true,
    opacity: 0.68,
    metalness: 0.65,
    roughness: 0.145,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const curtain = new THREE.Mesh(outer.build(true), glass);
  curtain.name = "curtain";
  group.add(curtain);

  for (let i = 0; i < cols; i++) {
    const u = i / cols;
    const joint = i === 0 || i === 3 || i === cols - 3;
    const strip = (t: number) =>
      [u, u + (joint ? 0.003 : 0.00065)].map((v) =>
        shell(v, THREE.MathUtils.lerp(joint ? 0 : 583, crown(v), t), 0.15),
      );
    const n = joint ? 126 : 10;
    (joint ? leds : frame).grid(
      Array.from({ length: n + 1 }, (_, j) => strip(j / n)),
      joint ? light : steel,
      () => [0, 0],
    );
  }
  leds.grid([ring((u) => crown(u) - 1, 0.12), ring(crown, 0.12)], light, () => [0, 0]);
  frame.grid([ring(crown), ring(crown, -1)], steel, () => [0, 0]);
  drum(decks, 13, 583, 10, slate);
  drum(decks, 13.3, 593, 0.8, steel);
  // L129 roof plant and perimeter trusses. Interpretive geometry based on
  // CTBUH "Structural Design Challenges of Shanghai Tower", crown section.
  const bar = new THREE.BoxGeometry().toNonIndexed();
  const member = (p: THREE.Vector3, q: THREE.Vector3, width: number, paint: THREE.Color) => {
    const axis = q.clone().sub(p);
    frame.append(
      bar,
      new THREE.Matrix4().compose(
        p.clone().lerp(q, 0.5),
        new THREE.Quaternion().setFromUnitVectors(UP, axis.clone().normalize()),
        new THREE.Vector3(width, axis.length(), width),
      ),
      paint,
      1,
    );
  };
  for (let i = 0; i < 36; i++) {
    const u = i / 36,
      v = (i + 1) / 36;
    const cap = crown(u) - 0.65;
    const foot = shell(u, 583, -0.55),
      head = shell(u, cap, -0.55);
    member(foot, head, 0.33, steel);
    const sections = Math.ceil((cap - 583) / 6);
    for (let j = 0; j < sections; j++) {
      const y = 583 + ((cap - 583) * j) / sections,
        Y = 583 + ((cap - 583) * (j + 1)) / sections;
      member(shell(u, y, -0.56), shell(v, Math.min(y, crown(v) - 0.65), -0.56), 0.2, steel);
      member(shell(u, y, -0.65), shell(v, Math.min(Y, crown(v) - 0.45), -0.65), 0.15, steel);
    }
    const a = Math.atan2(foot.z, foot.x);
    member(point(a, 17.4, 583), shell(u, Math.min(cap, 596), -0.65), 0.43, slate);
    const p = point(a, 11.9, 594);
    frame.box(p.x, p.z, 0.17, 0.17, 1.15, -a, steel, 593.8);
    member(p.clone().setY(594.95), point(a + TAU / 36, 11.9, 594.95), 0.1, steel);
  }
  bar.dispose();
  // Cooling units, louvres, rooftop service rails, and concentric maintenance deck.
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    const p = point(a, 17.8, 583.35);
    frame.box(p.x, p.z, 5.3, 6.8, 3.6, -a, steel, p.y);
    frame.box(p.x, p.z, 4.9, 6.4, 0.18, -a, slate, 586.95);
    for (let j = -5; j <= 5; j++) {
      const q = p.clone().add(point(a + TAU / 4, j * 0.55, 0));
      frame.box(q.x, q.z, 4.8, 0.19, 0.22, -a, steel, 587.14);
    }
  }
  for (let i = 0; i < 9; i++) drum(decks, 13.15, 584 + i, 0.21, steel);
  drum(decks, 10.8, 593.8, 0.29, slate);
  drum(decks, 8.8, 594.1, 0.4, steel);
  drum(decks, 7.9, 594.5, 0.18, slate);
  for (let j = -4; j <= 4; j++)
    frame.box(0, j * 1.56, 2 * Math.sqrt(58 - j * j * 2.44), 0.18, 0.25, 0, steel, 594.68);
  drum(decks, 65, 0, 0.45, steel);
  for (let i = 0; i < 3; i++) {
    const a = (TAU * (i + 0.5)) / 3 - 0.61;
    const p = point(a, 49, 0);
    frame.box(p.x, p.z, 19, 29, 0.7, -a, steel, 9);
    for (const d of [-12, 12]) {
      const q = point(a, 56, 0).add(point(a + TAU / 4, d, 0));
      frame.box(q.x, q.z, 0.7, 0.7, 9, -a, steel);
    }
  }
  const trim = surface(leds, true);
  group.add(surface(decks), surface(frame, true), trim);
  const room = observatory();
  function setNight(night: number) {
    office.emissiveIntensity = 1.45 * night;
    glass.opacity = 0.61 - night * 0.16;
    trim.material.emissive.set("#5acaff").multiplyScalar(3.4 * night);
  }
  setNight(0);
  return { group, room, setNight };
}

// Fold all eight identical column and seating bays into one collision sector.
export function canWalkSh(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r < 12.55 || r > 21.4) return false;
  const sector = TAU / 8,
    a = (Math.atan2(z, x) + TAU) % sector;
  const column = Math.min(a, sector - a);
  if (Math.hypot(r * Math.cos(column) - 16.2, r * Math.sin(column)) < 0.89) return false;
  const bench = a - sector / 2;
  return Math.abs(r * Math.cos(bench) - 14.4) > 0.71 || Math.abs(r * Math.sin(bench)) > 2.08;
}
function observatory() {
  const room = new THREE.Group();
  const fit = new MeshBuilder();
  const lights = new MeshBuilder();
  const panes = new MeshBuilder();
  const floor = new MeshBuilder();
  const rail = new MeshBuilder();
  const ceiling = 4.65;
  const silver = color("#e4e5e1");
  const bronze = color("#cba47a");
  const warm = color("#ffe5be");
  const circle = (r: number, y: number) => Array.from({ length: 145 }, (_, i) => point((TAU * i) / 144, r, y));
  const band = (b: MeshBuilder, r: number, y: number, h: number, c: THREE.Color) =>
    b.grid([circle(r, y), circle(r, y + h)], c, () => [0, 0]);
  const disc = (b: MeshBuilder, r: number, w: number, y: number, c: THREE.Color) =>
    b.grid([circle(r, y), circle(r + w, y)], c, (_, __, p) => [p.x / 8, p.z / 2]);
  disc(floor, 10, 11.8, 0, white);
  disc(fit, 10, 11.8, ceiling, silver);
  band(fit, 12.1, 0, ceiling, slate);
  for (const r of [13.4, 17.9, 21.2]) {
    disc(fit, r - 0.12, 0.34, ceiling - 0.02, slate);
    disc(lights, r, 0.1, ceiling - 0.05, warm);
    disc(fit, r, 0.055, 0.012, bronze);
  }
  for (const y of [0.12, 3.6, 4.43]) band(lights, 12.14, y, 0.048, warm);

  // The inner guard glass and outer curtain are separate layers.
  const edge = (y: number) =>
    circle(1, y).map((_, i) => {
      const p = shell(i / 144, 546 + y);
      p.y = y;
      return p;
    });
  // Match each outer curtain point to its own polar angle on the inner deck.
  for (const y of [-41, ceiling]) {
    const rim = edge(y);
    const inside = rim.map((p) => point(Math.atan2(p.z, p.x), 21.76, y));
    fit.grid([inside, rim], y > 0 ? steel : slate, () => [0, 0]);
  }
  panes.grid([edge(-41), edge(ceiling)], white, () => [0, 0]);
  band(panes, 21.8, 0, 1.09, white);
  band(rail, 21.8, 0, 0.12, steel);
  band(rail, 21.8, 1.06, 0.06, steel);
  disc(rail, 21.76, 0.08, 1.12, steel);
  const shadows = new ContactShadows();
  const bottom = edge(-41);
  const top = edge(ceiling);
  for (let i = 0; i < 72; i++) {
    const p = bottom[2 * i]!;
    const a = (TAU * i) / 72;
    const q = top[2 * i]!;
    const axis = q.clone().sub(p);
    const mullion = new THREE.BoxGeometry(0.15, axis.length(), 0.13);
    fit.append(
      mullion,
      new THREE.Matrix4().compose(
        p.clone().lerp(q, 0.5),
        new THREE.Quaternion().setFromUnitVectors(UP, axis.normalize()),
        new THREE.Vector3(1, 1, 1),
      ),
      slate,
      1,
    );
    mullion.dispose();
    const foot = point(a, 21.8, 0);
    rail.box(foot.x, foot.z, 0.078, 0.035, 1.07, -a, steel);
    const seam = point(a, 12.16, 0);
    fit.box(seam.x, seam.z, 0.04, 0.022, ceiling, -a, bronze);
    const led = point(a, 19.8, ceiling - 0.08);
    lights.box(led.x, led.z, 0.14, 0.14, 0.06, -a, warm, led.y);
    const line = point(a, 17, 0);
    fit.box(line.x, line.z, 9.56, 0.018, 0.005, -a, slate);
    if (i % 9) continue;
    const column = point(a, 16.2, 0);
    shadows.add(column.x, column.z, 2.45, 2.45);
    const g = new THREE.CylinderGeometry(0.55, 0.44, ceiling, 24);
    fit.append(g, new THREE.Matrix4().makeTranslation(column.x, ceiling / 2, column.z), silver, 1);
    g.dispose();
    for (const y of [0.07, 3.96, 4.08]) {
      const collar = new THREE.CylinderGeometry(0.56, 0.56, 0.065, 32);
      (y === 3.96 ? lights : fit).append(
        collar,
        new THREE.Matrix4().makeTranslation(column.x, y, column.z),
        y === 3.96 ? warm : bronze,
        1,
      );
      collar.dispose();
    }
    const bench = point(a + TAU / 16, 14.4, 0);
    for (let j = -8; j <= 8; j++) {
      const slat = point(a + TAU / 16 + Math.PI / 2, j * 0.2, 0).add(bench);
      fit.box(slat.x, slat.z, 0.76, 0.19, 0.038, -a - TAU / 16, bronze, 0.46);
    }
    lights.box(bench.x, bench.z, 0.54, 3.2, 0.025, -a - TAU / 16, warm, 0.31);
    shadows.add(bench.x, bench.z, 1.7, 5.6, -a - TAU / 16);
    fit.box(bench.x, bench.z, 0.52, 3.2, 0.36, -a - TAU / 16, slate);
    fit.box(bench.x, bench.z, 0.76, 3.5, 0.1, -a - TAU / 16, bronze, 0.36);
  }

  shadows.attach(room);
  const tiles = texture((ctx) => {
    ctx.fillStyle = "#758186";
    ctx.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 3 ? "#c9cdcb" : "#c4c9ca";
        ctx.fillRect(i * 128, j * 128, 127, 127);
      }
  });
  const sign = texture((ctx) => {
    ctx.fillStyle = "#112534";
    ctx.fillRect(0, 0, 1024, 256);
    ctx.fillStyle = "#ffd8a2";
    ctx.font = "bold 140px sans-serif";
    ctx.fillText("118", 48, 178);
    ctx.fillStyle = "#ffffff";
    ctx.font = "68px sans-serif";
    ctx.fillText("上海之巅观光厅", 380, 125);
    ctx.font = "34px sans-serif";
    ctx.fillText("TOP OF SHANGHAI    /    546 M", 384, 185);
  });
  const signage = new MeshBuilder();
  signage.grid([circle(12.22, 1.26), circle(12.22, 3.66)], white, (i, j) => [-j / 18, i]);
  const structure = surface(fit);
  structure.material.emissive.set("#252a30");
  room.add(
    structure,
    surface(rail, true),
    new THREE.Mesh(
      floor.build(),
      new THREE.MeshStandardMaterial({
        map: tiles,
        roughness: 0.26,
        metalness: 0.15,
        side: THREE.DoubleSide,
        emissive: "#333539",
      }),
    ),
    new THREE.Mesh(signage.build(true), new THREE.MeshBasicMaterial({ map: sign })),
    new THREE.Mesh(
      lights.build(true),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        color: new THREE.Color(2, 2, 2),
      }),
    ),
    new THREE.Mesh(
      panes.build(true),
      new THREE.MeshStandardMaterial({
        color: "#88cdee",
        transparent: true,
        opacity: 0.065,
        metalness: 0.85,
        roughness: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  return room;
}
