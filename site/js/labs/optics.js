import {
  blue,
  orange,
  white,
  muted,
  mint,
  text,
  line,
  dot,
  path,
} from "./shared.js";
const rad = Math.PI / 180;
// Markers illustrate travel direction. The time scale is deliberately slowed.
function ray(x, y, u, v, color, time, offset = 0, index = 1) {
  const length = Math.hypot(u - x, v - y);
  let result = line(x, y, u, v, color, 3);
  for (
    let d = (((time * 84 - offset) % 72) + 72) % 72;
    d < length * index;
    d += 72
  ) {
    const t = d / (length * index);
    result += dot(x + (u - x) * t, y + (v - y) * t, 4, white);
  }
  return result;
}
function interfaceScene(deg, time, water) {
  const a = deg * rad,
    b = water ? Math.asin(Math.sin(a) / 1.333) : a;
  const y = water ? 170 : 254,
    r = water ? 138 : 194;
  const s = water ? 1 : -1;
  const ix = 320 - r * Math.sin(a),
    iy = y - r * Math.cos(a);
  const ox = 320 + r * Math.sin(b),
    oy = y + s * r * Math.cos(b);
  const arc = (angle, side, vertical, c) =>
    path(
      `M320 ${y + vertical * 55}A55 55 0 0 ${side * vertical < 0 ? 1 : 0} ${320 + side * 55 * Math.sin(angle)} ${y + vertical * 55 * Math.cos(angle)}`,
      c,
    );
  return [
    water ? `折射角 ${(b / rad).toFixed(1)}°` : `反射角 ${deg}°`,
    (water
      ? '<rect y="170" width="640" height="170" fill="#136999" opacity=".27"/>'
      : Array.from({ length: 30 }, (_, i) =>
          line(30 + i * 20, y, 16 + i * 20, y + 14, muted, 1),
        ).join("")) +
      line(16, y, 624, y, blue, 3) +
      line(320, water ? 28 : 40, 320, water ? 326 : 275, muted, 2, "5 5") +
      text(320, water ? 20 : 32, "法线", white, 17) +
      text(73, 78, "入射光", orange) +
      text(567, water ? 266 : 78, water ? "折射光" : "反射光", blue) +
      (water
        ? text(62, 146, "空气", muted) + text(62, 207, "淡水", blue)
        : text(320, 306, "平面镜", muted)) +
      arc(a, -1, -1, orange) +
      arc(b, 1, s, blue) +
      ray(ix, iy, 320, y, orange, time) +
      ray(320, y, ox, oy, blue, time, r, water ? 1.333 : 1) +
      dot(320, y, 5, white),
  ];
}
export default {
  reflection: {
    title: "反射与法线",
    summary: "镜子转动一点，光斑为什么会跑很远？",
    concept: "法线是垂直于镜面的参考线。镜面反射时，两束光与法线的夹角相等。",
    experiment:
      "先把入射角设成 30°，再增至 60°。比较虚线两侧的圆弧，观察两条光路是靠近还是远离镜面。",
    question: "一束光与镜面夹角为 20°，反射角是多少？",
    answer: "70°。镜面和法线相差 90°，入射角为 90° − 20°，反射角和它相等。",
    control: ["入射角", 5, 80, 1, 42, "°"],
    draw: (v, t) => interfaceScene(v, t, false),
  },
  refraction: {
    title: "折射与折射率",
    summary: "一根直筷子，插进水里怎么像折断了？",
    concept:
      "斜穿两种介质的分界面时，光会改变方向。光从空气斜射入水时向法线偏折。",
    experiment:
      "从 0° 慢慢调到 60°。橙线在空气中，蓝线在淡水中。比较它们与法线的夹角。白点表示光传播的方向和相对快慢。",
    question: "垂直入水的光没有拐弯，能说明光速不变吗？",
    answer: "不能。垂直入水时两个角都为零，水中光速仍约为空气中的四分之三。",
    control: ["空气中的入射角", 0, 80, 1, 48, "°"],
    draw: (v, t) => interfaceScene(v, t, true),
  },
  lens: {
    title: "透镜与成像",
    summary: "投影画面为什么有时放大，有时缩小？",
    concept:
      "凸透镜能使来自同一个物点的光线重新会聚。物体在焦点外时，可以在另一侧得到倒立的实像。",
    experiment:
      "焦距固定为 10 厘米。把物距从 30 厘米减到 20 厘米，再减到 15 厘米。看蓝色箭头如何改变位置和大小。",
    question:
      "物体离透镜 20 厘米，焦距是 10 厘米。把屏幕放在哪里能接到清晰的像？",
    answer: "透镜另一侧 20 厘米处。此时像和物体一样大，方向上下颠倒。",
    control: ["物距", 15, 35, 1, 25, " cm"],
    draw(u, t) {
      const v = (10 * u) / (u - 10),
        x = 320 - 7 * u,
        z = 320 + 7 * v,
        h = (48 * v) / u;
      const arrow = (cx, y, dir, c) =>
        line(cx, 170, cx, y, c, 5) +
        path(`M${cx - 9} ${y + dir * 12} L${cx} ${y} l9 ${dir * 12}`, c, 4);
      return [
        `像距 ${v.toFixed(1)} cm · ${(v / u).toFixed(2)} 倍`,
        line(18, 170, 622, 170, muted, 1.5, "6 4") +
          path(
            "M320 49 Q280 170 320 291 Q360 170 320 49",
            mint,
            2,
            "#65dcff23",
          ) +
          text(320, 29, "凸透镜", mint) +
          text(x, 94, "物体", orange) +
          text(z, 170 + h + 32, "实像", blue) +
          dot(250, 170, 5, mint) +
          dot(390, 170, 5, mint) +
          text(250, 205, "焦点", mint, 16) +
          text(390, 143, "焦点", mint, 16) +
          ray(x, 122, 320, 122, orange, t) +
          ray(320, 122, z, 170 + h, blue, t, 320 - x) +
          ray(x, 122, 320, 170, orange, t) +
          ray(320, 170, z, 170 + h, blue, t, Math.hypot(320 - x, 48)) +
          arrow(x, 122, 1, orange) +
          arrow(z, 170 + h, -1, blue),
      ];
    },
  },
  focus: {
    title: "光圈与景深",
    summary: "拍人像时，怎样让背景也看得清？",
    concept:
      "光圈控制进入镜头的光束宽度。对焦位置、焦距和观看条件相同时，缩小光圈通常能让更宽的距离范围看起来清晰。",
    experiment:
      "镜头对焦在 2 米，橙色光束来自 1 米处。把光圈值从 2 调到 8，看感光面截出的光斑如何缩小。图中横向距离与光斑已放大，忽略衍射。",
    question: "固定焦距，把 f/4 调成 f/8，开口直径会怎样变化？",
    answer: "直径减半，面积约为原来的四分之一。失焦光斑的直径也会减半。",
    control: ["光圈值", 2, 16, 1, 4, ""],
    draw(n, t) {
      // Thin lens, 50 mm, pupil at lens. Blur diameter D |1 - v_focus/v_object|.
      const blur = (50 / n) * (1 - (50 * 2000) / 1950 / ((50 * 1000) / 950));
      const r = 178 / n,
        spot = r * (1 - 245 / 365);
      let svg =
        text(97, 36, `光圈 f/${n}`, white) +
        text(342, 36, "感光面", mint) +
        text(546, 36, "光斑放大图", orange) +
        line(97, 54, 97, 170 - r, white, 8) +
        line(97, 170 + r, 97, 286, white, 8) +
        line(342, 53, 342, 287, mint, 3) +
        line(22, 170, 475, 170, muted, 1, "5 5") +
        path(
          `M97 ${170 - r} L462 170 L97 ${170 + r} Z`,
          orange,
          1,
          "#ff915619",
        );
      for (const k of [-1, 1]) {
        svg +=
          ray(97, 170 + r * k, 342, 170, blue, t) +
          ray(97, 170 + r * k, 462, 170, orange, t) +
          dot(342, 170 + k * spot, 5, orange);
      }
      return [
        `失焦光斑直径 ${blur.toFixed(2)} mm`,
        svg +
          dot(342, 170, 5, blue) +
          dot(546, 170, 67, "#182d45") +
          dot(546, 170, blur * 88, "#ff9156c9") +
          dot(546, 170, 2, white) +
          text(170, 316, "2 米处的光点对焦", blue) +
          text(464, 316, "1 米处的光点失焦", orange),
      ];
    },
  },
};
