import * as THREE from "three";
import { TOWERS, TOWER_IDS } from "../data/towers";
import { MeshBuilder } from "./builder";
import { mulberry32, pick } from "./random";
import { traffic, type Lane } from "./streets";

const tau = Math.PI * 2;
const color = (c: string) => new THREE.Color(c);
const asphalt = color("#393f46"),
  chalk = color("#e1e0d5"),
  basalt = color("#26323a"),
  brass = color("#bca16f");
const leaves = ["#235237", "#46672e", "#305b38", "#6e843f", "#53773e", "#375d32"].map(color);

export function createPlazas() {
  const rnd = mulberry32(2026);
  const group = new THREE.Group(),
    site = new MeshBuilder(),
    lamps = new MeshBuilder();
  const lanes: Lane[] = [];
  const signs: THREE.MeshBasicMaterial[] = [];
  const crown = new THREE.IcosahedronGeometry(1, 0);
  const trunk = new THREE.CylinderGeometry(0.09, 0.18, 1, 6);
  function tree(p: THREE.Vector3) {
    const size = 0.72 + rnd() * 0.59;
    site.append(
      trunk,
      new THREE.Matrix4().makeScale(size, 4 * size, size).setPosition(p.x, p.y + 2 * size, p.z),
      color("#4c382c"),
      1,
    );
    for (let i = 0; i < 28; i++) {
      const a = i * 2.4,
        r = size * 1.88 * Math.sqrt(i / 28),
        k = (0.68 + rnd() * 0.87) * size;
      const pos = p
        .clone()
        .add(new THREE.Vector3(Math.sin(a) * r, 5.45 * size - r + rnd() * 0.8, Math.cos(a) * r));
      site.append(
        crown,
        new THREE.Matrix4()
          .makeRotationY(a)
          .scale(new THREE.Vector3(k, k * 1.24, k))
          .setPosition(pos),
        pick(rnd, leaves),
        1,
      );
    }
  }
  for (const id of TOWER_IDS) {
    const t = TOWERS[id];
    const sh = id === "shanghai",
      jin = id === "jinmao";
    const heading = sh ? Math.PI / 6 + 0.61 : t.rotation + (jin ? Math.PI : Math.PI / 4);
    const sides = sh ? 3 : jin ? 8 : 4;
    const stone = color(sh ? "#adb7bf" : jin ? "#b6a997" : "#979fa2");
    const pavement = sh ? 0.49 : 0.23;
    const at = (a: number, r: number, y: number, x = 0) =>
      new THREE.Vector3(t.x + Math.sin(a) * r + Math.cos(a) * x, y, t.z + Math.cos(a) * r - Math.sin(a) * x);
    function radius(a: number) {
      if (sh) return 73 - 3 * Math.cos(3 * (a - heading));
      const angle = a - heading;
      if (jin) return 49 / Math.cos(Math.asin(Math.sin(4 * angle)) / 4);
      return 46 / Math.pow(Math.cos(angle) ** 6 + Math.sin(angle) ** 6, 1 / 6);
    }
    const route = (a: number, offset: number, y: number) => at(a, radius(a) + offset, y);
    for (const offset of [2.3, 6.8]) lanes.push((a) => route(a, offset, 0.13));
    const count = sides * (sh ? 80 : jin ? 24 : 48);
    for (let i = 0; i < count; i++) {
      const a = heading + (tau * i) / count,
        b = heading + (tau * (i + 1)) / count;
      const distance = (Math.abs(Math.sin(((a + b - 2 * heading) * sides) / 4)) * 2 * radius(a)) / sides;
      const quad = (r: number, R: number, y: number, Y: number, c: THREE.Color) => {
        site.quad(
          route(a, r, y),
          route(a, R, Y),
          route(b, R, Y),
          route(b, r, y),
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
          c,
        );
      };
      site.quad(
        at(a, 8, pavement),
        route(a, 0, pavement),
        route(b, 0, pavement),
        at(b, 8, pavement),
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        stone,
      );
      quad(0, 0, pavement, 0.1, basalt);
      quad(0, 9, 0.1, 0.1, asphalt);
      quad(9, 9, 0.1, pavement, basalt);
      quad(9, 15, pavement, pavement, stone);
      quad(15, 15, 0, pavement, basalt);
      for (const d of [-7, -3, -0.6, 9.5, 14.4]) quad(d, d + 0.17, pavement + 0.01, pavement + 0.01, basalt);
      for (const d of [0.28, 8.55]) quad(d, d + 0.12, 0.115, 0.115, chalk);
      if (distance < 2.25) {
        for (let j = 0; j < 10; j++) quad(0.52 + j * 0.82, 0.93 + j * 0.82, 0.119, 0.119, chalk);
      } else if (i % 2 === 0) quad(4.43, 4.57, 0.115, 0.115, brass);
      if (distance > 6) {
        quad(11, 14, pavement + 0.02, pavement + 0.02, leaves[0]!);
        if (i % 3 === 0) tree(route(a, 12.5, pavement));
      }
      if (i % 12 === 4) {
        const p = route(a, -1, pavement);
        site.box(p.x, p.z, 0.13, 0.13, 5, a, basalt, p.y);
        site.box(p.x, p.z, 0.33, 1.3, 0.13, a, basalt, p.y + 5);
        lamps.box(p.x, p.z, 0.32, 1.25, 0.05, a, chalk, p.y + 4.95);
      }
    }
    // Forecourt walls, planter beds, bilingual entrance pylons and canopy fascia.
    const canvas = document.createElement("canvas");
    canvas.width = 1536;
    canvas.height = 288;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = jin ? "#392e24" : "#102534";
    ctx.fillRect(0, 0, 1536, 288);
    ctx.fillStyle = "#ffe7b6";
    ctx.fillRect(0, 0, 1536, 8);
    ctx.textAlign = "center";
    ctx.font = "600 144px sans-serif";
    ctx.fillText(t.name.split("").join("  "), 768, 158, 1440);
    ctx.fillStyle = "#ffffff";
    ctx.font = "54px sans-serif";
    ctx.fillText(t.en.toUpperCase().split("").join(" "), 768, 249, 1430);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map });
    signs.push(mat);
    const panel = (p: THREE.Vector3, a: number, w: number, h: number) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.rotation.y = a;
      mesh.position.copy(p);
      group.add(mesh);
    };
    for (let i = 0; i < sides; i++) {
      const a = heading + (tau * i) / sides;
      const edge = sh ? 58.5 : jin ? 39 : 36;
      const top = sh ? 9 : jin ? 6.2 : 7;
      const p = at(a, edge, top);
      site.box(p.x, p.z, 12.4, 0.4, 2.32, a, basalt, top - 1.47);
      panel(at(a, edge + 0.22, top - 0.3), a, 12.3, 2.29);
      // Recessed vestibule, transoms and paired sliding doors beneath the canopy.
      const front = sh ? 51 : jin ? 33 : 30.5;
      const post = (
        x: number,
        r: number,
        y: number,
        w: number,
        h: number,
        depth: number,
        c: THREE.Color,
        b = site,
      ) => {
        const pos = at(a, r, y, x);
        b.box(pos.x, pos.z, w, depth, h, a, c, y);
      };
      post(0, front - 1, pavement, 15, top - pavement, 2, basalt);
      for (let j = -4; j <= 4; j++) {
        const x = j * 1.58;
        post(x, front + 0.04, pavement, 1.49, 3.83, 0.08, color(j % 2 ? "#365467" : "#264151"));
        post(x, front + 0.11, 3.25, 1.57, 0.09, 0.12, brass);
        post(x, front + 0.05, 4.29, 1.47, top - 4.29, 0.09, color("#1a3542"));
        if (j % 2) post(x, front + 0.18, 0.97, 0.06, 1.28, 0.08, chalk);
        post(x, front + 0.21, 4.09, 1.48, 0.058, 0.1, brass, lamps);
        post(x, edge - 2, top - 0.1, 0.085, 0.09, 3.9, chalk, lamps);
      }
      post(0, front + 0.98, pavement, 12, 0.045, 1.85, basalt);
      const d = radius(a) - 4.9;
      const q = at(a, d, pavement, -8);
      site.box(q.x, q.z, 6.55, 0.72, 1.87, a, basalt, pavement);
      panel(at(a, d + 0.375, pavement + 1.15, -8), a, 6.41, 1.2);
      for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const v = at(a, d + 2.4, pavement, side * (3.4 + 1.75 * k));
          site.box(v.x, v.z, 0.2, 0.2, 0.88, a, basalt, v.y);
          lamps.box(v.x, v.z, 0.21, 0.21, 0.065, a, chalk, v.y + 0.78);
        }
        const bed = at(a, sh ? 58 : jin ? 42 : 40, pavement, side * (sh ? 24 : jin ? 15 : 20));
        const w = sh ? 16 : jin ? 4 : 9;
        site.box(bed.x, bed.z, w, 3.65, 0.54, a, basalt, pavement);
        site.box(bed.x, bed.z, w - 0.32, 3.28, 0.27, a, leaves[0]!, pavement + 0.54);
        for (let j = 0; j < Math.floor(w / 4); j++) {
          const offset = (j + 0.5) * 4 - w / 2;
          tree(bed.clone().add(new THREE.Vector3(Math.cos(a) * offset, 0.79, -Math.sin(a) * offset)));
        }
      }
    }
  }
  crown.dispose();
  trunk.dispose();
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const surface = new THREE.Mesh(
    site.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.77, side: THREE.DoubleSide }),
  );
  surface.receiveShadow = true;
  surface.castShadow = true;
  const cars = traffic(lanes);
  group.add(surface, new THREE.Mesh(lamps.build(), glow), cars.group);
  return {
    group,
    update: cars.update,
    setNight(n: number) {
      glow.color.setScalar(0.6 + 2 * n);
      for (const mat of signs) mat.color.setScalar(0.9 + 0.46 * n);
      cars.setNight(n);
    },
  };
}
