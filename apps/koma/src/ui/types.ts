import type { GarmentFrame, GarmentPiece } from "../data/cast.js";

export type KomaView = "home" | "cast" | "look";

export interface BagEntry {
  /** `${角色 id}:${单品 id}` */
  key: string;
  charIndex: number;
  product: GarmentPiece;
  look: string;
  qty: number;
}

export interface CharacterSnapshot {
  /** 头像（从模特头部截取） */
  avatar: string;
  /** 单品 id → 缩略图（从模特对应部位截取） */
  thumbs: Record<string, string>;
}

/** 每位模特解析后的取景框：头部取景按该模特实际头高填入 y */
export type ResolvedFrames = Record<string, GarmentFrame & { y: number }>;

export const money = (n: number) => `$${n.toLocaleString("en-US")}`;
export const pad2 = (n: number) => String(n).padStart(2, "0");
