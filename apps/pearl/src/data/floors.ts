import { TOWERS, TOWER_IDS } from "./towers";
/**
 * 楼层与周边地标的数据。
 *
 * 标高和构件尺寸来自公开资料（总高 468 m、主体 350 m + 桅杆 118.7 m、
 * 三根 9 m 立柱、三根 7 m / 60° 斜撑、下球 50 m、上球 45 m、太空舱 16 m、
 * 259 m 悬空廊长 150 m、宽 2.15 m）；球心标高和立柱间距为示意取值，
 * 周边地标的位置取自 OpenStreetMap。
 */

export type FloorId =
  | "plaza"
  | "lower"
  | "skywalk"
  | "main"
  | "restaurant"
  | "capsule";

export type ViewMode = "exterior" | "interior";
export type TimeOfDay = "day" | "dusk" | "night";

export interface FloorSpec {
  id: FloorId;
  /** 楼层标高（米） */
  height: number;
  name: string;
  en: string;
  /** 一句话定位 */
  tagline: string;
  /** 观赏效果 */
  view: string;
  /** 看点 */
  highlights: readonly string[];
  /** 外观聚焦：环绕中心标高、环绕半径、镜头距离 */
  focus: { y: number; radius: number; distance: number };
  /** 观景视角：站位半径、眼高、视场角、初始朝向（度，0 北 / 90 东）与俯仰（度） */
  eye: {
    radius: number;
    height: number;
    fov: number;
    yaw: number;
    pitch: number;
    /** 幕墙竖梃的数量；站位会落在两根竖梃正中间 */
    mullions?: number;
  };
  /** 观景时绕塔缓慢转动的角速度（弧度/秒），仅旋转餐厅 */
  spin?: number;
}

export const FLOORS: readonly FloorSpec[] = [
  {
    id: "plaza",
    height: 0,
    name: "城市广场",
    en: "City Plaza",
    tagline: "0 m · 塔底广场与上海城市历史发展陈列馆",
    view: "站在塔底广场，平视黄浦江与对岸外滩；回头仰望，三根立柱、斜撑与下球体就在头顶。",
    highlights: ["三根 9 米立柱与 60° 斜撑", "城市历史发展陈列馆", "仰望 50 米下球体"],
    focus: { y: 30, radius: 70, distance: 330 },
    eye: { radius: 96, height: 1.7, fov: 62, yaw: 292, pitch: 16 },
  },
  {
    id: "lower",
    height: 90,
    name: "下球体观光层",
    en: "Lower Sphere",
    tagline: "90 m · 下球体户外观光平台",
    view: "从下球体向外平视：近处是黄浦江游船与滨江绿地，远处被陆家嘴楼群包围。",
    highlights: ["50 米直径下球体", "平视江面与游船", "近看塔座与斜撑"],
    focus: { y: 93, radius: 25, distance: 170 },
    eye: { radius: 22.4, height: 1.6, fov: 70, yaw: 284, pitch: -5, mullions: 60 },
  },
  {
    id: "skywalk",
    height: 259,
    name: "悬空观光廊",
    en: "Glass Skywalk",
    tagline: "259 m · 全透明悬空观光廊",
    view: "脚下是 259 米高空的全透明玻璃地板，可以直视塔底和黄浦江；环形走廊长约 150 米。",
    highlights: ["全透明玻璃地板", "垂直俯瞰塔底", "150 米环形走廊"],
    focus: { y: 259, radius: 24.5, distance: 130 },
    eye: { radius: 23.35, height: 1.6, fov: 76, yaw: 270, pitch: -38 },
  },
  {
    id: "main",
    height: 263,
    name: "主观光层",
    en: "Sky Galleria",
    tagline: "263 m · 上球体主观光层",
    view: "360° 环视全城：西望外滩万国建筑群，东南望陆家嘴的上海中心、环球金融中心与金茂大厦。",
    highlights: ["360° 全景", "外滩与陆家嘴同框", "45 米直径上球体"],
    focus: { y: 263, radius: 22.5, distance: 150 },
    eye: { radius: 20.2, height: 1.6, fov: 70, yaw: 276, pitch: -8, mullions: 72 },
  },
  {
    id: "restaurant",
    height: 267,
    name: "旋转餐厅",
    en: "Revolving Restaurant",
    tagline: "267 m · 空中旋转餐厅",
    view: "餐厅缓慢旋转，窗景依次扫过外滩、黄浦江与陆家嘴；黄昏时分两岸灯火初上。",
    highlights: ["缓慢旋转的窗景", "餐桌紧邻落地窗", "黄昏景色最佳"],
    focus: { y: 267, radius: 22.5, distance: 150 },
    // 站位在内外两圈餐桌之间，正对一张靠窗的餐桌；餐厅会转，竖梃会自然扫过视线
    eye: { radius: 16.2, height: 1.5, fov: 64, yaw: 270, pitch: -7 },
    spin: 0.07,
  },
  {
    id: "capsule",
    height: 351,
    name: "太空舱",
    en: "Space Capsule",
    tagline: "351 m · 塔上最高观光层",
    view: "全塔最高的观光层，视野越过周边高楼，俯瞰整个上海，晴天可远眺长江口方向。",
    highlights: ["最高观光层", "16 米直径太空舱", "越过楼群俯瞰全城"],
    focus: { y: 352, radius: 8, distance: 110 },
    eye: { radius: 5.9, height: 1.6, fov: 74, yaw: 300, pitch: -13, mullions: 16 },
  },
];

export const FLOOR_BY_ID: Readonly<Record<FloorId, FloorSpec>> = Object.fromEntries(
  FLOORS.map((f) => [f.id, f]),
) as Record<FloorId, FloorSpec>;

export interface Landmark {
  id: string;
  name: string;
  note: string;
  x: number;
  y: number;
  z: number;
}

/** 场景坐标：塔轴为原点，+X 向东，+Z 向南，1 单位 = 1 米。周边地标的位置取自 OpenStreetMap */
export const LANDMARKS: readonly Landmark[] = [
  { id: "bund", name: "外滩", note: "万国建筑博览群", x: -930, y: 80, z: 200 },
  { id: "river", name: "黄浦江", note: "江面宽约 440 米", x: -275, y: 8, z: -352 },
  ...TOWER_IDS.map(id => {
    const {name, height, x, z} = TOWERS[id];
    return {id, name, note: height + " m", x, y: height + 16, z};
  }),
  { id: "pearl", name: "东方明珠", note: "468 m", x: 0, y: 483, z: 0 },
  { id: "icc", name: "国际会议中心", note: "双球形会议厅", x: -280, y: 62, z: 28 },
  { id: "mall", name: "正大广场", note: "滨江商业", x: -93, y: 62, z: 357 },
  { id: "aquarium", name: "上海海洋水族馆", note: "塔东北侧", x: 204, y: 52, z: -79 },
];

const COMPASS = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"] as const;

export function compassName(deg: number): string {
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return COMPASS[i] ?? "北";
}

export const TIME_VALUE: Readonly<Record<TimeOfDay, number>> = {
  day: 0,
  dusk: 0.5,
  night: 1,
};
