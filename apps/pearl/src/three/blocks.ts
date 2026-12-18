import * as THREE from "three";
import { MeshBuilder } from "./builder";

const slate = new THREE.Color("#46515a"),
  stone = new THREE.Color("#bea68a");
const silver = new THREE.Color("#bec4c1"),
  graphite = new THREE.Color("#273139");
const zero = [0, 0] as const;
const tau = Math.PI * 2;

// Chamfered and elliptical plans with optional batter and a diagonally cut roof.
// Winding follows the exterior; arc length maintains the window scale around bends.
function prism(
  b: MeshBuilder,
  x: number,
  z: number,
  w: number,
  d: number,
  base: number,
  h: number,
  rot: number,
  colour: THREE.Color,
  sides: number,
  taper = 1,
  slope = 0,
) {
  const c = Math.cos(rot),
    s = Math.sin(rot);
  const ring = (i: number, top: boolean) => {
    const angle = ((i % sides) * tau) / sides;
    const scale = top ? taper : 1;
    const u = Math.cos(angle),
      v = -Math.sin(angle);
    const a = ((sides === 8 ? Math.sign(u) * Math.min(1, Math.abs(u) * 1.14) : u) * w * scale) / 2;
    const b = ((sides === 8 ? Math.sign(v) * Math.min(1, Math.abs(v) * 1.14) : v) * d * scale) / 2;
    return new THREE.Vector3(
      x + a * c + b * s,
      top ? base + h - Math.abs(slope) / 2 + (u * slope) / 2 : base,
      z - a * s + b * c,
    );
  };
  const centre = new THREE.Vector3(x, base + h - Math.abs(slope) / 2, z);
  let start = 0;
  for (let i = 0; i < sides; i++) {
    const a = ring(i, false),
      btm = ring(i + 1, false),
      t = ring(i + 1, true),
      p = ring(i, true);
    const end = start + a.distanceTo(btm);
    b.quad(a, btm, t, p, [start, base], [end, base], [end, t.y], [start, p.y], colour);
    b.quad(p, t, centre, centre, zero, zero, zero, zero, silver);
    start = end;
  }
}

// Local coordinates and podium widths are estimates. Heights per Pelli Clarke:
// https://pcparch.com/work/shanghai-ifc
export function addIFC(glass: MeshBuilder, details: MeshBuilder, beacons: number[]) {
  const blue = new THREE.Color("#80afbd");
  details.box(330, 392, 143, 216, 21, -0.12, stone);
  for (const y of [4, 10, 16]) glass.box(330, 392, 144, 217, 2, -0.12, slate, y);
  details.box(330, 392, 139, 212, 1.2, -0.12, silver, 21);
  glass.box(291, 395, 54, 69, 63, -0.12, blue, 22);
  for (const [x, z, h, dir] of [
    [355, 326, 260, 1],
    [342, 461, 250, -1],
  ] as const) {
    prism(glass, x, z, 65, 70, 22, h - 22, -0.12, blue, 32, 0.93, dir * 33);
    for (let i = 0; i < 32; i++) {
      const a = (tau * i) / 32;
      const u = Math.cos(a),
        v = -Math.sin(a);
      const top = h - 16.5 + dir * u * 16.5;
      const p = (k: number, y: number) =>
        new THREE.Vector3(32.5 * u * k, 0, 35 * v * k)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.12)
          .add(new THREE.Vector3(x, y, z));
      const point = p(0.93, top);
      // Vertical fins and crown mullions.
      const bottom = p(1, 22.2);
      const axis = point.clone().sub(bottom);
      const rib = new THREE.BoxGeometry(0.65, axis.length(), 0.65);
      details.append(
        rib,
        new THREE.Matrix4()
          .makeRotationFromQuaternion(
            new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()),
          )
          .setPosition(bottom.lerp(point, 0.5)),
        silver,
        1,
      );
      rib.dispose();
      if (u === dir) beacons.push(point.x, h + 1, point.z);
    }
  }
}

export function cityBlock(
  target: MeshBuilder,
  details: MeshBuilder,
  rnd: () => number,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rot: number,
  colour: THREE.Color,
  core: boolean,
) {
  const style = Math.floor(rnd() * 7);
  const base = core ? 10 + 8 * rnd() : 0;
  const skin = rnd() < 0.5 ? slate : silver;
  const phase = Math.floor(rnd() * 16) * 3.4;
  if (core) {
    target.box(x, z, w * 1.42, d * 1.42, base, rot, colour);
    details.box(x, z, w * 1.45, d * 1.45, 1.25, rot, slate, base - 0.55);
    // Recessed entrance canopy and a low roof parapet.
    details.box(
      x + d * 0.76 * Math.sin(rot),
      z + d * 0.76 * Math.cos(rot),
      w * 0.55,
      d * 0.22,
      0.7,
      rot,
      skin,
      5.5,
    );
    for (const sign of [-1, 1]) {
      const dz = sign * d * 0.7;
      details.box(x + dz * Math.sin(rot), z + dz * Math.cos(rot), w * 1.43, 0.56, 1.8, rot, skin, base);
    }
  }
  if (core && style < 3) {
    const slope = style === 1 ? h * 0.105 : 0;
    prism(target, x, z, w, d, base, h - base, rot, colour, style === 2 ? 8 : 16, style === 0 ? 0.78 : 1, slope);
    if (!slope) prism(details, x, z, w * 0.61, d * 0.61, h, 5, rot, skin, 12);
    for (let level = base + 30; level < h - slope; level += 36) {
      const t = style === 0 ? 1 - (0.22 * (level - base)) / (h - base) : 1;
      prism(details, x, z, w * t + 0.8, d * t + 0.8, level, 1.15, rot, slate, style === 2 ? 8 : 16);
    }
    return;
  }
  const split = style === 3 || style === 4;
  const lower = split ? h * (0.55 + rnd() * 0.28) : h;
  target.box(x, z, w, d, lower - base, rot, colour, base, phase, base);
  const roof = split ? w * 0.68 : w;
  if (split) target.box(x, z, roof, d * 0.91, h - lower, rot, colour, lower, phase, lower);
  if (!core) return;
  if (style === 5) {
    for (let i = 1; i <= 6; i++)
      details.box(x, z, w + 0.74, d + 0.74, 1.25, rot, skin, base + ((h - base) * i) / 7);
  } else if (style === 6) {
    for (const s of [-1, 1])
      for (const k of [-1, 1]) {
        const dx = (w * s) / 2,
          dz = (d * k) / 2;
        details.box(
          x + dx * Math.cos(rot) + dz * Math.sin(rot),
          z - dx * Math.sin(rot) + dz * Math.cos(rot),
          1.75,
          1.75,
          h - base + 2,
          rot,
          silver,
          base,
        );
      }
  }
  const c = Math.cos(rot),
    s = Math.sin(rot);
  const shift = (rnd() - 0.5) * roof * 0.45;
  details.box(x + c * shift, z - s * shift, roof * 0.43, d * 0.5, 3 + rnd() * 5, rot, skin, h);
  for (const side of [-1, 1]) {
    const dz = d * side * 0.35;
    for (let n = -1; n <= 1; n++) {
      const dx = roof * n * 0.18;
      details.box(x + c * dx + s * dz, z - s * dx + c * dz, 3, 3, 1.8, rot, graphite, h);
    }
  }
}
