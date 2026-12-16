import * as THREE from "three";
import { TOWERS, TOWER_IDS } from "../data/towers";
import { MeshBuilder } from "./builder";
import { mulberry32, pick } from "./random";

// Paved forecourts, drop-off lanes and planted islands. All three sites share two batches.
export function createPlazas() {
  const rnd = mulberry32(2026);
  const group = new THREE.Group();
  const site = new MeshBuilder(),
    lamps = new MeshBuilder();
  const tree = new THREE.IcosahedronGeometry(1, 1);
  const asphalt = new THREE.Color("#414650"),
    light = new THREE.Color("#ffe2a1");
  const granite = new THREE.Color("#999999"),
    charcoal = new THREE.Color("#3e4c54");
  const leaves = ["#355f47", "#576e35", "#347456", "#619353"].map((c) => new THREE.Color(c));
  const cars = ["#acb2b0", "#833034", "#354c64", "#212831", "#d6d5cd"].map((c) => new THREE.Color(c));
  const tau = Math.PI * 2;
  for (const id of TOWER_IDS) {
    const { x, z } = TOWERS[id];
    const radius = id === "shanghai" ? 66 : 46;
    const at = (a: number, r: number, y: number) => new THREE.Vector3(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
    const strip = (a: number, b: number, r: number, R: number, y: number, c: THREE.Color) =>
      site.quad(at(a, r, y), at(a, R, y), at(b, R, y), at(b, r, y), [0, 0], [1, 0], [1, 1], [0, 1], c);
    for (let i = 0; i < 144; i++) {
      const a = (tau * i) / 144,
        b = (tau * (i + 1)) / 144;
      strip(a, b, 6, radius, 0.12, i % 3 ? granite : new THREE.Color("#919191"));
      strip(a, b, radius, radius + 10, 0.12, asphalt);
      strip(a, b, radius + 10, radius + 18, 0.12, granite);
      if (i % 2 === 0) strip(a, b, radius + 4.9, radius + 5.1, 0.15, light);
      if (i % 36 < 4) {
        for (let j = 0; j < 10; j++) strip(a, b, radius + j, radius + j + 0.45, 0.16, granite);
        continue;
      }
      strip(a, b, radius + 11, radius + 17, 0.18, leaves[0]!);
      if (i % 2 === 0) {
        const p = at(a, radius + 14, 0);
        site.box(p.x, p.z, 0.32, 0.32, 4, a, charcoal);
        const size = 2.3 + rnd() * 1.6;
        tree.rotateY(rnd() * tau);
        site.append(
          tree,
          new THREE.Matrix4().makeScale(size, size * 1.25, size).setPosition(p.x, 4.8, p.z),
          pick(rnd, leaves),
          1,
        );
      }
      if (i % 6 === 1) {
        const p = at(a, radius - 1.2, 0);
        site.box(p.x, p.z, 0.14, 0.14, 5, a, charcoal);
        lamps.box(p.x, p.z, 0.44, 0.44, 0.6, a, light, 5);
      }
      if (i % 4 === 0 && rnd() < 0.38) {
        const p = at(a, radius + (rnd() < 0.5 ? 2.5 : 7.5), 0);
        site.box(p.x, p.z, 4.65, 1.86, 0.8, a, pick(rnd, cars), 0.38);
        site.box(p.x, p.z, 2.64, 1.67, 0.56, a, charcoal, 1.18);
        lamps.box(p.x + Math.cos(a) * 2.32, p.z - Math.sin(a) * 2.32, 0.08, 1.55, 0.16, a, light, 0.85);
      }
    }
    // Contact shadow and a soft transition from the podium to the paving.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#000b");
    gradient.addColorStop(0.6, "#0007");
    gradient.addColorStop(1, "#0000");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2.3, radius * 2.3),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, id === "shanghai" ? 0.47 : 0.17, z);
    group.add(shadow);
  }
  tree.dispose();
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  group.add(
    new THREE.Mesh(
      site.build(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.79, side: THREE.DoubleSide }),
    ),
    new THREE.Mesh(lamps.build(), glow),
  );
  return {
    group,
    setNight(n: number) {
      glow.color.setScalar(0.65 + 2 * n);
    },
  };
}
