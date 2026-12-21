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

const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const box = (x, y, w, h, fill, stroke = "none", thickness = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${thickness}"/>`;
const spin = (t) => (1 - Math.cos(t)) / 2;

export default {
  pixels: {
    title: "像素与纹理坐标",
    summary: "一幅图铺满两块大小不同的屏幕，怎样找到同一处颜色？",
    concept:
      "像素是画面里的小格子。用宽和高的比例指定纹理上的位置，换一张分辨率不同的图也能沿用同一对坐标。",
    experiment:
      "暂停光点，把横向格数从 4 调到 16。看白框怎样缩小、列号怎样改变，再核对光点的横坐标 u。",
    question: "如果横向有 8 格，u 为 0.30，落在从左往右第几格？",
    answer: "第 3 格。0.30 × 8 = 2.4，已经跨过了两格，还没跨完第三格。",
    control: ["横向格数", 4, 16, 1, 8, " 格"],
    draw(n, t) {
      const u = 0.025 + 0.95 * spin(t * 1.1),
        v = 0.57,
        i = Math.floor(u * n),
        j = Math.floor(v * 6),
        w = 384 / n;
      const color = (col, row) =>
        `hsl(${215 - (190 * col) / (n - 1)} 72% ${27 + row * 8}%)`;
      return [
        `第 ${i + 1} 列 · 第 ${j + 1} 行`,
        text(222, 36, "纹理格子 · 左上角为起点") +
          text(528, 36, "取出的颜色") +
          repeat(n, (col) =>
            repeat(6, (row) =>
              box(
                30 + col * w,
                62 + row * 36,
                w,
                36,
                color(col, row),
                "#0c1a2c",
              ),
            ),
          ) +
          box(30 + i * w, 62 + j * 36, w, 36, "none", white, 3) +
          line(30, 62 + v * 216, 414, 62 + v * 216, white, 1, "4 4") +
          dot(30 + 384 * u, 62 + 216 * v, 8, "#152134") +
          dot(30 + 384 * u, 62 + 216 * v, 5, white) +
          box(474, 104, 108, 108, color(i, j), white, 2) +
          text(528, 253, "最近邻取样", muted) +
          text(222, 314, `u = ${u.toFixed(3)}　　 v = 0.57`, blue),
      ];
    },
  },
  shader: {
    title: "着色器与偏移采样",
    summary: "原图一动不动，为什么画出来的直线像水波一样起伏？",
    concept:
      "片元着色器可以为每个输出位置指定取色地址。让不同高度的地址左右错开，直线就会显得弯曲。",
    experiment:
      "先把偏移调到 0，再慢慢调大。橙点是原图的取色位置，白点是输出位置。比较它们的颜色和中间亮线的移动方向。",
    question:
      "某一行每个输出格都从右边 10 格取色，原图第 80 格的亮点会出现在哪里？",
    answer:
      "第 70 格。因为 70 加 10 正好是 80。取色地址向右移，看到的图案就向左移。",
    control: ["最大偏移", 0, 30, 1, 16, " 格"],
    draw(amount, t) {
      const offset = (y) => amount * Math.sin(y * 0.041 - 2 * t);
      const tracks = (x, warped) =>
        repeat(7, (i) => {
          const d = Array.from(
            { length: 61 },
            (_, k) =>
              `${k ? "L" : "M"}${x + 31 * (i - 3) - (warped ? offset(4 * k) : 0)} ${50 + 4 * k}`,
          ).join("");
          return path(d, i === 3 ? mint : blue, i === 3 ? 12 : 3);
        });
      const delta = offset(120),
        color =
          Math.abs(delta) <= 6
            ? mint
            : Math.abs(delta) >= 29.5
              ? blue
              : "#10233a";
      return [
        `中线取色偏移 ${delta.toFixed(1)} 格`,
        text(158, 30, "原图 · 取色地址", orange) +
          text(482, 30, "输出 · 固定位置", white) +
          box(22, 50, 272, 240, "#10233a") +
          box(346, 50, 272, 240, "#10233a") +
          tracks(158, false) +
          tracks(482, true) +
          line(22, 170, 618, 170, muted, 1, "6 5") +
          dot(158 + delta, 170, 10, orange) +
          dot(158 + delta, 170, 7, color) +
          dot(482, 170, 10, white) +
          dot(482, 170, 7, color) +
          text(320, 325, "虚线处的两个圆圈读取同一种颜色", muted),
      ];
    },
  },
  clipping: {
    title: "多边形裁剪",
    summary: "怎样让一条移动的斜线逐渐揭开一幅画，却不拉伸画里的物体？",
    concept:
      "用顶点围出可见区。边界变化时，图案保留原来的位置和尺寸，只有能看到的部分在变。",
    experiment:
      "把倾角调到 0，再调到 30°。蓝色区域和右侧窗口使用同一条边界，留意月亮被遮住时，圆心有没有跟着移动。",
    question: "裁剪窗口只剩原来的一半宽，画中一座完整可见的山会变窄吗？",
    answer:
      "不会。裁剪只改变哪些地方可以显示。如果想把整幅画压扁，才需要改变横向缩放比例。",
    control: ["向右下倾斜角", 0, 35, 1, 20, "°"],
    draw(deg, t) {
      const center = 85 + 100 * spin(t),
        dx = 102 * Math.tan((deg * Math.PI) / 180),
        a = center - dx,
        b = center + dx;
      const area = `M0 0H${a}L${b} 204H0Z`;
      const edge =
        line(a, 0, b, 204, orange, 3) + dot(a, 0, 5) + dot(b, 204, 5);
      return [
        `保留面积 ${((100 * center) / 270).toFixed(0)}%`,
        text(158, 37, "窗口形状") +
          text(482, 37, "裁剪后的画面") +
          `<g transform="translate(23 64)">` +
          box(0, 0, 270, 204, "#0d1d32", muted) +
          path(area, blue, 2, "#164867") +
          edge +
          dot(0, 0) +
          dot(0, 204) +
          "</g>" +
          `<g transform="translate(347 64)"><defs><clipPath id="lab-mountain"><path d="${area}"/></clipPath></defs>` +
          box(0, 0, 270, 204, "#0d1d32", muted) +
          `<g clip-path="url(#lab-mountain)">` +
          box(0, 0, 270, 204, "#21446f") +
          dot(140, 54, 30, "#ffe0a5") +
          path(
            "M0 150L55 66L123 145L200 92L270 196V204H0Z",
            "none",
            0,
            "#5399cd",
          ) +
          path(
            "M0 166L102 112L146 162L234 128L270 157V204H0Z",
            "none",
            0,
            "#268b8c",
          ) +
          path("M0 184L69 158L213 204H0Z", "none", 0, "#114466") +
          "</g>" +
          edge +
          "</g>" +
          text(320, 311, "橙线向右移动时，可见区域增大", muted),
      ];
    },
  },
  depth: {
    title: "深度缓冲与遮挡",
    summary: "两个物体投到屏幕的同一格，程序怎样决定该留下哪种颜色？",
    concept:
      "深度缓冲为每个采样位置记下已通过测试的深度。这里用较小值优先的规则，比较两个不透明物体。",
    experiment:
      "把橙片深度从 0.20 调到 0.80。看左图中它何时越过蓝片，再看右图两片相交的地方变成哪种颜色。",
    question:
      "橙片和蓝片的深度都为 0.50，先画蓝片，且必须严格更近才通过，最后重叠处是什么颜色？",
    answer: "蓝色。后来的橙片与已记录的蓝片深度相等，没有满足严格小于的条件。",
    control: ["橙片深度", 0.1, 0.9, 0.05, 0.3, ""],
    draw(z, t) {
      const x = 46 + 220 * z,
        drift = 34 * Math.sin(t * 1.25);
      const a = box(390 + drift, 91, 130, 115, "#fa8542", orange, 3);
      const b = box(429, 137, 130, 115, "#3189c3", blue, 3);
      return [
        `重叠处保留${z < 0.5 ? "橙" : "蓝"}片 · ${Math.min(0.5, z).toFixed(2)}`,
        text(155, 34, "深度标尺") +
          text(472, 34, "屏幕正面") +
          line(46, 167, 266, 167, muted) +
          line(156, 167, 156, 215, blue, 3) +
          line(x, 119, x, 167, orange, 3) +
          dot(156, 167, 8, blue) +
          dot(x, 167, 5, orange) +
          text(x, 103, z.toFixed(2), orange) +
          text(156, 241, "0.50", blue) +
          text(46, 196, "近", muted) +
          text(266, 196, "远", muted) +
          box(332, 59, 282, 221, "#10233a", muted) +
          (z < 0.5 ? b + a : a + b) +
          text(320, 319, "蓝片先画，橙片只有更近时才能覆盖它", muted),
      ];
    },
  },
};
