import * as THREE from "three";
import { MeshBuilder } from "./builder";
import { mulberry32 } from "./random";

// One transparent batch per room. Feathered footprints under fixed furniture
// retain contact with the floor even when the exterior sunlight changes.
export class ContactShadows {
  private mesh = new MeshBuilder();
  add(x: number, z: number, width: number, depth: number, angle = 0, y = 0.016) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const corner = (u: number, v: number) =>
      new THREE.Vector3(x + width * u * c + depth * v * s, y, z - width * u * s + depth * v * c);
    this.mesh.quad(
      corner(-0.5, 0.5),
      corner(0.5, 0.5),
      corner(0.5, -0.5),
      corner(-0.5, -0.5),
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      new THREE.Color(0),
    );
  }
  attach(room: THREE.Group) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.filter = "blur(13px)";
    ctx.fillStyle = "#100b09b0";
    ctx.fillRect(28, 28, 72, 72);
    const material = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    room.add(new THREE.Mesh(this.mesh.build(), material));
  }
}

// Warm oak parquet, with staggered plank ends and long grain.
export function parquet(width: number, depth: number) {
  const rnd = mulberry32(520);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#735843";
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 16; i++) {
    const offset = Math.floor(rnd() * 512);
    for (let j = -1; j < 2; j++) {
      const x = i * 64,
        y = j * 512 + offset;
      ctx.fillStyle = `hsl(32 32% ${55 + rnd() * 14}%)`;
      ctx.fillRect(x + 1, y + 1, 63, 511);
      for (let k = 0; k < 85; k++) {
        const a = x + 3 + rnd() * 58,
          b = y + rnd() * 430;
        ctx.strokeStyle = rnd() > 0.55 ? "#fffbe522" : "#4926101a";
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.quadraticCurveTo(a + rnd() * 5 - 2.5, b + 20, a, b + 80);
        ctx.stroke();
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(width / 4, depth / 4);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.46,
      emissiveMap: map,
      emissive: 0x686058,
    }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.005;
  return plane;
}
