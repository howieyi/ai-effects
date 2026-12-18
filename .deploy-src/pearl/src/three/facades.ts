import * as THREE from "three";
import { mulberry32 } from "./random";

/**
 * 城区立面贴图。每张贴图横向 16 个开间、纵向 16 层，按「开间数 / 16」铺贴。
 * 每种立面有四张贴图：白天固有色、夜晚窗灯、粗糙度 + 金属度（G / B 通道）、玻璃板块的微倾法线。
 */
export const BAYS = 16;
export const FLOORS = 16;
const CELL = 32;
const SIZE = BAYS * CELL;

export interface Facade {
  map: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  /** G = 粗糙度，B = 金属度 */
  orm: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  /** 开间宽度与层高（米） */
  bay: number;
  floor: number;
}

function context(): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建 2D 画布");
  return ctx;
}

function texture(ctx: CanvasRenderingContext2D, srgb: boolean): THREE.CanvasTexture {
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.anisotropy = 8;
  return map;
}

interface Patch {
  day: string;
  lit?: string;
  rough: number;
  metal: number;
  /** 板块法线的随机倾角 */
  tilt?: number;
}

/** 同时在四张贴图上画一个矩形 */
class Painter {
  readonly day = context();
  readonly lit = context();
  readonly orm = context();
  readonly normal = context();

  constructor() {
    this.day.fillStyle = "#ffffff";
    this.day.fillRect(0, 0, SIZE, SIZE);
    this.lit.fillStyle = "#000000";
    this.lit.fillRect(0, 0, SIZE, SIZE);
    this.normal.fillStyle = "rgb(128,128,255)";
    this.normal.fillRect(0, 0, SIZE, SIZE);
  }

  rect(x: number, y: number, w: number, h: number, patch: Patch): void {
    this.day.fillStyle = patch.day;
    this.day.fillRect(x, y, w, h);
    this.orm.fillStyle = `rgb(0,${Math.round(patch.rough * 255)},${Math.round(patch.metal * 255)})`;
    this.orm.fillRect(x, y, w, h);
    if (patch.lit) {
      this.lit.fillStyle = patch.lit;
      this.lit.fillRect(x, y, w, h);
    }
    if (patch.tilt) {
      const nx = (Math.random() - 0.5) * 2 * patch.tilt;
      const ny = (Math.random() - 0.5) * 2 * patch.tilt;
      const len = Math.hypot(nx, ny, 1);
      this.normal.fillStyle = `rgb(${Math.round((nx / len) * 127.5 + 127.5)},${Math.round((ny / len) * 127.5 + 127.5)},${Math.round((1 / len) * 127.5 + 127.5)})`;
      this.normal.fillRect(x, y, w, h);
    }
  }

  done(bay: number, floor: number): Facade {
    return {
      map: texture(this.day, true),
      emissive: texture(this.lit, true),
      orm: texture(this.orm, false),
      normal: texture(this.normal, false),
      bay,
      floor,
    };
  }
}

const grey = (v: number, tint = 0) => `rgb(${Math.round(v - tint)},${Math.round(v)},${Math.round(v + tint)})`;
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
};
const WARM = "#ffd9a3";
const COOL = "#e6f0ff";
const TV = "#9fc4ff";

/** 0 玻璃幕墙：窄窗格 + 层间板，夜里整层成片亮灯 */
function curtainWall(seed: number): Facade {
  const p = new Painter();
  const rnd = mulberry32(seed);
  for (let row = 0; row < FLOORS; row++) {
    // 夜里：一层楼要么成片亮灯，要么只亮几间，要么全黑
    const mode = rnd();
    const runs: [number, number][] = [];
    if (mode < 0.3) {
      let start = Math.floor(rnd() * 5);
      while (start < BAYS) {
        const len = 2 + Math.floor(rnd() * 7);
        runs.push([start, len]);
        start += len + 1 + Math.floor(rnd() * 5);
      }
    } else if (mode < 0.55) {
      for (let i = 0; i < 3; i++) runs.push([Math.floor(rnd() * BAYS), 1 + Math.floor(rnd() * 2)]);
    }
    const tone = rnd() < 0.6 ? WARM : COOL;
    for (let col = 0; col < BAYS; col++) {
      const x = col * CELL;
      const y = row * CELL;
      const glass = 206 + rnd() * 14;
      p.rect(x, y, CELL, CELL, { day: grey(glass - 24, 2), rough: 0.3, metal: 0.72, tilt: 0.015 });
      p.rect(x + 1, y + 8, CELL - 1, CELL - 8, { day: grey(glass, 3), rough: 0.07 + rnd() * 0.05, metal: 0.94, tilt: 0.03 });
      p.rect(x, y, 1, CELL, { day: grey(172), rough: 0.45, metal: 0.85 });
      if (rnd() < 0.1) p.rect(x + 1, y + 8, CELL - 1, 5 + rnd() * 9, { day: grey(236), rough: 0.6, metal: 0.2 });
      const inRun = runs.some(([start, len]) => col >= start && col < start + len);
      if (inRun && rnd() < 0.86) {
        p.rect(x + 1, y + 11, CELL - 1, CELL - 12, {
          day: grey(glass),
          lit: rgba(tone, 0.3 + rnd() * 0.55),
          rough: 0.1,
          metal: 0.94,
        });
      }
    }
  }
  return p.done(1.5, 4.1);
}

/** 7 横向分格幕墙：浅色层间板 + 深色带形窗，楼层线清楚 */
function bandedGlass(seed: number): Facade {
  const p = new Painter();
  const rnd = mulberry32(seed);
  for (let row = 0; row < FLOORS; row++) {
    const mode = rnd();
    const runs: [number, number][] = [];
    if (mode < 0.28) {
      let start = Math.floor(rnd() * 4);
      while (start < BAYS) {
        const len = 3 + Math.floor(rnd() * 8);
        runs.push([start, len]);
        start += len + 1 + Math.floor(rnd() * 4);
      }
    } else if (mode < 0.5) {
      for (let i = 0; i < 2; i++) runs.push([Math.floor(rnd() * BAYS), 1 + Math.floor(rnd() * 3)]);
    }
    const tone = rnd() < 0.7 ? WARM : COOL;
    for (let col = 0; col < BAYS; col++) {
      const x = col * CELL;
      const y = row * CELL;
      const band = 214 + rnd() * 12;
      p.rect(x, y, CELL, CELL, { day: grey(band, -4), rough: 0.5, metal: 0.35 });
      p.rect(x, y + 12, CELL, 14, { day: grey(150 + rnd() * 26, 8), rough: 0.08 + rnd() * 0.05, metal: 0.92, tilt: 0.03 });
      p.rect(x + CELL - 1, y + 12, 1, 14, { day: grey(186), rough: 0.4, metal: 0.8 });
      p.rect(x, y + 26, CELL, 1, { day: grey(band - 44, -4), rough: 0.6, metal: 0.2 });
      const inRun = runs.some(([start, len]) => col >= start && col < start + len);
      if (inRun && rnd() < 0.88) {
        p.rect(x, y + 13, CELL - 1, 12, { day: grey(160, 8), lit: rgba(tone, 0.32 + rnd() * 0.5), rough: 0.1, metal: 0.92 });
      }
    }
  }
  return p.done(3.2, 3.9);
}

/** 1 石材 / 混凝土办公楼：墙上开洞窗 */
function stoneOffice(seed: number): Facade {
  const p = new Painter();
  const rnd = mulberry32(seed);
  for (let row = 0; row < FLOORS; row++) {
    for (let col = 0; col < BAYS; col++) {
      const x = col * CELL;
      const y = row * CELL;
      const wall = 206 + rnd() * 16;
      p.rect(x, y, CELL, CELL, { day: grey(wall, -6), rough: 0.86, metal: 0 });
      p.rect(x, y, CELL, 2, { day: grey(wall - 26, -6), rough: 0.9, metal: 0 });
      const wide = rnd() < 0.5 ? 3 : 7;
      p.rect(x + wide, y + 8, CELL - wide * 2, 15, { day: grey(72 + rnd() * 26, 9), rough: 0.12, metal: 0.86, tilt: 0.03 });
      p.rect(x + wide, y + 23, CELL - wide * 2, 1, { day: grey(wall + 22, -6), rough: 0.8, metal: 0 });
      if (rnd() < 0.22) {
        p.rect(x + wide + 1, y + 9, CELL - wide * 2 - 2, 13, {
          day: grey(80, 9),
          lit: rgba(rnd() < 0.8 ? WARM : COOL, 0.35 + rnd() * 0.5),
          rough: 0.12,
          metal: 0.86,
        });
      }
    }
  }
  return p.done(3.6, 3.7);
}

/** 2 住宅：浅色涂料墙、规整窗洞、阳台栏板，夜里零星暖光 */
function residential(seed: number): Facade {
  const p = new Painter();
  const rnd = mulberry32(seed);
  for (let row = 0; row < FLOORS; row++) {
    for (let col = 0; col < BAYS; col++) {
      const x = col * CELL;
      const y = row * CELL;
      const wall = 226 + rnd() * 14;
      p.rect(x, y, CELL, CELL, { day: grey(wall, -4), rough: 0.9, metal: 0 });
      p.rect(x + 9, y + 5, 14, 13, { day: grey(74 + rnd() * 22, 8), rough: 0.16, metal: 0.8, tilt: 0.03 });
      p.rect(x + 8, y + 18, 16, 1, { day: grey(wall - 40, -4), rough: 0.9, metal: 0 });
      // 阳台栏板与阴影线
      p.rect(x, y + 25, CELL, 5, { day: grey(wall - 14, -4), rough: 0.88, metal: 0 });
      p.rect(x, y + 30, CELL, 2, { day: grey(wall - 48, -4), rough: 0.9, metal: 0 });
      p.rect(x, y, 1, CELL, { day: grey(wall - 30, -4), rough: 0.9, metal: 0 });
      if (rnd() < 0.16) p.rect(x + 25, y + 14, 5, 4, { day: grey(190), rough: 0.6, metal: 0.3 });
      const roll = rnd();
      if (roll < 0.27) {
        p.rect(x + 10, y + 6, 12, 11, {
          day: grey(80, 8),
          lit: rgba(roll < 0.025 ? TV : WARM, 0.3 + rnd() * 0.55),
          rough: 0.16,
          metal: 0.8,
        });
      }
    }
  }
  return p.done(3.3, 3.0);
}

/** 3 低层旧房：灰墙小窗，屋顶另用瓦色 */
function lowrise(seed: number): Facade {
  const p = new Painter();
  const rnd = mulberry32(seed);
  for (let row = 0; row < FLOORS; row++) {
    for (let col = 0; col < BAYS; col++) {
      const x = col * CELL;
      const y = row * CELL;
      const wall = 186 + rnd() * 22;
      p.rect(x, y, CELL, CELL, { day: grey(wall, -3), rough: 0.93, metal: 0 });
      p.rect(x + 11, y + 9, 10, 11, { day: grey(62 + rnd() * 22, 6), rough: 0.2, metal: 0.7 });
      p.rect(x, y, CELL, 1, { day: grey(wall - 30, -3), rough: 0.93, metal: 0 });
      if (rnd() < 0.14) {
        p.rect(x + 12, y + 10, 8, 9, { day: grey(70, 6), lit: rgba(WARM, 0.25 + rnd() * 0.4), rough: 0.2, metal: 0.7 });
      }
    }
  }
  return p.done(3.0, 3.1);
}

/** 4 厂房仓库：压型钢板，高处一条采光带 */
function industrial(seed: number): Facade {
  const p = new Painter();
  const rnd = mulberry32(seed);
  for (let row = 0; row < FLOORS; row++) {
    for (let col = 0; col < BAYS; col++) {
      const x = col * CELL;
      const y = row * CELL;
      for (let i = 0; i < CELL; i += 2) {
        p.rect(x + i, y, 2, CELL, { day: grey(196 + (i % 4 ? 0 : 14) + rnd() * 4, 2), rough: 0.55, metal: 0.45 });
      }
      if (row % 2 === 0) p.rect(x, y + 6, CELL, 6, { day: grey(86, 8), rough: 0.2, metal: 0.75 });
      if (row % 2 === 0 && rnd() < 0.12) p.rect(x + 1, y + 7, CELL - 2, 4, { day: grey(90, 8), lit: rgba(COOL, 0.5), rough: 0.2, metal: 0.75 });
    }
  }
  return p.done(6, 5);
}

/** 5 商业裙楼：大面板 + 通长玻璃带，夜里橱窗与招牌最亮 */
function retail(seed: number): Facade {
  const p = new Painter();
  const rnd = mulberry32(seed);
  const signs = ["#ff5a4d", "#ffd24a", "#4ac6ff", "#ff8ad8", "#7be08a"];
  for (let row = 0; row < FLOORS; row++) {
    for (let col = 0; col < BAYS; col++) {
      const x = col * CELL;
      const y = row * CELL;
      const panel = 208 + rnd() * 14;
      p.rect(x, y, CELL, CELL, { day: grey(panel, -4), rough: 0.6, metal: 0.15 });
      p.rect(x + 1, y + 11, CELL - 2, 15, { day: grey(78 + rnd() * 20, 10), rough: 0.1, metal: 0.88, tilt: 0.02 });
      p.rect(x, y, 1, CELL, { day: grey(panel - 40, -4), rough: 0.6, metal: 0.2 });
      if (rnd() < 0.62) {
        p.rect(x + 2, y + 12, CELL - 4, 13, { day: grey(90, 10), lit: rgba(WARM, 0.55 + rnd() * 0.45), rough: 0.1, metal: 0.88 });
      }
      if (rnd() < 0.18) p.rect(x + 4, y + 3, CELL - 8, 6, { day: grey(120), lit: rgba(signs[Math.floor(rnd() * signs.length)]!, 0.95), rough: 0.5, metal: 0.1 });
    }
  }
  return p.done(6, 5);
}

/** 6 外滩历史建筑：石材立面，夜里自下而上整面泛光，窗洞和檐口留暗 */
function floodlit(stone: Facade): Facade {
  const ctx = context();
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, SIZE, SIZE);
  const rnd = mulberry32(77);
  for (let row = 0; row < FLOORS; row++) {
    const y = row * CELL;
    // 每层自下而上打光：檐口下最暗，窗台处最亮
    const gradient = ctx.createLinearGradient(0, y, 0, y + CELL);
    gradient.addColorStop(0, "#5f3c1c");
    gradient.addColorStop(0.35, "#a8743e");
    gradient.addColorStop(1, "#d9a765");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, y, SIZE, CELL);
    ctx.fillStyle = "rgba(18,10,4,0.6)";
    ctx.fillRect(0, y, SIZE, 2);
    for (let col = 0; col < BAYS; col++) {
      const wide = rnd() < 0.5 ? 3 : 7;
      ctx.fillStyle = "rgba(24,14,6,0.84)";
      ctx.fillRect(col * CELL + wide, y + 8, CELL - wide * 2, 15);
      if (rnd() < 0.28) {
        ctx.fillStyle = rgba(WARM, 0.42);
        ctx.fillRect(col * CELL + wide + 1, y + 9, CELL - wide * 2 - 2, 13);
      }
      ctx.fillStyle = "rgba(26,15,6,0.32)";
      ctx.fillRect(col * CELL, y, 1, CELL);
    }
  }
  return { ...stone, emissive: texture(ctx, true) };
}

export type FacadeKind = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** 按立面类型生成贴图；索引与 osm.json 里的类型编号一致 */
export function createFacades(): Facade[] {
  const stone = stoneOffice(1961);
  return [curtainWall(1998), stone, residential(2003), lowrise(1930), industrial(1987), retail(2010), floodlit(stone), bandedGlass(2008)];
}

/** 各类型立面的固有色调（与贴图相乘） */
export const FACADE_TINTS: readonly (readonly string[])[] = [
  ["#8fa7ba", "#7c96ab", "#9fb0b2", "#6c8496", "#aab5b9", "#8d9c92", "#b3aa9d", "#5f7080", "#93a4b0"],
  ["#cbbfa9", "#c1b7a5", "#b6ab97", "#d0c9ba", "#ada595", "#beae94", "#c4bdb1", "#a8a092"],
  ["#d6d0c4", "#cbc2b2", "#d8d1c6", "#c8beb4", "#bfc3c2", "#d2c4b6", "#bdb6aa", "#d0cabd", "#c4bdb0"],
  ["#b9b3a9", "#aaa49b", "#c5beb1", "#9e9991", "#b6a89b", "#c0b8ac"],
  ["#9ba8b1", "#a9afb1", "#909ba1", "#a3a9a4"],
  ["#dad5cd", "#d0c9bf", "#e1dcd3", "#c5cacd", "#d6cdc0"],
  ["#d6c7a8", "#cbbd9f", "#dccfb4", "#c4b596", "#d0c2a6"],
  ["#8aa3b6", "#9db0b6", "#7b93a6", "#a9b4b8", "#93a5a0", "#b5aea2", "#6f8799"],
];

/** 各类型屋顶的色调 */
export const ROOF_TINTS: readonly (readonly string[])[] = [
  ["#8b9094", "#9b9e9f", "#7e8488", "#a6a8a7", "#94999b"],
  ["#8f9294", "#9d9f9e", "#83888b", "#a9aaa8", "#93918c"],
  ["#9d978d", "#8c8881", "#a9a49b", "#807c76", "#a39c90", "#8f8a82"],
  ["#8b5b49", "#6f6b67", "#7e5b4d", "#605e5d", "#93604c", "#77726c"],
  ["#808c94", "#8f959a", "#7a858c"],
  ["#bab7b1", "#aaa8a3", "#c2beb6"],
  ["#8c8a84", "#9a968c", "#7f7c76"],
  ["#8b9094", "#9b9e9f", "#7e8488", "#a6a8a7", "#94999b"],
];
