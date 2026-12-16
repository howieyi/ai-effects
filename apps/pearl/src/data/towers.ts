// Approximate local offsets in metres from the Oriental Pearl (+X east, +Z south).
export const TOWERS = {
  jinmao: {
    name: "金茂大厦",
    short: "金茂",
    en: "Jin Mao Tower",
    x: 635,
    z: 493,
    rotation: 0.22,
    height: 420.5,
    floor: 88,
    deck: 340.1,
    feature: "层叠退台与金属尖顶",
    inside: "从环廊移向栏杆，俯看酒店中庭逐层展开的回廊。",
    special: "俯瞰中庭",
    radius: 16.6,
  },
  swfc: {
    name: "上海环球金融中心",
    short: "环球金融",
    en: "Shanghai World Financial Center",
    x: 767,
    z: 555,
    rotation: 1.05,
    height: 492,
    floor: 100,
    deck: 474,
    feature: "双曲切面与梯形天窗",
    inside: "沿横跨塔顶的观光天阁移动，低头透过玻璃地板看向下方。",
    special: "玻璃地板",
    radius: 0,
  },
  shanghai: {
    name: "上海中心大厦",
    short: "上海中心",
    en: "Shanghai Tower",
    x: 598,
    z: 684,
    rotation: 0,
    height: 632,
    floor: 118,
    deck: 546,
    feature: "螺旋上升的双层幕墙",
    inside: "沿上海之巅观光厅绕行，望向金茂和环球金融中心的塔顶。",
    special: "回望厅内",
    radius: 19.6,
  },
} as const;
export type TowerId = keyof typeof TOWERS;
export const TOWER_IDS = Object.keys(TOWERS) as TowerId[];
export type Destination = TowerId | "skyline" | "pearl";
export type Shot = "overview" | "crown" | "base" | "inside" | "special";
