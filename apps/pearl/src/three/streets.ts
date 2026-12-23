import * as THREE from "three";
import { MeshBuilder } from "./builder";
import { mulberry32, pick } from "./random";

export type Lane = (angle: number) => THREE.Vector3;

// Centre-line splines are sampled by arc length so cars slow neither at bends
// nor near the corners of rectangular blocks.
export function traffic(lanes: Lane[]) {
  const rnd = mulberry32(8831),
    group = new THREE.Group();
  const body = new MeshBuilder(),
    glass = new MeshBuilder(),
    lights = new MeshBuilder();
  const white = new THREE.Color("white"),
    black = new THREE.Color("#14202b");
  body.box(0, 0, 4.62, 1.83, 0.66, 0, white, 0.32);
  body.box(-0.15, 0, 2.19, 1.55, 0.09, 0, white, 1.51);
  glass.box(-0.15, 0, 2.25, 1.57, 0.54, 0, black, 0.98);
  const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.21, 12).rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const slope = new THREE.BoxGeometry(0.73, 0.08, 1.54).rotateZ(-s * 0.84);
    glass.append(slope, new THREE.Matrix4().makeTranslation(-0.15 + s * 1.32, 1.24, 0), black, 1);
    slope.dispose();
    body.box(-0.2, s * 0.79, 0.09, 0.035, 0.56, 0, white, 0.98);
    for (const axle of [-1.48, 1.48])
      glass.append(wheel, new THREE.Matrix4().makeTranslation(axle, 0.34, s * 0.86), black, 1);
    lights.box(2.31, s * 0.63, 0.04, 0.44, 0.16, 0, new THREE.Color("#fff0c4"), 0.67);
    lights.box(-2.31, s * 0.63, 0.04, 0.44, 0.16, 0, new THREE.Color("#fa2811"), 0.66);
  }
  wheel.dispose();
  const cars = lanes.flatMap((lane, index) => {
    const path = new THREE.CatmullRomCurve3(
      Array.from({ length: 96 }, (_, i) => lane((i * Math.PI) / 48)),
      true,
    );
    const count = Math.floor(path.getLength() / 43);
    return Array.from({ length: count }, (_, i) => ({
      path,
      phase: (i + rnd() * 0.63) / count,
      rate: (index % 2 === 0 ? 5 : -6) / path.getLength(),
    }));
  });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const paint = new THREE.InstancedMesh(
    body.build(),
    new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0.42 }),
    cars.length,
  );
  const windows = new THREE.InstancedMesh(
    glass.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true }),
    cars.length,
  );
  const lamps = new THREE.InstancedMesh(lights.build(), glow, cars.length);
  const colors = ["#fafafa", "#1e2027", "#ccd0d4", "#376175", "#941e29", "#d5b255"];
  cars.forEach((_, i) => paint.setColorAt(i, new THREE.Color(pick(rnd, colors))));
  const parts = [paint, windows, lamps];
  group.add(...parts);
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    dir = new THREE.Vector3();
  function update(dt: number) {
    cars.forEach((car) => {
      car.phase = (car.phase + dt * car.rate + 1) % 1;
    });
    cars.forEach(({ path, phase, rate }, i) => {
      path.getPointAt(phase, p);
      path.getTangentAt(phase, dir);
      m.makeRotationY(Math.atan2(-dir.z, dir.x) + (rate < 0 ? Math.PI : 0)).setPosition(p);
      for (const part of parts) part.setMatrixAt(i, m);
    });
    for (const part of parts) part.instanceMatrix.needsUpdate = true;
  }
  update(0);
  for (const part of parts) {
    part.boundingSphere = new THREE.Sphere(new THREE.Vector3(680, 1, 590), 260);
    group.addEventListener("removed", () => part.dispose());
  }
  return {
    group,
    update,
    setNight(n: number) {
      glow.color.setScalar(0.7 + 2 * n);
    },
  };
}
