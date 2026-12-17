import type { FloorId } from "./floors";
import type { TowerId } from "./towers";

/**
 * 自动观光的站点。
 *
 * 顺序按「不走回头路」的一日游动线排：陆家嘴地铁站 → 水族馆 → 东方明珠 → 明珠环 →
 * 正大广场 → 浦东美术馆 → 国金中心 → 金茂 → 环球金融中心 → 上海中心 → 东昌路渡口 →
 * 轮渡 → 金陵东路渡口 → 外滩 → 人民英雄纪念塔 → 外白渡桥。
 *
 * 站点的地面位置来自 OpenStreetMap（scripts/build-osm.mjs 的 tour.anchors / tour.legs），
 * 票价、开放时间等来自公开攻略，只作参考，以官方公告为准。
 */

/** 外观环绕：围绕 at（平面坐标）转 */
interface OrbitView {
  kind: "orbit";
  at: readonly [number, number];
  y: number;
  radius: number;
  /** 与竖直方向的夹角（弧度） */
  phi: number;
  /** 镜头方位（弧度）：0 在正南，π/2 在正东 */
  theta: number;
  /** 停留时绕行的角速度（弧度/秒） */
  spin?: number;
}

/** 站在某处平视或仰望：at 为脚下的平面坐标，eye 为眼高，look 为视线落点 */
interface StandView {
  kind: "stand";
  at: readonly [number, number];
  /** 脚下的标高（桥面、码头） */
  y: number;
  eye: number;
  look: readonly [number, number, number];
  fov?: number;
  /** 停留时左右环顾的角速度（弧度/秒） */
  pan?: number;
}

/** 东方明珠的观景层：直接进入观景视角 */
interface PearlView {
  kind: "pearl";
  floor: FloorId;
  pan?: number;
}

/** 三座高楼的室内漫游：在观景点缓慢环顾 */
interface RoomView {
  kind: "room";
  tower: TowerId;
  /** ROOMS[tower] 里的楼层号 */
  floor: number;
  pan?: number;
}

/** 乘轮渡：镜头跟在渡船后上方横渡黄浦江 */
interface FerryView {
  kind: "ferry";
}

export type TourView = OrbitView | StandView | PearlView | RoomView | FerryView;

export interface TourStop {
  id: string;
  name: string;
  en: string;
  /** osm.json 里 tour.anchors / tour.legs 的键；站内楼层没有锚点 */
  anchor?: string;
  /** 一天中的时刻：0 白天，0.5 黄昏，1 夜晚 */
  time: number;
  /** 停留秒数（1 倍速） */
  dwell: number;
  summary: string;
  facts: readonly string[];
  view: TourView;
}

export const TOUR_STOPS: readonly TourStop[] = [
  {
    id: "aquarium",
    anchor: "aquarium",
    name: "上海海洋水族馆",
    en: "Shanghai Ocean Aquarium",
    time: 0,
    dwell: 9,
    summary: "从陆家嘴地铁站出站，第一站是塔东北侧的海洋水族馆。馆内以长江流域生态为主线，155 米长的海底观光隧道是招牌。",
    facts: ["155 m 海底观光隧道", "陆家嘴环路 1388 号", "约 9:00–18:00（参考）"],
    view: { kind: "orbit", at: [192, -83], y: 9, radius: 146, phi: 1.09, theta: 4.94, spin: -0.035 },
  },
  {
    id: "plaza",
    anchor: "pearl",
    name: "东方明珠 · 城市广场",
    en: "City Plaza",
    time: 0,
    dwell: 9,
    summary: "塔底广场上，三根直径 9 米的立柱与三根 60° 斜撑撑起整座塔。广场下的城市历史发展陈列馆用蜡像和模型讲上海开埠以来的变迁。",
    facts: ["三根 9 m 立柱", "三根 60° 斜撑", "城市历史发展陈列馆"],
    view: { kind: "orbit", at: [0, 0], y: 56, radius: 221, phi: 1.36, theta: 4.54, spin: 0.033 },
  },
  {
    id: "skywalk",
    name: "悬空观光廊",
    en: "Glass Skywalk · 259 m",
    time: 0.05,
    dwell: 13,
    summary: "259 米悬空观光廊：全透明玻璃地板，垂直往下能看到塔底广场；环形走廊长约 150 米。",
    facts: ["259 m · 全透明玻璃地板", "环形走廊约 150 m", "二球联票约 199–220 元（参考）"],
    view: { kind: "pearl", floor: "skywalk", pan: 0.032 },
  },
  {
    id: "main",
    name: "主观光层",
    en: "Sky Galleria · 263 m",
    time: 0.1,
    dwell: 13,
    summary: "上球体主观光层，360° 环视：西面是外滩万国建筑群，东南面是金茂、环球金融中心和上海中心。",
    facts: ["263 m · 360° 全景", "上球体直径 45 m", "日落前 1 小时景色最佳"],
    view: { kind: "pearl", floor: "main", pan: -0.023 },
  },
  {
    id: "restaurant",
    name: "旋转餐厅",
    en: "Revolving Restaurant · 267 m",
    time: 0.2,
    dwell: 14,
    summary: "267 米空中旋转餐厅，约两小时转一周，窗景依次扫过外滩、黄浦江与陆家嘴。",
    facts: ["267 m · 约 2 小时转一周", "餐桌紧邻落地窗", "自助餐需另购票（参考）"],
    view: { kind: "pearl", floor: "restaurant" },
  },
  {
    id: "capsule",
    name: "太空舱",
    en: "Space Capsule · 351 m",
    time: 0.25,
    dwell: 13,
    summary: "全塔最高的观光层，视野越过周边高楼。塔上各层开放时间约 8:30–21:30。",
    facts: ["351 m · 最高观光层", "三球联票约 220–280 元（参考）", "约 8:30–21:30（参考）"],
    view: { kind: "pearl", floor: "capsule", pan: 0.024 },
  },
  {
    id: "ring",
    anchor: "ring",
    name: "明珠环",
    en: "Mingzhu Ring",
    time: 0.3,
    dwell: 10,
    summary: "直径 117.5 米的圆形钢结构人行天桥，2010 年 4 月启用。桥面宽 9.7 米，弧长约 369 米，桥下净高不低于 5.7 米，是拍东方明珠的经典机位。",
    facts: ["直径 117.5 m", "桥面宽 9.7 m", "弧长 368.95 m", "净高 ≥ 5.7 m"],
    // 位于桥面中心线，缓慢环顾时仍能在画面内看到塔尖。
    view: { kind: "stand", at: [55.5, 138.9], y: 6.6, eye: 1.7, look: [0, 116, 0], fov: 84, pan: 0.012 },
  },
  {
    id: "mall",
    anchor: "mall",
    name: "正大广场",
    en: "Super Brand Mall",
    time: 0.3,
    dwell: 8,
    summary: "紧邻滨江的大型商业体，逛完可以在这里吃饭休整，再沿江去浦东美术馆。",
    facts: ["陆家嘴西路 168 号", "紧邻滨江大道"],
    view: { kind: "orbit", at: [-54, 355], y: 29, radius: 288, phi: 1.03, theta: 4.11, spin: 0.033 },
  },
  {
    id: "museum",
    anchor: "museum",
    name: "浦东美术馆",
    en: "Museum of Art Pudong",
    time: 0.35,
    dwell: 9,
    summary: "让·努维尔设计，2021 年开馆。建筑高约 30 米，三层的「镜厅」把黄浦江和对岸外滩框成一幅画。",
    facts: ["高约 30 m", "三层镜厅", "2021 年开馆"],
    view: { kind: "orbit", at: [-321, 184], y: 15, radius: 158, phi: 1.27, theta: 4.48, spin: 0.044 },
  },
  {
    id: "ifc",
    anchor: "ifc",
    name: "国金中心",
    en: "Shanghai IFC",
    time: 0.35,
    dwell: 9,
    summary: "国金中心双塔约 260 米高。楼下的世纪连廊是二层步行连廊，长约 543 米、宽 9 米，可以不落地一路走到金茂和环球金融中心。",
    facts: ["双塔约 260 m", "世纪连廊约 543 m", "连廊宽 9 m"],
    // 从明珠塔东侧望向两座塔楼的中点，避免绕到塔身后方。
    view: { kind: "orbit", at: [195, 338], y: 135, radius: 478, phi: 1.35, theta: 3.26, spin: 0.02 },
  },
  {
    id: "jinmao",
    anchor: "jinmao",
    name: "金茂大厦 88 层",
    en: "Jin Mao Tower · 88F",
    time: 0.4,
    dwell: 16,
    summary: "88 层观光厅，340.1 米。向外俯瞰陆家嘴，向内看酒店中庭逐层展开的回廊。",
    facts: ["88F · 340.1 m", "约 120 元（参考）", "约 8:30–21:30（参考）"],
    view: { kind: "room", tower: "jinmao", floor: 88, pan: 0.032 },
  },
  {
    id: "swfc",
    anchor: "swfc",
    name: "环球金融中心 100 层",
    en: "SWFC · 100F",
    time: 0.45,
    dwell: 16,
    summary: "100 层观光天阁，474 米，55 米长的玻璃地板悬在塔顶；97 层观光天桥 439 米，94 层观光大厅 423 米。",
    facts: ["100F · 474 m", "玻璃地板长 55 m", "97F 天桥 439 m", "约 180 元（参考）"],
    view: { kind: "room", tower: "swfc", floor: 100, pan: 0.067 },
  },
  {
    id: "shanghai",
    anchor: "shanghai",
    name: "上海中心 118 层",
    en: "Shanghai Tower · 118F",
    time: 0.5,
    dwell: 17,
    summary: "118 层上海之巅观光厅，546 米，是上海最高的观景台。125–126 层的「天时 632」里悬着 1000 吨的阻尼器「上海慧眼」；52 层的朵云书院在 239 米高处，需预约、免费。",
    facts: ["118F · 546 m", "119F 露台", "阻尼器 1000 吨", "约 180 元（参考）"],
    view: { kind: "room", tower: "shanghai", floor: 118, pan: -0.026 },
  },
  {
    id: "ferry-east",
    anchor: "ferryE",
    name: "东昌路渡口",
    en: "Dongchang Road Ferry Pier",
    time: 0.56,
    dwell: 8,
    summary: "从东昌路渡口上船。轮渡是浦东到外滩最便宜也最地道的方式：全程约 800 米，行人 2 元，两层船舱、全景玻璃天窗。",
    facts: ["东金线", "行人 2 元（参考）", "约 07:00–18:30（参考）", "两层 · 全景天窗"],
    view: { kind: "orbit", at: [322, 1104], y: 4, radius: 116, phi: 1.13, theta: 5.05, spin: 0.044 },
  },
  {
    id: "ferry",
    name: "东金线轮渡",
    en: "Dongjin Ferry",
    time: 0.66,
    dwell: 0,
    summary: "船离岸后横渡黄浦江，对岸的外滩万国建筑群逐渐铺开；黄昏时分两岸灯火初上。",
    facts: ["航程约 800 m", "金陵东路渡口下船"],
    view: { kind: "ferry" },
  },
  {
    id: "ferry-west",
    anchor: "ferryW",
    name: "金陵东路渡口",
    en: "East Jinling Road Ferry Pier",
    time: 0.72,
    dwell: 8,
    summary: "下船就是外滩中山东二路。沿江向北，步行约一公里到陈毅广场。",
    facts: ["外滩中山东二路", "到陈毅广场约 1 km"],
    view: { kind: "orbit", at: [-604, 803], y: 4, radius: 116, phi: 1.13, theta: 1.63, spin: 0.044 },
  },
  {
    id: "bund",
    anchor: "bund",
    name: "外滩 · 陈毅广场",
    en: "The Bund",
    time: 0.82,
    dwell: 13,
    summary: "外滩全长约 1.5 公里，52 幢风格各异的历史建筑沿江一字排开。陈毅铜像高 5.6 米，是外滩的标志之一；沿江灯光一般 18:00–22:00 亮起。",
    facts: ["全长约 1.5 km", "52 幢历史建筑", "陈毅铜像 5.6 m", "灯光 18:00–22:00（参考）"],
    view: { kind: "orbit", at: [-890, 96], y: 13, radius: 108, phi: 1.34, theta: 1.34, spin: 0.034 },
  },
  {
    id: "monument",
    anchor: "monument",
    name: "人民英雄纪念塔",
    en: "Monument to the People's Heroes",
    time: 0.95,
    dwell: 11,
    summary: "黄浦公园内，黄浦江与苏州河交汇处。三根高 60 米的花岗岩枪状塔体，1993 年建成，纪念为解放上海牺牲的人民英雄。",
    facts: ["三根 60 m 塔体", "1993 年建成", "黄浦江与苏州河交汇处"],
    view: { kind: "orbit", at: [-793.5, -263.7], y: 29, radius: 112, phi: 1.39, theta: 1.72, spin: 0.04 },
  },
  {
    id: "bridge",
    anchor: "bridge",
    name: "外白渡桥",
    en: "Waibaidu Bridge",
    time: 1,
    dwell: 15,
    summary: "中国第一座全钢结构铆接桥，1907 年建成，长 104.24 米，横跨苏州河口。桥上回望，陆家嘴的灯火就在江对岸。",
    facts: ["1907 年建成", "长 104.24 m", "全钢铆接结构"],
    view: { kind: "orbit", at: [-907, -379], y: 8, radius: 139, phi: 1.31, theta: -1.66, spin: 0.027 },
  },
];

export const TOUR_NOTE = "票价与开放时间来自公开攻略，仅供参考，以官方公告为准。";
