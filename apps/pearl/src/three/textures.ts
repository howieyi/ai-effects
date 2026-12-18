import * as THREE from "three";
import { mulberry32, pick } from "./random";

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("无法创建 2D 画布");
  return { c, ctx };
}

function toTexture(c: HTMLCanvasElement, repeat = true, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

export interface FacadeTextures {
  /** 白天的立面：浅色窗框 + 深色玻璃 */
  map: THREE.CanvasTexture;
  /** 夜晚的窗灯 */
  windows: THREE.CanvasTexture;
  /** 泛光照明的立面（外滩） */
  flood: THREE.CanvasTexture;
}

/** 一张贴图 = 16 × 16 个开间，UV 按「米 ÷（开间 × 16）」铺贴 */
export function createFacadeTextures(): FacadeTextures {
  const N = 16;
  const S = 32;
  const W = N * S;
  const day = makeCanvas(W, W);
  const lit = makeCanvas(W, W);
  const flood = makeCanvas(W, W);
  const rnd = mulberry32(90210);

  day.ctx.fillStyle = "#e3e7ec";
  day.ctx.fillRect(0, 0, W, W);
  lit.ctx.fillStyle = "#000";
  lit.ctx.fillRect(0, 0, W, W);
  flood.ctx.fillStyle = "#ffc98a";
  flood.ctx.fillRect(0, 0, W, W);

  for (let row = 0; row < N; row++) {
    const rowBias = rnd();
    for (let col = 0; col < N; col++) {
      const x = col * S + 3;
      const y = row * S + 4;
      const w = S - 6;
      const h = S - 10;
      const g = Math.round(118 + rnd() * 46);
      day.ctx.fillStyle = `rgb(${g - 20},${g - 4},${g + 16})`;
      day.ctx.fillRect(x, y, w, h);
      flood.ctx.fillStyle = "rgba(46,28,12,0.78)";
      flood.ctx.fillRect(x, y, w, h);
      if (rnd() < 0.22 + rowBias * 0.36) {
        const a = 0.4 + rnd() * 0.6;
        lit.ctx.fillStyle =
          rnd() < 0.62 ? `rgba(255,214,150,${a})` : `rgba(206,228,255,${a})`;
        lit.ctx.fillRect(x, y, w, h);
      }
    }
  }
  return { map: toTexture(day.c), windows: toTexture(lit.c), flood: toTexture(flood.c) };
}

/** 球体幕墙的菱形分格 */
export function createPanelTexture(): THREE.CanvasTexture {
  const { c, ctx } = makeCanvas(256, 256);
  const rnd = mulberry32(77);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 256, 256);
  const n = 8;
  const s = 256 / n;
  for (let i = -1; i <= n; i++) {
    for (let j = -1; j <= n; j++) {
      const v = 232 + Math.floor(rnd() * 23);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.moveTo(i * s, j * s + s / 2);
      ctx.lineTo(i * s + s / 2, j * s);
      ctx.lineTo(i * s + s, j * s + s / 2);
      ctx.lineTo(i * s + s / 2, j * s + s);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = "rgba(60,20,35,0.55)";
  ctx.lineWidth = 1.5;
  for (let k = -n; k <= 2 * n; k++) {
    ctx.beginPath();
    ctx.moveTo(k * s, 0);
    ctx.lineTo(k * s + 256, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k * s, 0);
    ctx.lineTo(k * s - 256, 256);
    ctx.stroke();
  }
  return toTexture(c);
}

/** 塔底广场的环形铺装 */
export function createPlazaTexture(): THREE.CanvasTexture {
  const { c, ctx } = makeCanvas(1024, 1024);
  const cx = 512;
  const cy = 512;
  ctx.fillStyle = "#b3aea5";
  ctx.fillRect(0, 0, 1024, 1024);
  for (let r = 512, i = 0; r > 0; r -= 26, i++) {
    ctx.fillStyle = i % 2 === 0 ? "#bab5ac" : "#a9a49b";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(90,85,78,0.35)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + 40 * Math.cos(a), cy + 40 * Math.sin(a));
    ctx.lineTo(cx + 512 * Math.cos(a), cy + 512 * Math.sin(a));
    ctx.stroke();
  }
  ctx.strokeStyle = "#9c4a63";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 330, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#8d8a84";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 470, 0, Math.PI * 2);
  ctx.stroke();
  return toTexture(c, false);
}

/** 主观光层地面上的罗盘。贴图铺在半径 16.5 米的圆环上：512 px ↔ 16.5 m */
export function createCompassTexture(): THREE.CanvasTexture {
  const { c, ctx } = makeCanvas(1024, 1024);
  const cx = 512;
  const cy = 512;
  ctx.clearRect(0, 0, 1024, 1024);
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 506, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 394, 0, Math.PI * 2);
  ctx.stroke();
  for (let d = 0; d < 360; d += 5) {
    const a = (d * Math.PI) / 180;
    const r0 = d % 30 === 0 ? 458 : d % 10 === 0 ? 474 : 486;
    ctx.lineWidth = d % 30 === 0 ? 4 : d % 10 === 0 ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + r0 * Math.sin(a), cy - r0 * Math.cos(a));
    ctx.lineTo(cx + 500 * Math.sin(a), cy - 500 * Math.cos(a));
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '600 38px "PingFang SC","Microsoft YaHei",sans-serif';
  const names = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
  names.forEach((name, i) => {
    const a = (i * 45 * Math.PI) / 180;
    ctx.fillText(name, cx + 426 * Math.sin(a), cy - 426 * Math.cos(a));
  });
  return toTexture(c, false);
}

/**
 * 可无缝平铺的灰度噪点，用来给铺装、沥青、绿地和屋面加一点斑驳。
 * 输出值域约为 [base, base + variation]，与材质颜色相乘。
 */
export function createNoiseTexture(seed: number, base = 0.8, variation = 0.2, grain = 0.08): THREE.CanvasTexture {
  const N = 256;
  const { c, ctx } = makeCanvas(N, N);
  const rnd = mulberry32(seed);
  const grid = (g: number) => {
    const cells = new Float32Array(g * g);
    for (let i = 0; i < cells.length; i++) cells[i] = rnd();
    return (u: number, v: number) => {
      const x = u * g;
      const y = v * g;
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const fx = x - x0;
      const fy = y - y0;
      const at = (ix: number, iy: number) => cells[((iy % g) + g) % g * g + (((ix % g) + g) % g)]!;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
      const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
      return top + (bottom - top) * sy;
    };
  };
  const coarse = grid(6);
  const medium = grid(24);
  const fine = grid(64);
  const img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const blotch = 0.5 * coarse(u, v) + 0.3 * medium(u, v) + 0.2 * fine(u, v);
      const value = Math.min(1, Math.max(0, base + variation * blotch + grain * (rnd() - 0.5)));
      const i = (y * N + x) * 4;
      const g = Math.round(value * 255);
      img.data[i] = g;
      img.data[i + 1] = g;
      img.data[i + 2] = g;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c);
}

/** 柔和的圆点，用于星星和路灯 */
export function createDotTexture(): THREE.CanvasTexture {  const { c, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,255,0.75)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return toTexture(c, false);
}

/** 吊顶筒灯（用作自发光贴图） */
export function createDownlightTexture(): THREE.CanvasTexture {
  const { c, ctx } = makeCanvas(128, 128);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 24);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.35, "#fff1d0");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(c);
}

/** 太空舱核心筒上的星图 */
export function createStarMapTexture(): THREE.CanvasTexture {
  const { c, ctx } = makeCanvas(1024, 512);
  const rnd = mulberry32(1970);
  ctx.fillStyle = "#030816";
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = "rgba(90,160,255,0.22)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 64);
    ctx.lineTo(1024, i * 64);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 64, 0);
    ctx.lineTo(i * 64, 512);
    ctx.stroke();
  }
  const stars: [number, number][] = [];
  for (let i = 0; i < 520; i++) {
    const x = rnd() * 1024;
    const y = rnd() * 512;
    const r = 0.6 + rnd() * 1.6;
    ctx.fillStyle = rnd() < 0.3 ? "#9fc4ff" : "#ffffff";
    ctx.globalAlpha = 0.45 + rnd() * 0.55;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (i % 9 === 0) stars.push([x, y]);
  }
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = "#6fb6ff";
  ctx.lineWidth = 1.2;
  for (let i = 0; i + 1 < stars.length; i += 2) {
    const a = stars[i];
    const b = stars[i + 1];
    if (!a || !b || Math.abs(a[0] - b[0]) > 220) continue;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return toTexture(c, false);
}

/** 可平铺的水面法线 */
export function createWaterNormal(): THREE.CanvasTexture {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  // [x 频率, y 频率, 相位, 振幅]，频率取整数以保证无缝
  const waves: [number, number, number, number][] = [
    [1, 2, 0.0, 1.0],
    [3, -1, 1.3, 0.6],
    [-2, 3, 2.1, 0.5],
    [5, 2, 0.7, 0.3],
    [-4, -5, 4.2, 0.25],
    [7, -3, 3.3, 0.18],
  ];
  const height = (x: number, y: number) => {
    let s = 0;
    for (const [fx, fy, ph, amp] of waves) {
      s += amp * Math.sin(((fx * x + fy * y) * Math.PI * 2) / S + ph);
    }
    return s;
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (height(x + 1, y) - height(x - 1, y)) * 0.9;
      const dy = (height(x, y + 1) - height(x, y - 1)) * 0.9;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * S + x) * 4;
      img.data[i] = (-dx / len) * 127.5 + 127.5;
      img.data[i + 1] = (-dy / len) * 127.5 + 127.5;
      img.data[i + 2] = (1 / len) * 127.5 + 127.5;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, true, false);
}

/** 地面：街区色块 + 道路网格，一张贴图对应 400 m */
export function createGroundTexture(): THREE.CanvasTexture {
  const { c, ctx } = makeCanvas(1600, 1600);
  const rnd = mulberry32(5);
  ctx.scale(4, 4);
  ctx.fillStyle = "#42474a";
  ctx.fillRect(0, 0, 400, 400);
  const x = [0, 118, 196, 310, 400];
  const y = [0, 85, 209, 301, 400];
  const trees = ["#53613e", "#476244", "#36533d", "#43694d", "#5e7240"];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const w = x[i + 1]! - x[i]!;
      const h = y[j + 1]! - y[j]!;
      ctx.save();
      ctx.translate(x[i]!, y[j]!);
      const pad = 7;
      ctx.fillStyle = "#999a93";
      ctx.beginPath();
      ctx.roundRect(pad, pad, w - 14, h - 14, 6);
      ctx.fill();
      ctx.fillStyle = pick(rnd, ["#717970", "#8a8880", "#777973", "#7e8574"]);
      ctx.fillRect(11, 11, w - 22, h - 22);
      for (let k = 0; k < 4; k++) {
        const ww = w / 2 - 16;
        const hh = h / 2 - 16;
        const a = 14 + (k % 2) * (ww + 4);
        const b = 14 + Math.floor(k / 2) * (hh + 4);
        ctx.fillStyle = rnd() < 0.36 ? "#677d4f" : "#918f86";
        ctx.fillRect(a, b, ww, hh);
        for (let t = 0; t < 22; t++) {
          const px = a + (t < 12 ? rnd() * ww : 4 * rnd());
          const py = b + (t < 12 ? 5 * rnd() : hh * rnd());
          const size = 1.4 + rnd() * 2.6;
          for (const offset of [1.5, 0]) {
            ctx.fillStyle = offset ? "#0e251f59" : pick(rnd, trees);
            ctx.beginPath();
            ctx.arc(px + offset, py + offset, size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      for (const len of [w, h]) {
        ctx.fillStyle = "#dfd2a3";
        ctx.fillRect(9, -0.14, len - 18, 0.28);
        for (let k = 10; k < len - 12; k += 6) {
          ctx.fillStyle = "#d1d0c5";
          for (const side of [-1, 1]) ctx.fillRect(k, side * 3, 2.7, 0.18);
          if (rnd() > 0.6) {
            ctx.fillStyle = pick(rnd, ["#bbb8af", "#252f34", "#32444d", "#944d43"]);
            ctx.fillRect(k, rnd() < 0.5 ? 0.8 : -5.4, 4.2, 1.76);
          }
        }
        ctx.transform(0, 1, 1, 0, 0, 0);
      }
      ctx.restore();
    }
  }
  for (let i = 0; i < 40000; i++) {
    ctx.fillStyle = rnd() < 0.5 ? "#ffffff0b" : "#0000000f";
    ctx.fillRect(rnd() * 400, rnd() * 400, 0.7, 0.7);
  }
  return toTexture(c);
}
