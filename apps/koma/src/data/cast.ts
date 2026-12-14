import type { CharacterPose } from "../three/vrm/VrmCharacter.js";

export type CharacterId = "sora" | "asagi" | "fuji" | "kaki" | "akane" | "gin";

/**
 * 从模特身上截取某一块的取景框。
 * y 是部位中心占身高的比例，h 是取景高度占身高的比例，
 * x 可选（左右偏移），yaw 可选（拍摄角度），head 表示按该模特实际头高取景。
 */
export interface GarmentFrame {
  /** 部位中心占身高的比例；head 取景由运行时按模特实际头高填入 */
  y?: number;
  /** 取景高度占身高的比例 */
  h: number;
  x?: number;
  yaw?: number;
  head?: boolean;
}

export interface GarmentPiece {
  id: string;
  name: string;
  /** 品类 */
  cat: string;
  /** 尺码 */
  size: string;
  price: number;
  /** 缩略图直接从模特身上截取，所以每件单品都记着自己对应的身体部位 */
  frame: GarmentFrame;
}

export interface KomaCharacter {
  id: CharacterId;
  name: string;
  kana: string;
  /** VRM 模型路径（VRoid 官方 CC0 样例模型） */
  model: string;
  /** 3D 场景里的实际身高（米），用于取景计算 */
  height: number;
  /** 单人页 3D 背景色 */
  tint: string;
  capsule: string;
  role: string;
  lead: string;
  chips: string[];
  specs: Array<[string, string]>;
  /** 站姿微调 */
  pose: CharacterPose;
  products: GarmentPiece[];
}

// 角色与商品数据。
// 模特为 VRoid 官方 CC0 样例模型，服装为模型自带；单品名称按模型上实际穿着的部位来写，
// 缩略图直接从模型对应部位截取。cat 为品类、size 为尺码。
const shoes = (): GarmentFrame => ({ y: 0.05, h: 0.2, yaw: 0.5 });
const head = (): GarmentFrame => ({ head: true, h: 0.26, yaw: 0.22 });

export const KOMA_CAST: KomaCharacter[] = [
  {
    id: "sora",
    name: "SORA",
    kana: "ソラ",
    model: "/models/HairSample_Male.vrm",
    height: 1.8,
    tint: "#d5d8e2",
    capsule: "LOW TIDE CAPSULE",
    role: "GUEST HERO",
    lead: "Off-duty. Still on the clock.",
    chips: ["Oversized", "Fleece", "Monochrome"],
    specs: [
      ["CAPSULE", "Sora 01 · off-duty"],
      ["LOOK", "Sora 180 m"],
      ["FIT", "oversized, straight"],
    ],
    pose: {
      armL: [0.22, -0.97, 0.04],
      armR: [-0.2, -0.97, 0.08],
      elbowL: 0.18,
      elbowR: 0.3,
      head: [0.02, 0.06, 0],
    },
    products: [
      { id: "top", name: "Fleece Hoodie", cat: "KNIT", size: "M", price: 168, frame: { y: 0.66, h: 0.46 } },
      { id: "bottom", name: "Slim Trouser", cat: "TROUSER", size: "40", price: 128, frame: { y: 0.32, h: 0.5 } },
      { id: "shoes", name: "Leather Sneaker", cat: "SHOES", size: "42", price: 148, frame: shoes() },
    ],
  },
  {
    id: "asagi",
    name: "ASAGI",
    kana: "アサギ",
    model: "/models/Vita.vrm",
    height: 1.68,
    tint: "#b9dcd6",
    capsule: "LOW TIDE CAPSULE",
    role: "LEAD",
    lead: "Quiet water. Fast current.",
    chips: ["Strapped", "Halter", "Thigh boot"],
    specs: [
      ["CAPSULE", "Asagi 09 · tidepool"],
      ["LOOK", "Asagi 168 m"],
      ["FIT", "fitted, layered"],
    ],
    pose: {
      legL: [0.07, -1, 0.04],
      legR: [-0.05, -1, -0.02],
      kneeL: 0.07,
      head: [0.03, -0.05, 0.03],
    },
    products: [
      { id: "top", name: "Cross-strap Halter", cat: "TOP", size: "M", price: 148, frame: { y: 0.7, h: 0.38 } },
      { id: "bottom", name: "Strapped Shorts", cat: "SHORTS", size: "S", price: 118, frame: { y: 0.5, h: 0.28 } },
      { id: "boots", name: "Thigh Boot", cat: "BOOTS", size: "38", price: 212, frame: { y: 0.22, h: 0.5 } },
      { id: "head", name: "Horn Hair Clip", cat: "HAIR", size: "ONE SIZE", price: 38, frame: head() },
    ],
  },
  {
    id: "fuji",
    name: "FUJI",
    kana: "フジ",
    model: "/models/Victoria_Rubin.vrm",
    height: 1.64,
    tint: "#e9c9dc",
    capsule: "LOW TIDE CAPSULE",
    role: "GUEST HERO",
    lead: "Soft spoken. Never unheard.",
    chips: ["Frill", "Layered", "Satin"],
    specs: [
      ["CAPSULE", "Fuji 14 · soft-knit"],
      ["LOOK", "Fuji 164 m"],
      ["FIT", "fitted, layered"],
    ],
    pose: {
      armL: [0.16, -0.98, 0.08],
      armR: [-0.16, -0.98, 0.08],
      elbowL: 0.3,
      elbowR: 0.3,
      head: [0.02, 0.04, 0.05],
    },
    products: [
      { id: "top", name: "Frill Blouse", cat: "BLOUSE", size: "M", price: 148, frame: { y: 0.73, h: 0.32 } },
      { id: "bottom", name: "Layered Mini Skirt", cat: "SKIRT", size: "S", price: 188, frame: { y: 0.52, h: 0.3 } },
      { id: "legs", name: "Over-knee Stocking", cat: "HOSIERY", size: "M", price: 46, frame: { y: 0.28, h: 0.42 } },
      { id: "shoes", name: "Satin Heel", cat: "SHOES", size: "38", price: 158, frame: shoes() },
      { id: "brooch", name: "Ribbon Brooch", cat: "ACCESSORY", size: "ONE SIZE", price: 52, frame: { y: 0.775, h: 0.14 } },
    ],
  },
  {
    id: "kaki",
    name: "KAKI",
    kana: "カキ",
    model: "/models/Sakurada_Fumiriya.vrm",
    height: 1.76,
    tint: "#f0cfae",
    capsule: "LOW TIDE CAPSULE",
    role: "LEAD",
    lead: "Pressed collar. Loose afternoon.",
    chips: ["Knit vest", "Short sleeve", "Tailored"],
    specs: [
      ["CAPSULE", "Kaki 03 · prep"],
      ["LOOK", "Kaki 176 m"],
      ["FIT", "regular, tailored"],
    ],
    pose: {
      armL: [0.24, -0.96, 0.02],
      armR: [-0.24, -0.96, 0.02],
      elbowL: 0.12,
      elbowR: 0.12,
      head: [0, -0.04, -0.02],
    },
    products: [
      { id: "vest", name: "Knit Vest", cat: "KNIT", size: "M", price: 118, frame: { y: 0.7, h: 0.36 } },
      { id: "shirt", name: "Short-sleeve Shirt", cat: "SHIRT", size: "M", price: 88, frame: { y: 0.76, h: 0.26 } },
      { id: "tie", name: "Silk Tie", cat: "TIE", size: "ONE SIZE", price: 58, frame: { y: 0.785, h: 0.12 } },
      { id: "bottom", name: "Slim Trouser", cat: "TROUSER", size: "40", price: 128, frame: { y: 0.34, h: 0.5 } },
      { id: "shoes", name: "Derby", cat: "SHOES", size: "42", price: 148, frame: shoes() },
    ],
  },
  {
    id: "akane",
    name: "AKANE",
    kana: "アカネ",
    model: "/models/Darkness_Shibu.vrm",
    height: 1.66,
    tint: "#e7b6b8",
    capsule: "LOW TIDE CAPSULE",
    role: "LEAD",
    lead: "First in. Last to leave.",
    chips: ["Jacquard", "High collar", "Sheer"],
    specs: [
      ["CAPSULE", "Akane 03 · madder"],
      ["LOOK", "Akane 166 m"],
      ["FIT", "fitted, knee length"],
    ],
    pose: {
      legL: [0.06, -1, 0.03],
      kneeL: 0.08,
      armR: [-0.18, -0.98, 0.1],
      elbowR: 0.35,
      head: [0.03, 0.05, -0.03],
    },
    products: [
      { id: "dress", name: "Jacquard Dress", cat: "DRESS", size: "M", price: 268, frame: { y: 0.56, h: 0.74 } },
      { id: "legs", name: "Sheer Tights", cat: "HOSIERY", size: "M", price: 38, frame: { y: 0.2, h: 0.36 } },
      { id: "shoes", name: "Strap Heel", cat: "SHOES", size: "38", price: 172, frame: shoes() },
      { id: "head", name: "Hair Pin", cat: "HAIR", size: "ONE SIZE", price: 42, frame: head() },
    ],
  },
  {
    id: "gin",
    name: "GIN",
    kana: "ギン",
    model: "/models/HairSample_Female.vrm",
    height: 1.62,
    tint: "#d7d3ec",
    capsule: "LOW TIDE CAPSULE",
    role: "NEW FACE",
    lead: "Silver line. Steady hand.",
    chips: ["Puff sleeve", "One-piece", "Canvas"],
    specs: [
      ["CAPSULE", "Gin 07 · silver"],
      ["LOOK", "Gin 162 m"],
      ["FIT", "relaxed, knee length"],
    ],
    pose: {
      armL: [0.18, -0.98, 0.06],
      armR: [-0.18, -0.98, 0.06],
      elbowL: 0.26,
      elbowR: 0.26,
      head: [0.02, -0.03, 0.04],
    },
    products: [
      { id: "dress", name: "Puff-sleeve Dress", cat: "DRESS", size: "M", price: 228, frame: { y: 0.6, h: 0.68 } },
      { id: "shoes", name: "Canvas Sneaker", cat: "SHOES", size: "39", price: 112, frame: shoes() },
      { id: "head", name: "Cat-ear Headband", cat: "HAIR", size: "ONE SIZE", price: 36, frame: head() },
    ],
  },
];

export const getCharacter = (index: number): KomaCharacter =>
  KOMA_CAST[index] ?? KOMA_CAST[0]!;
