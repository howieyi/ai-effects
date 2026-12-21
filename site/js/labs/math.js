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

function screen(x, y, w, u, v) {
  const h = w * 0.6;
  const px = x + w * u,
    py = y + h * v;
  return [
    text(x + w / 2, 43, w + " × " + h + " 像素", blue, 20),
    path(`M${x} ${y}h${w}v${h}h-${w}Z`, blue, 2, "#123755"),
    line(x, y + h / 2, x + w, y + h / 2, muted, 1, "5 6"),
    line(x + w / 2, y, x + w / 2, y + h, muted, 1, "5 6"),
    line(px, y, px, py, mint, 2, "5 4"),
    line(x, py, px, py, mint, 2, "5 4"),
    dot(x, y, 4, white),
    dot(px, py, 13, orange + "40"),
    dot(px, py, 6),
    text(
      x + w / 2,
      294,
      `(${Math.round(u * w)}, ${Math.round(v * h)})`,
      orange,
      23,
    ),
  ].join("");
}

export default {
  coordinates: {
    title: "坐标与归一化",
    summary: "画布变大后，怎样让标记还在原来的相对位置？",
    concept:
      "先选定起点和正方向，再量出横向和纵向的位置。各自除以画布宽和高，就能用比例记录位置。",
    experiment:
      "白点是起点，橙点上下移动。把横向位置设为 25%，再试 75%。对比两组坐标中的第一个数，看它们各占画布宽度的几分之几。",
    question:
      "一张宽 800 像素的照片上，标记距左边 600 像素。把整张照片缩到 400 像素宽，标记离左边多远？",
    answer:
      "600 除以 800 得到 0.75。新宽度乘以 0.75，标记就在距左边 300 像素处。",
    control: ["横向位置", 0, 100, 5, 25, "%"],
    draw(value, t) {
      const u = value / 100,
        v = 0.5 + 0.35 * Math.sin(t * 1.2);
      return [
        `相对坐标 (${u.toFixed(2)}, ${v.toFixed(2)})`,
        screen(38, 105, 200, u, v) + screen(302, 75, 300, u, v),
      ];
    },
  },
  vectors: {
    title: "向量与速度",
    summary: "两个人走得一样快，为什么会离得越来越远？",
    concept:
      "向量同时记录大小和方向。匀速直线运动时，用速度的两个分量分别乘以时间，就能算出位置的变化。",
    experiment:
      "每轮从白点出发，运动 4 秒再回到起点重播。向东固定为每秒 3 米，把向北分量从 0 调到 4，观察橙点的方向和速度。",
    question:
      "向东每秒 3 米，向北每秒 4 米。沿斜线匀速前进 2 秒，总共走了多远？",
    answer:
      "向东 6 米，向北 8 米。直角三角形的斜边长是 10 米，也可以直接用每秒 5 米乘以 2 秒。",
    control: ["向北速度", 0, 4, 0.5, 4, " m/s"],
    draw(v, t) {
      const secs = Math.min(t % 5, 4),
        x = 72 + 42 * secs,
        y = 273 - 14 * v * secs;
      const speed = Math.hypot(3, v);
      return [
        `速率 ${speed.toFixed(2)} 米/秒`,
        [
          line(72, 273, 72, 35, muted),
          line(72, 273, 273, 273, muted),
          text(72, 25, "北", muted),
          text(291, 279, "东", muted),
          line(72, 273, 240, 273 - 56 * v, orange, 2, "6 5"),
          line(72, 273, x, 273, blue, 4),
          line(x, 273, x, y, mint, 4),
          line(72, 273, x, y, orange, 3),
          dot(72, 273, 5, white),
          dot(x, y, 7),
          text(172, 317, "虚线为预定路线", muted, 17),
          text(465, 72, `经过 ${secs.toFixed(1)} 秒`, white, 23),
          text(465, 135, `向东 ${(3 * secs).toFixed(1)} 米`, blue, 21),
          text(465, 187, `向北 ${(v * secs).toFixed(1)} 米`, mint, 21),
          text(
            465,
            250,
            `直线距离 ${(speed * secs).toFixed(1)} 米`,
            orange,
            22,
          ),
        ].join(""),
      ];
    },
  },
  angles: {
    title: "角度与三角函数",
    summary: "摩天轮匀速转动，座舱为什么有时升得快，有时升得慢？",
    concept:
      "从圆心向右开始逆时针量角。圆上点相对圆心的横向位置等于半径乘余弦，纵向位置等于半径乘正弦。",
    experiment:
      "橙点绕圆走到指定角度，短暂停留后重播。分别设为 30° 和 150°，等橙点停住，看看哪一个数变了符号。",
    question: "半径 10 米，角度从 0° 变到 90°，座舱相对圆心升高了多少？",
    answer:
      "升高了 10 米。起初座舱与圆心等高，最后到达最高点，正好高出一个半径。",
    control: ["目标角度", 15, 360, 15, 120, "°"],
    draw(value, t) {
      const deg = Math.min(value, (t % (value / 60 + 2)) * 60),
        a = (deg * Math.PI) / 180;
      const c = Math.cos(a),
        s = Math.sin(a),
        x = 166 + 116 * c,
        y = 166 - 116 * s;
      const fmt = (n) => (Math.abs(n) < 0.0001 ? 0 : n).toFixed(2);
      return [
        `当前角度 ${Math.round(deg)}°`,
        [
          line(25, 166, 307, 166, muted, 1),
          line(166, 25, 166, 307, muted, 1),
          '<circle cx="166" cy="166" r="116" fill="none" stroke="' +
            muted +
            '" stroke-width="2"/>',
          path(
            `M202 166 A36 36 0 ${deg > 180 ? 1 : 0} 0 ${166 + 36 * c} ${166 - 36 * s}`,
            orange,
            2,
          ),
          line(166, 166, x, 166, blue, 5),
          line(x, 166, x, y, mint, 5),
          line(166, 166, x, y, orange, 2),
          dot(166, 166, 4, white),
          dot(x, y, 7),
          text(474, 64, "半径为 1", white, 22),
          text(474, 128, `横向  cos = ${fmt(c)}`, blue, 20),
          text(474, 185, `纵向  sin = ${fmt(s)}`, mint, 20),
          text(474, 260, "向右为正，向上为正", muted, 17),
        ].join(""),
      ];
    },
  },
  projection: {
    title: "相似三角形与透视",
    summary: "同一棵树，为什么离得越远，在照片里就越小？",
    concept:
      "从同一个视点看过去，物体和它的投影形成两个形状相同的三角形。镜头和物体高度不变时，距离翻倍，图像高度减半。",
    experiment:
      "橙色光点沿视线移动。把距离从 5 米改为 10 米，看蓝色物体高度和橙色投影高度分别发生什么变化。图上每米按 50 像素绘制。",
    question:
      "两根杆子在照片里一样高，远处那根的距离是近处的两倍。两根杆子实际一样高吗？",
    answer:
      "在镜头水平、两根杆子竖直且都正对镜头的条件下，远处的杆子实际高两倍。单看照片里的高度，不能把距离和实物大小分开。",
    control: ["物体距离", 5, 11, 0.5, 5, " m"],
    draw(d, t) {
      const x = 48 + 50 * d,
        h = 300 / d,
        p = 1 - ((t * 0.38) % 1);
      return [
        `投影高度 ${h.toFixed(1)} px`,
        [
          text(320, 31, "侧视图 · 固定焦距 100 像素", white, 19),
          path(`M48 246 L${x} 96 V246 Z`, blue, 2, blue + "15"),
          path(`M48 246 L148 ${246 - h} V246 Z`, orange, 2, orange + "26"),
          line(148, 73, 148, 258, muted, 1, "6 5"),
          line(148, 246, 148, 246 - h, orange, 6),
          line(x, 246, x, 96, blue, 6),
          dot(48, 246, 6, white),
          dot(48 + 50 * d * p, 246 - 150 * p, 6),
          text(48, 277, "视点"),
          text(148, 277, "投影", orange),
          text(x, 75, "高 3 米", blue),
          line(48, 307, x, 307, muted, 1),
          dot(48, 307, 3, muted),
          dot(x, 307, 3, muted),
          text((x + 48) / 2, 330, `${d} 米`, muted),
        ].join(""),
      ];
    },
  },
};
