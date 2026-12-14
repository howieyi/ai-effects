import * as THREE from "three";

const turn = 2 * Math.PI;
type Brush = CanvasRenderingContext2D;
type Paint = (ctx: Brush, random: () => number) => void;

// Working coordinates run from -1 to 1. Keep the grain fixed between renders.
function painted(size: number, paint: Paint, bump = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(size / 2, size / 2);
  ctx.translate(1, 1);
  let seed = 503;
  paint(ctx, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.48,
    bumpMap: bump ? map : null,
    bumpScale: bump,
  });
}

function disk(ctx: Brush, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, turn);
  ctx.fill();
}

function skin(index: number) {
  return painted(
    256,
    (ctx, random) => {
      ctx.fillStyle = ["#c42146", "#ef8710", "#1a174a", "#64920d"][index]!;
      ctx.fillRect(-1, -1, 2, 2);
      if (index === 0) {
        for (let i = 0; i < 1350; i++) {
          const x = random() * 2 - 1,
            y = random() * 2 - 1;
          disk(ctx, x, y, 0.035, "#a01436");
          disk(ctx, x, y, 0.029, random() > 0.45 ? "#fa5871" : "#e43a57");
          disk(ctx, x - 0.006, y - 0.008, 0.012, "#ffb68e");
        }
      } else {
        for (let i = 0; i < 4200; i++) {
          const color =
            index === 2
              ? "#8a94cb29"
              : random() > 0.45
                ? "#fff78759"
                : "#80320036";
          disk(
            ctx,
            random() * 2 - 1,
            random() * 2 - 1,
            index === 2 ? 0.029 : 0.009,
            color,
          );
        }
      }
    },
    index === 0 ? 0.012 : 0.003,
  );
}

function citrus(lime: boolean) {
  const cut = painted(
    512,
    (ctx, random) => {
      ctx.fillStyle = lime ? "#77a522" : "#fc8f00";
      ctx.fillRect(-1, -1, 2, 2);
      disk(ctx, 0, 0, 0.958, "#fffcd9");
      const step = turn / 10;
      for (let i = 0; i < 10; i++) {
        ctx.rotate(step);
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 0.87 + random() * 0.035, 0.014, step - 0.014);
        ctx.lineTo(0.1, 0.033);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = lime ? "#bcd744" : "#ff9515";
        ctx.fillRect(0, 0, 1, 1);
        for (let j = 0; j < 460; j++) {
          const angle = random() * step;
          const radius = Math.sqrt(random()) * 0.94;
          ctx.fillStyle =
            random() > 0.3 ? "#ffffc052" : lime ? "#779d125e" : "#e9550066";
          ctx.beginPath();
          ctx.ellipse(
            radius * Math.cos(angle),
            radius * Math.sin(angle),
            0.025 + random() * 0.05,
            0.006 + random() * 0.006,
            angle + random() * 0.5 - 0.25,
            0,
            turn,
          );
          ctx.fill();
        }
        ctx.restore();
      }
      for (let j = 0; j < 600; j++) {
        const angle = random() * turn,
          r = 0.89 + random() * 0.067;
        disk(ctx, r * Math.cos(angle), r * Math.sin(angle), 0.01, "#f3e7a888");
      }
    },
    0.003,
  );
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.074, 48), [
      skin(lime ? 3 : 1),
      cut,
      cut,
    ]),
  );
  return group;
}

function lychee() {
  const group = new THREE.Group();
  const shell = new THREE.SphereGeometry(
    0.275,
    32,
    14,
    0,
    turn,
    Math.PI / 2,
    Math.PI / 2,
  );
  group.add(new THREE.Mesh(shell, skin(0)));
  const flesh = painted(256, (ctx, random) => {
    const shade = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
    shade.addColorStop(0, "#dfbb97");
    shade.addColorStop(0.44, "#fff8df");
    shade.addColorStop(0.88, "#fff4e7");
    shade.addColorStop(0.96, "#ffb9b5");
    shade.addColorStop(1, "#db264d");
    ctx.fillStyle = shade;
    ctx.fillRect(-1, -1, 2, 2);
    for (let i = 0; i < 350; i++) {
      ctx.rotate(random() * turn);
      ctx.fillStyle = "#ffffff45";
      ctx.fillRect(0.31 + random() * 0.25, 0, 0.35, 0.009);
    }
  });
  flesh.color.set("#e2d9d1");
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.275, 48), flesh);
  cap.rotation.x = -Math.PI / 2;
  const stone = new THREE.Mesh(
    new THREE.SphereGeometry(0.112, 20, 12),
    new THREE.MeshStandardMaterial({ color: "#762c14", roughness: 0.25 }),
  );
  stone.scale.set(0.8, 0.5, 1.34);
  group.add(cap, stone);
  return group;
}

function blueberry() {
  const group = new THREE.Group();
  const berry = new THREE.Mesh(
    new THREE.SphereGeometry(0.265, 32, 18),
    skin(2),
  );
  berry.scale.y = 0.9;
  const crown = new THREE.CylinderGeometry(0.096, 0.077, 0.067, 12, 1, true);
  const pos = crown.attributes.position!;
  for (let i = 0; i < 13; i += 2) pos.setY(i, -0.009);
  crown.computeVertexNormals();
  const sepals = new THREE.Mesh(
    crown,
    new THREE.MeshStandardMaterial({
      color: "#201538",
      side: THREE.DoubleSide,
    }),
  );
  sepals.position.y = 0.24;
  group.add(berry, sepals);
  return group;
}

function leaf() {
  const group = new THREE.Group();
  const material = painted(128, (ctx) => {
    ctx.fillStyle = "#3a8d19";
    ctx.fillRect(-1, -1, 2, 2);
    ctx.fillStyle = "#bada4e";
    ctx.fillRect(-1, -0.024, 2, 0.048);
    ctx.strokeStyle = "#bada4e88";
    ctx.lineWidth = 0.017;
    for (let x = -1; x < 1; x += 0.22) {
      ctx.beginPath();
      ctx.moveTo(x + 0.45, -1);
      ctx.lineTo(x, 0);
      ctx.lineTo(x + 0.45, 1);
      ctx.stroke();
    }
  });
  material.side = THREE.DoubleSide;
  const blade = new THREE.PlaneGeometry(0.45, 0.19, 16, 4);
  const pos = blade.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = -pos.getY(i) * Math.cos((x * Math.PI) / 0.45);
    pos.setXYZ(i, x, 0.036 * Math.sin(10 * x) + 0.34 * Math.abs(z), z);
  }
  blade.computeVertexNormals();
  group.add(new THREE.Mesh(blade, material));
  return group;
}

// Clones share geometry and materials, with independent transforms.
export function fruit(index: number): THREE.Group[] {
  const slice =
    index === 0 ? lychee() : index === 2 ? blueberry() : citrus(index === 3);
  const sprig = leaf();
  return Array.from({ length: 8 }, (_, i) => (i < 5 ? slice : sprig).clone());
}
