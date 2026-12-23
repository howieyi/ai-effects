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

const sampling = {
  title: "时间采样与帧率",
  summary: "明明画的是圆，为什么相机记录下来却像多边形？",
  concept:
    "每一帧只能提供一次位置记录。相同速度下，帧率越低，相邻记录隔得越远。",
  question: "小球每秒转一圈，每秒只拍一次，会看到什么？",
  answer:
    "如果每次拍摄都恰好间隔一秒，照片里的球总在同一位置。光看这些照片，甚至无法判断它有没有动。",
  experiment:
    "蓝点每秒绕一圈，橙点停在最近一次拍到的位置。把帧率从 1 调到 4，再调到 30，看下方记录之间的间隔。",
  control: ["采样帧率", 1, 30, 1, 5, " 帧/秒"],
  draw(fps, t) {
    const at = (a) => [
      320 + 111 * Math.sin(2 * Math.PI * a),
      150 - 111 * Math.cos(2 * Math.PI * a),
    ];
    const samples = Array.from({ length: fps }, (_, i) => at(i / fps));
    const last = samples[Math.floor(t * fps) % fps];
    const trail = samples
      .map(
        (p, i) =>
          line(...p, ...samples[(i + 1) % fps], orange, 1.6) + dot(...p, 3),
      )
      .join("");
    let strip = line(55, 298, 585, 298, muted);
    for (let i = 0; i <= fps; i++) strip += dot(55 + (i * 530) / fps, 298, 4);
    const x = 55 + 530 * (t % 1);
    return [
      `间隔 ${(1000 / fps).toFixed(1)} 毫秒`,
      `
    <circle cx="320" cy="150" r="111" stroke="${blue}" fill="none" stroke-width="2"/>
    ${trail}${dot(...last, 11)}${dot(...at(t), 7, blue)}
    ${text(105, 121, "真实运动", blue)}${text(535, 121, "最近一帧", orange)}
    ${text(105, 157, "1 圈 / 秒")}${text(535, 157, "每步 " + (360 / fps).toFixed(1) + "°")}
    ${strip}${line(x, 284, x, 312, blue, 3)}${text(56, 329, "0 秒", muted, 16)}${text(575, 329, "1 秒", muted, 16)}`,
    ];
  },
};
const landmarks = {
  title: "关键点与手势",
  summary: "只看几个点的位置，能判断两根手指捏在一起了吗？",
  concept:
    "关键点把外形简化成一组坐标。把指尖距离除以掌宽，可以减少远近变化对判断的影响。",
  question:
    "手离镜头远了一倍，画面里的指尖间距和掌宽都变成原来的一半，判断会变吗？",
  answer:
    "不会。分子和分母同时减半，比值不变。但手掌侧转会使投影宽度改变，这条规则就可能失准。",
  experiment:
    "观察橙色的两个指尖。调大判定阈值，看看同一段动作中，右侧显示“捏合”的时间会怎样变化。",
  control: ["捏合阈值", 5, 70, 1, 30, "%"],
  draw(limit, t) {
    const gap = 5 + 45 * (1 + Math.cos(t * 2));
    const points = [
      [225, 297],
      [155, 250],
      [115, 198],
      [98, 141],
      [84, 104 + gap],
      [151, 184],
      [133, 122],
      [110, 100],
      [84, 104],
      [203, 161],
      [192, 92],
      [187, 51],
      [184, 17],
      [253, 166],
      [257, 104],
      [263, 70],
      [268, 38],
      [301, 184],
      [320, 145],
      [334, 118],
      [345, 95],
    ];
    const ratio = (gap / 150) * 100;
    const active = ratio <= limit;
    let hand = "";
    for (let i = 1; i <= 20; i++)
      hand += line(...points[i % 4 === 1 ? 0 : i - 1], ...points[i], blue, 3);
    for (let i = 5; i < 17; i += 4)
      hand += line(...points[i], ...points[i + 4], blue, 3);
    hand +=
      line(...points[5], ...points[17], mint, 3, "6 6") +
      line(...points[4], ...points[8], orange, 4);
    points.forEach(
      (p, i) =>
        (hand += dot(
          ...p,
          i === 4 || i === 8 ? 7 : 4,
          i === 4 || i === 8 ? orange : white,
        )),
    );
    return [
      "间距占掌宽 " + ratio.toFixed(1) + "%",
      hand +
        text(493, 39, "绿虚线为掌宽", mint, 16) +
        text(58, 89, "食指", orange, 16) +
        text(57, 131 + gap, "拇指", orange, 16) +
        text(493, 80, "指尖间距 ÷ 掌宽", muted) +
        text(493, 137, ratio.toFixed(1) + "%", orange, 34) +
        line(400, 174, 586, 174, muted) +
        line(400, 174, 400 + ratio * 1.86, 174, orange, 7) +
        line(400 + limit * 1.86, 157, 400 + limit * 1.86, 191, white, 3) +
        text(493, 221, "判定阈值 " + limit + "%", white) +
        text(493, 274, active ? "捏合" : "分开", active ? mint : blue, 26) +
        text(320, 328, "二维示意 · 用食指与小指的指根间距估计掌宽", muted, 16),
    ];
  },
};
const pattern = [1, 0, 0, 1, 0, 1, 1, 1, 0];
function patch(x, y, data, size) {
  return data
    .map(
      (on, i) =>
        `<rect x="${x + size * (i % 3)}" y="${y + size * Math.floor(i / 3)}" width="${size - 1}" height="${size - 1}" fill="${on ? blue : "#1f354b"}"/>`,
    )
    .join("");
}
const tracking = {
  title: "模板匹配与跟踪",
  summary: "一小块明暗图案，怎样帮我们在下一帧找到同一个物体？",
  concept:
    "把旧图案与新画面中的候选区域逐一比较，差异小的位置更值得关注。超出搜索范围的目标会被漏掉。",
  question:
    "如果画面中有两个完全相同的图案，差异分数能判断哪一个才是原来的目标吗？",
  answer:
    "不能。两者得分相同，还要参考上一帧的速度、周围更大的图案或其他线索。",
  experiment:
    "绿色圆点从上一帧的位置向右移动后停住，橙框依次检查候选块。扩大搜索范围，让它能找到真正的目标。",
  control: ["向右搜索", 1, 8, 1, 4, " 格"],
  draw(range, t) {
    const phase = t % 5;
    const target = 6;
    const candidates = Array.from({ length: 9 }, (_, i) =>
      pattern.map((v, k) => v ^ Number(k < Math.abs(target - i))),
    );
    const idx = Math.min(range, Math.floor(Math.max(0, phase - 1) * 3));
    const diff = candidates[idx].filter((v, i) => v !== pattern[i]).length;
    const done = phase > 1.6 + range / 3;
    const found = range >= target;
    let svg =
      patch(60, 35, pattern, 14) +
      text(117, 61, "模板", white, 18, "start") +
      text(417, 61, "逐格比较 · 9 个明暗值", muted);
    svg +=
      line(79, 118, 445, 118, mint, 2, "6 6") +
      dot(79 + 366 * Math.min(1, phase), 118, 7, mint) +
      text(518, 124, "目标位置", mint, 16);
    candidates.forEach((data, i) => {
      const x = 54 + i * 61;
      svg +=
        patch(x, 161, data, 17) +
        text(x + 25, 238, "+" + i, i <= range ? white : muted, 16);
    });
    svg += `<rect x="49" y="156" width="${60 + range * 61}" height="61" fill="none" stroke="${white}" stroke-dasharray="5 4"/>`;
    if (phase >= 1)
      svg += `<rect x="${50 + (done ? Math.min(target, range) : idx) * 61}" y="157" width="58" height="58" stroke="${orange}" stroke-width="3" fill="none"/>`;
    return [
      phase < 1
        ? "目标移动中"
        : done
          ? found
            ? "匹配成功"
            : "没有完全匹配"
          : "差异 " + diff + " / 9",
      svg +
        text(
          320,
          279,
          phase < 1
            ? "上一帧 → 下一帧"
            : done
              ? found
                ? "第 +6 格完全相同"
                : "范围内最佳候选仍有差异"
              : "第 +" + idx + " 格有 " + diff + " 处不同",
          orange,
          20,
        ) +
        text(
          320,
          317,
          "虚线框为搜索范围，橙框为当前比较或最终选中的位置",
          muted,
          16,
        ),
    ];
  },
};
const smoothing = {
  title: "平滑滤波与延迟",
  summary: "为什么线条更稳了，笔尖却好像追不上手指？",
  concept:
    "把这次的测量与上次的平滑结果按比例混合，可以压低短暂的抖动，也会让真正的转向变慢。",
  experiment:
    "看右侧正在出现的拐角。把旧值权重从 0% 调至 90%，比较两条线转弯的时刻。",
  question: "笔尖从 0 跳到 100 并停住，旧值占 80%。前两次平滑结果是多少？",
  answer:
    "第一次是 0 × 0.8 + 100 × 0.2 = 20。第二次是 20 × 0.8 + 100 × 0.2 = 36。它会逐步接近 100。",
  control: ["旧值权重", 0, 95, 1, 75, "%"],
  draw(value, t) {
    const weight = value / 100,
      tick = Math.floor(t * 30);
    let y = 0,
      z = 0,
      raw = "",
      smooth = "";
    for (let i = -160; i <= 113; i++) {
      const n = tick + i;
      y =
        164 +
        Math.min(72, Math.max(-72, 115 * Math.sin(n * 0.07))) +
        18 * Math.sin(n * 2.35) +
        8 * Math.cos(n * 1.26);
      z = i === -160 ? y : z * weight + y * (1 - weight);
      if (i < 0) continue;
      const p = (i ? "L" : "M") + (37 + i * 5) + " ";
      raw += p + y;
      smooth += p + z;
    }
    return [
      `新值权重 ${100 - value}%`,
      text(165, 39, "原始位置", blue) +
        text(475, 39, "平滑结果", orange) +
        line(37, 283, 605, 283, muted) +
        path(raw, blue) +
        path(smooth, orange, 3) +
        dot(602, y, 5, blue) +
        dot(602, z, 5) +
        text(37, 316, "过去", muted, 16, "start") +
        text(320, 316, "时间 →", white, 17) +
        text(603, 316, "现在", muted, 16, "end"),
    ];
  },
};
export default { sampling, landmarks, tracking, smoothing };
