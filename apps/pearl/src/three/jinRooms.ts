import { ContactShadows } from "./finishes";
import * as THREE from "three";
import { MeshBuilder } from "./builder";
import { hotelAtrium } from "./jinmao";
import { mulberry32 } from "./random";
import type { WalkFloor } from "./walk";

const tau = 2 * Math.PI;
const sources = ["https://www.hyatt.com/grand-hyatt/en-US/shagh-grand-hyatt-shanghai/dining"];
const color = (hex: number) => new THREE.Color(hex);
const wood = color(0x582d21),
  walnut = color(0x311d1c),
  gold = color(0xba8656),
  marble = color(0xe2cda6),
  amber = color(0xffcc83),
  ink = color(0x151822),
  wine = color(0x681a2b),
  cream = color(0xfaf0da);
const point = (a: number, r: number, y = 0, side = 0) =>
  new THREE.Vector3(r * Math.sin(a) + side * Math.cos(a), y, r * Math.cos(a) - side * Math.sin(a));

// Both rooms use radial furniture groupings. The same centres define geometry and clearance.
function lounge(cloud: boolean): WalkFloor {
  const radius = cloud ? 18.7 : 13.1;
  const tables = Array.from({ length: cloud ? 20 : 12 }, (_, i) => (i * tau) / (cloud ? 20 : 12));
  const seating = cloud ? 15.95 : 8.35;
  const canWalk = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    if (r > radius - 0.36 || r < (cloud ? 10.4 : 1.68)) return false;
    if (Math.abs(r - seating) > 1.95) return true;
    return tables.every((a) => {
      const side = x * Math.cos(a) - z * Math.sin(a),
        out = x * Math.sin(a) + z * Math.cos(a) - seating;
      return Math.abs(side) > 1.78 || Math.abs(out) > 0.94;
    });
  };
  function build() {
    const room = new THREE.Group(),
      solid = new MeshBuilder(),
      trim = new MeshBuilder(),
      lights = new MeshBuilder(),
      glass = new MeshBuilder();
    const random = mulberry32(cloud ? 87 : 56);
    const unit = new THREE.CylinderGeometry(1, 1, 1, 24).toNonIndexed();
    const cyl = (b: MeshBuilder, c: THREE.Color, p: THREE.Vector3, r: number, h: number) => {
      b.append(unit, new THREE.Matrix4().makeScale(r, h, r).setPosition(p.x, p.y + h / 2, p.z), c, 1);
    };
    const box = (
      b: MeshBuilder,
      c: THREE.Color,
      a: number,
      r: number,
      y: number,
      w: number,
      d: number,
      h: number,
      s = 0,
    ) => {
      const p = point(a, r, y, s);
      b.box(p.x, p.z, w, d, h, a, c, y);
    };
    const ring = (b: MeshBuilder, c: THREE.Color, r: number, y: number, R: number, Y: number) => {
      for (let i = 0; i < 96; i++) {
        const a = (tau * i) / 96,
          u = (tau * (i + 1)) / 96;
        b.quad(point(a, r, y), point(u, r, y), point(u, R, Y), point(a, R, Y), [0, 0], [1, 0], [1, 1], [0, 1], c);
      }
    };
    cyl(solid, cloud ? walnut : marble, point(0, 0, -0.14), radius + 0.25, 0.14);
    for (const r of cloud ? [10.5, 11, 14.2, 17.4, 18.4] : [2, 2.12, 4, 6.4, 10.15, 12.4]) {
      ring(trim, gold, r, 0.009, r + 0.075, 0.009);
      ring(solid, ink, r + 0.08, 0.008, r + 0.2, 0.008);
    }
    for (let i = 0; i < 48; i++) {
      const a = (tau * i) / 48;
      box(solid, cloud ? ink : wood, a, cloud ? 14 : 7, 0.002, 0.018, cloud ? 8 : 12, 0.002);
    }
    if (cloud) {
      // Window bays, brass rails, backlit spirits cabinets and a circular service counter.
      ring(glass, cream, radius, 0.12, radius, 3.9);
      ring(solid, ink, radius, 0, radius, 0.25);
      ring(trim, gold, radius - 0.22, 0.97, radius - 0.22, 1.03);
      ring(solid, walnut, 7.6, 0, 7.6, 4);
      ring(solid, ink, radius, 3.95, 7.5, 3.95);
      for (const r of [8, 10.2, 12, 14.1, 17.9]) {
        ring(trim, gold, r, 3.76, r, 3.95);
        ring(lights, amber, r, 3.75, r + 0.08, 3.75);
      }
      for (let i = 0; i < 64; i++) {
        const a = (tau * i) / 64;
        box(trim, ink, a, radius, 0, 0.12, 0.22, 4);
        box(trim, gold, a, radius - 0.22, 0, 0.045, 0.045, 1);
        box(solid, wood, a, 9.56, 0, 0.98, 0.45, 1.05);
        box(trim, marble, a, 9.58, 1.05, 1, 0.94, 0.1);
        box(lights, amber, a, 9.81, 0.9, 0.95, 0.05, 0.06);
        box(trim, gold, a, 7.78, 0, 0.05, 0.32, 3.84);
        box(lights, amber, a, 7.6, 1.16, 0.67, 0.04, 1.92);
        for (let j = 0; j < 4; j++) {
          const y = 1.16 + j * 0.47;
          box(solid, walnut, a, 7.83, y, 0.8, 0.38, 0.05);
          for (let k = -2; k <= 2; k++) {
            const h = 0.19 + random() * 0.11,
              c = random() < 0.5 ? color(0x233b31) : wood;
            box(solid, c, a, 7.85, y + 0.05, 0.087, 0.087, h, k * 0.116);
            box(solid, c, a, 7.85, y + 0.05 + h, 0.04, 0.04, 0.09, k * 0.116);
            box(solid, marble, a, 7.9, y + 0.12, 0.08, 0.01, 0.075, k * 0.116);
          }
        }
        if (i % 4 === 0) {
          box(trim, gold, a, 16, 2.45, 0.02, 0.02, 1.5);
          cyl(lights, amber, point(a, 16, 2.18), 0.23, 0.29);
        }
      }
    } else {
      const walls = new MeshBuilder(),
        rails = new MeshBuilder(),
        sconces = new MeshBuilder();
      hotelAtrium(walls, rails, sconces);
      ring(lights, cream, 7.1, -0.45, 0, -0.45);
      for (const [b, lit] of [
        [walls, false],
        [rails, false],
        [sconces, true],
      ] as const) {
        const mat = lit
          ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
          : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x472518 });
        const mesh = new THREE.Mesh(b.build(), mat);
        mesh.position.y = 115;
        room.add(mesh);
      }
      // Dark timber wall bays and warm vertical lanterns.
      for (let i = 0; i < 24; i++) {
        const a = (tau * i) / 24;
        box(solid, walnut, a, 13.24, 0, 3.52, 0.23, 5);
        box(solid, wood, a, 13.1, 0.36, 3, 0.14, 3.98);
        for (let j = -5; j <= 5; j++) box(trim, gold, a, 12.99, 0.38, 0.025, 0.04, 3.92, j * 0.27);
        box(lights, amber, a, 12.95, 1.12, 0.28, 0.13, 1.6);
        for (const y of [1, 2.72]) box(trim, ink, a, 12.94, y, 0.42, 0.24, 0.12);
      }
      cyl(solid, walnut, point(0, 0), 1.36, 0.21);
      cyl(trim, gold, point(0, 0, 0.21), 1.16, 0.065);
      cyl(solid, ink, point(0, 0, 0.27), 1.08, 0.04);
      for (let i = 0; i < 38; i++) {
        const a = i * 2.4,
          r = 0.92 * Math.sqrt(i / 38),
          h = 0.35 + 1.75 * (1 - r);
        cyl(trim, gold, point(a, r, 0.31), 0.031, h);
        cyl(lights, amber, point(a, r, 0.31 + h), 0.077, 0.18);
      }
    }
    const shadows = new ContactShadows();
    for (const a of tables) {
      const base = point(a, seating);
      shadows.add(base.x, base.z, 1.8, 1.8, a, 0.031);
      for (const s of [-1, 1]) {
        const chair = point(a, seating, 0, 1.02 * s);
        shadows.add(chair.x, chair.z, 1.48, 1.7, a, 0.031);
      }
      cyl(solid, cloud ? wine : wood, point(a, seating, 0.014), 1.56, 0.013);
      cyl(trim, ink, point(a, seating, 0.028), 0.31, 0.05);
      cyl(trim, gold, point(a, seating, 0.078), 0.06, 0.56);
      cyl(solid, marble, point(a, seating, 0.638), 0.54, 0.058);
      cyl(trim, gold, point(a, seating, 0.696), 0.08, 0.24);
      cyl(lights, amber, point(a, seating, 0.93), 0.13, 0.16);
      for (const s of [-1, 1]) {
        const fabric = cloud ? wine : color(0xb78454);
        box(solid, walnut, a, seating, 0.04, 0.7, 0.74, 0.27, s * 1.02);
        box(solid, fabric, a, seating, 0.31, 0.76, 0.84, 0.17, s * 1.02);
        box(solid, fabric, a, seating, 0.42, 0.17, 0.92, 0.51, s * 1.33);
        for (const j of [-1, 1]) box(solid, fabric, a, seating + j * 0.41, 0.34, 0.68, 0.13, 0.29, s * 1.04);
        cyl(solid, cream, point(a, seating, 0.7, s * 0.33), 0.105, 0.015);
        cyl(solid, cream, point(a, seating, 0.715, s * 0.33), 0.063, 0.1);
        cyl(solid, walnut, point(a, seating, 0.815, s * 0.33), 0.052, 0.003);
      }
    }
    shadows.attach(room);
    unit.dispose();
    const material = (metalness: number) =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        roughness: 0.49 - metalness * 0.32,
        metalness,
        emissive: cloud ? 0x261319 : 0x331e10,
      });
    room.add(
      new THREE.Mesh(solid.build(), material(0.07)),
      new THREE.Mesh(trim.build(), material(0.63)),
      new THREE.Mesh(
        lights.build(),
        new THREE.MeshBasicMaterial({
          side: THREE.DoubleSide,
          vertexColors: true,
          color: new THREE.Color(1.8, 1.45, 1.1),
        }),
      ),
    );
    if (cloud)
      room.add(
        new THREE.Mesh(
          glass.build(),
          new THREE.MeshBasicMaterial({
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.04,
            depthWrite: false,
            color: 0xb1e1f9,
          }),
        ),
      );
    const glow = new THREE.PointLight(0xffd29a, cloud ? 27 : 58, cloud ? 10 : 16, 1.55);
    glow.position.set(0, 3, cloud ? 12 : 0);
    room.add(glow);
    return room;
  }
  return {
    floor: cloud ? 87 : 56,
    height: cloud ? 336 : 225.1,
    name: cloud ? "九重天酒廊" : "中庭酒廊",
    description: cloud ? "绕过吧台，从窗边看陆家嘴的夜景。" : "从中庭底部仰望螺旋回廊，沿茶座漫步。",
    spawn: cloud ? [0, 13.3, 2.15, -0.08] : [0, 5.4, 0, 0.32],
    canWalk,
    build,
    sources,
  };
}

export const jinRooms: WalkFloor[] = [lounge(false), lounge(true)];
