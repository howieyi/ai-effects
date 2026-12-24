// Chapter order is also the suggested reading order. Each key resolves to one
// Markdown file and one definition in js/labs/<module>.js.
export const chapters = [
  [
    "math",
    "坐标与空间",
    "怎样告诉电脑，一个点在哪里？",
    [
      ["coordinates", "airdraw", "pearl", "patch-cat", "patch-lamb"],
      ["vectors", "swayline", "airdraw", "patch-cat", "coaster"],
      ["angles", "swayline", "koma"],
      ["projection", "pearl", "koma"],
    ],
  ],
  [
    "motion",
    "运动与波",
    "从秋千的往返到水面的起伏。",
    [
      ["oscillation", "swayline", "patch-lamb"],
      ["pendulum", "swayline", "coaster"],
      ["damping", "koma", "drinks"],
      ["waves", "drinks"],
    ],
  ],
  [
    "optics",
    "光与成像",
    "光怎样转弯，又怎样形成清晰的像？",
    [
      ["reflection", "drinks"],
      ["refraction", "drinks"],
      ["lens", "koma"],
      ["focus", "koma"],
    ],
  ],
  [
    "graphics",
    "图形编程",
    "从一个像素到有前后关系的画面。",
    [
      ["pixels", "drinks", "airdraw"],
      ["shader", "drinks"],
      ["clipping", "swayline"],
      ["depth", "koma", "pearl"],
    ],
  ],
  [
    "vision",
    "计算机视觉",
    "从一连串照片里，找出移动的指尖。",
    [
      ["sampling", "airdraw", "patch-cat", "coaster"],
      ["landmarks", "airdraw"],
      ["tracking", "airdraw"],
      ["smoothing", "airdraw"],
    ],
  ],
  [
    "space",
    "空间数据与算法",
    "把街道变成可计算的地图，再找路。",
    [
      ["geography", "pearl"],
      ["modeling", "pearl"],
      ["graph", "pearl"],
      ["shortest", "pearl"],
    ],
  ],
];
// Links bridge chapters without requiring a reader to follow one fixed path.
export const foundations = {
  vectors: ["coordinates"],
  angles: ["vectors"],
  projection: ["coordinates", "angles"],
  oscillation: ["angles"],
  pendulum: ["oscillation"],
  damping: ["vectors", "oscillation"],
  waves: ["oscillation"],
  reflection: ["angles"],
  refraction: ["reflection"],
  lens: ["refraction"],
  focus: ["lens", "projection"],
  pixels: ["coordinates"],
  shader: ["pixels", "waves"],
  clipping: ["angles", "coordinates"],
  depth: ["projection", "pixels"],
  sampling: ["oscillation"],
  landmarks: ["coordinates", "pixels"],
  tracking: ["vectors", "sampling", "landmarks"],
  smoothing: ["sampling", "tracking"],
  geography: ["coordinates"],
  modeling: ["geography", "projection"],
  graph: ["geography"],
  shortest: ["graph"],
};
