import { blue, orange, mint, muted, white, line, text, dot } from "./shared.js";

const box = (x, y, w, h, c) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${c}" />`;
const rect = (x, y, w, h, c) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" />`;
const caption = (s) => text(320, 318, s, muted, 16);
const pct = (p) => (p * 100).toFixed(1) + "%";
const distribution = (scores, temp = 1) => {
  const weights = scores.map((x) => Math.exp((x - Math.max(...scores)) / temp));
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / sum);
};
const api = {
  title: "第一次模型调用",
  summary: "按下发送，文字如何在网页和模型之间往返？",
  concept:
    "客户端把问题交给后端，后端带凭证发出请求，收到完整结果后再把能展示的内容交给用户。",
  experiment:
    "总等待上限是 1 秒。把模型处理时间从 600 毫秒调到 900 毫秒，注意即使处理时间小于 1 秒，整次请求也可能超时。时间轴慢放 4 倍。",
  question: "后端等到超时，能断定服务从未收到请求吗？",
  answer:
    "不能。请求可能已经到达，只有回复还在路上。超时描述的是等待方的状态。",
  control: ["模型处理时间", 100, 1400, 100, 600, " 毫秒"],
  draw(ms, t) {
    const total = 200 + ms,
      limit = 1000,
      elapsed = Math.min(1600, (t % 7.6) * 250);
    const rows = [
      ["发出请求", 0, 100, blue],
      ["模型处理", 100, ms, orange],
      ["传回结果", 100 + ms, 100, mint],
    ];
    let svg = text(320, 35, "模拟一次非流式调用", white, 20);
    rows.forEach(([name, start, duration, c], i) => {
      const y = 77 + i * 63;
      svg +=
        text(18, y + 6, name, white, 17, "start") +
        line(126, y, 606, y, "#27415b") +
        rect(126 + start * 0.3, y - 10, duration * 0.3, 20, c + "48") +
        rect(
          126 + start * 0.3,
          y - 10,
          0.3 * Math.max(0, Math.min(duration, elapsed - start)),
          20,
          c,
        );
    });
    svg +=
      line(426, 54, 426, 235, orange, 2, "5 5") +
      line(126 + elapsed * 0.3, 55, 126 + elapsed * 0.3, 235, white);
    for (const n of [0, 500, 1000, 1500])
      svg += text(
        126 + n * 0.3,
        258,
        n + " ms",
        n === 1000 ? orange : muted,
        15,
      );
    return [
      total > limit
        ? "超时 " + (total - limit) + " 毫秒"
        : "总耗时 " + total + " 毫秒",
      svg + caption("往返共 200 毫秒，橙色虚线是等待上限"),
    ];
  },
};
const tokens = {
  title: "分词与向量",
  summary: "一串文字怎样变成模型能计算的数字？",
  concept:
    "分词器按词表把文字转成编号，嵌入表再把每个编号映射到一排可参与计算的数字。",
  experiment:
    "增加合并次数，观察片段数如何变化。白框逐个定位当前片段，下方显示其编号和向量。这里的词表、合并规则与向量都是教学示例。",
  question: "能用编号差的大小判断两个词意思接近吗？",
  answer:
    "不能。编号只负责查表。向量间的关系取决于训练，也不能只凭一个维度判断含义。",
  control: ["合并次数", 0, 3, 1, 1, " 次"],
  draw(n, t) {
    const pieces = [
      ["查", "订", "单", "O", "-", "1", "7"],
      ["查", "订单", "O", "-", "1", "7"],
      ["查", "订单", "O", "-", "17"],
      ["查", "订单", "O-", "17"],
    ][n];
    const vocab = ["查", "订", "单", "O", "-", "1", "7", "订单", "17", "O-"];
    const vectors = [
      [0.4, 0.2, -0.6],
      [-0.4, 0.1, 0.5],
      [0.7, -0.3, 0.8],
      [0.1, 0.7, -0.3],
      [-0.6, 0.4, 0.3],
      [0.3, 0.1, 0.1],
      [0.5, 0.9, -0.1],
      [0.8, -0.5, 0.4],
      [-0.1, 0.8, 0.6],
      [0.6, 0.2, -0.3],
    ];
    const active = Math.floor(t * 1.3) % pieces.length;
    let svg = text(320, 39, "查订单O-17", white, 24);
    pieces.forEach((token, i) => {
      const x = 320 + (i - (pieces.length - 1) / 2) * 79,
        c = i === active ? white : blue;
      svg +=
        box(x - 34, 63, 68, 52, c + "22") +
        text(x, 97, token, c, 21) +
        text(x, 150, "#" + (vocab.indexOf(token) + 1), c);
      if (i === active)
        svg +=
          `<rect x="${x - 34}" y="63" width="68" height="52" rx="6" stroke="white" fill="none"/>` +
          line(x, 162, 320, 206, orange);
    });
    const id = vocab.indexOf(pieces[active]);
    svg += text(320, 231, "嵌入表第 " + (id + 1) + " 行", orange);
    vectors[id].forEach((v, i) => {
      const x = 320 + (i - 1) * 100;
      svg +=
        box(x - 44, 244, 88, 38, v > 0 ? "#17506b" : "#6d3928") +
        text(x, 270, v.toFixed(1));
    });
    return [
      pieces.length + " 个片段",
      svg + caption("示意词表 · 每个编号映射到 3 个数"),
    ];
  },
};
const attention = {
  title: "注意力与逐步生成",
  summary: "模型处理一句话时，前文的信息如何汇入当前位置？",
  concept:
    "注意力把相关性分数换成权重，再加权汇总信息。生成时，每次新增的片段又会进入下一步的前文。",
  experiment:
    "增加“订单号”的匹配分数，观察三条线和汇总结果。这里演示一个注意力头的一次计算，三条信息各用一个数字代表。",
  question: "三条信息的分数相同，但值分别为 1、4、7，汇总得到多少？",
  answer: "相同分数对应相同权重，每条占三分之一，结果为 4。",
  control: ["订单号匹配分数", -2, 4, 0.5, 1, ""],
  draw(s, t) {
    const scores = [0, s, 1],
      weights = distribution(scores),
      values = [1, 4, 7],
      sum = weights.reduce((a, w, i) => a + w * values[i], 0);
    let svg = text(320, 34, "当前查询如何汇总前文？", white, 20);
    ["订单", "O-17", "状态"].forEach((token, i) => {
      const y = 85 + i * 80,
        c = [blue, orange, mint][i],
        p = (t * 0.5 + i / 3) % 1;
      svg +=
        text(65, y - 7, token, c, 19) +
        text(65, y + 18, "值 " + values[i], muted, 16) +
        text(165, y + 5, "分数 " + scores[i], white, 16) +
        text(262, y + 5, pct(weights[i]), c, 17) +
        line(310, y, 485, 165, c + "88", 1 + weights[i] * 11) +
        dot(310 + 175 * p, y + (165 - y) * p, 3 + weights[i] * 4, c);
    });
    return [
      "汇总值 " + sum.toFixed(2),
      svg +
        box(485, 127, 132, 76, "#223a51") +
        text(551, 155, "加权和", blue) +
        text(551, 184, sum.toFixed(2), white, 21) +
        caption("线越粗，权重越大。数值为示意，非实际模型内部记录。"),
    ];
  },
};
const sampling = {
  title: "概率与温度采样",
  summary: "同一句话输入两遍，为什么可能得到不同回答？",
  concept:
    "温度改变候选项的相对概率。采样从这个分布里抽取下一项，分值最高的一项也可能没被选中。",
  experiment:
    "假设三个候选的原始分数为 2、1、0。暂停后调整温度，看看同一个抽签点会落在哪个区间。实验使用固定的示例抽签序列，便于对照。",
  question: "如果三个候选分数完全一样，降低温度能让某一个脱颖而出吗？",
  answer: "不能。只要温度大于零，三个相同分数仍对应相同的概率。",
  control: ["温度", 0.2, 2, 0.1, 1, ""],
  draw(temp, t) {
    const weights = distribution([2, 1, 0], temp),
      draw = [0.46, 0.86, 0.17, 0.94, 0.62, 0.33, 0.77, 0.55][
        Math.floor(t / 1.3) % 8
      ];
    const labels = ["查询", "请", "我"],
      colors = [blue, orange, mint];
    let svg = text(320, 35, "下一片段的候选概率", white, 20),
      left = 0,
      chosen = 0;
    weights.forEach((w, i) => {
      const y = 63 + i * 41;
      svg +=
        text(63, y + 17, labels[i], colors[i]) +
        rect(112, y, 400, 20, "#1b334a") +
        rect(112, y, w * 400, 20, colors[i]) +
        text(567, y + 16, pct(w), colors[i]);
      svg += rect(50 + 540 * left, 212, w * 540, 24, colors[i]);
      if (draw >= left && draw < left + w) chosen = i;
      left += w;
    });
    const x = 50 + 540 * draw;
    return [
      "首选概率 " + pct(weights[0]),
      svg +
        line(x, 201, x, 247, white, 3) +
        dot(x, 198, 6, white) +
        text(
          320,
          276,
          "抽到 " + draw + "  →  选中「" + labels[chosen] + "」",
          colors[chosen],
          21,
        ) +
        caption("下方按概率切分同一条 0 到 1 的数轴"),
    ];
  },
};
const streaming = {
  title: "流式响应与完成信号",
  summary: "字已经出现在屏幕上，为什么仍然可能没有完成？",
  concept:
    "流式传输让调用方提前看到片段。只有检查了最终事件和状态，才能决定是否交付完整结果。",
  experiment:
    "每 0.5 秒收到一次事件。先完整播放，再调成只接收 5 个事件。比较两次显示的文字和最终状态。",
  question: "最后一个文字片段已到，随后连接断开，可以直接标记完成吗？",
  answer: "不能。服务端可能未完成或已失败，客户端要核对终态或按未确认处理。",
  control: ["接收事件数", 1, 6, 1, 6, " 个"],
  draw(limit, t) {
    const parts = ["已", "发", "出", "。"];
    const phase = t % 4.6,
      arrived = Math.min(limit, Math.floor(phase * 2));
    let svg = text(320, 36, limit === 6 ? "事件按顺序到达" : "", white, 20);
    const labels = ["创建", ...parts, "完成"];
    labels.forEach((label, i) => {
      const x = 70 + i * 100,
        c = i >= arrived ? "#344658" : i === 5 ? mint : blue;
      svg += box(x - 40, 65, 80, 54, c + "42") + text(x, 99, label, c, 19);
      if (i < 5) svg += line(x + 40, 92, x + 60, 92, muted);
    });
    if (limit < 6) {
      const cutoff = 20 + limit * 100;
      svg +=
        line(cutoff, 56, cutoff, 146, orange, 3, "5 4") +
        text(cutoff, 46, "断流", orange, 16);
    }
    const status =
      arrived === 6
        ? "收到完成信号"
        : arrived === limit
          ? "断流，结果未确认"
          : "等待后续事件";
    svg +=
      dot(20 + 100 * Math.min(limit, phase * 2), 135, 6, orange) +
      text(320, 182, "界面上的文字", muted) +
      text(
        320,
        224,
        parts.slice(0, Math.max(0, arrived - 1)).join("") || "…",
        white,
        30,
      ) +
      text(320, 274, status, arrived === 6 ? mint : orange);
    return [
      limit === 6 ? "完整事件流" : "模拟断流",
      svg + caption("模拟订单文本，实验不查询真实订单"),
    ];
  },
};
const budget = {
  title: "上下文窗口与计费",
  summary: "对话越聊越长，一次请求还能放下多少资料？",
  concept:
    "先为输出预留空间，再安排输入。容量按可用上限检查，费用按实际用量和适用费率计算。",
  experiment:
    "窗口设为 4,000 个词元。把历史记录从 2,000 增加到 2,500，观察剩余空间和预算。示例输入每千词元 1 点，输出每千词元 3 点，不对应真实价格。",
  question:
    "请求预留了 800 个输出词元，实际只生成 200 个，示例中输出收多少点？",
  answer: "按实际生成的 200 个计算，即 200 ÷ 1000 × 3 = 0.6 点。",
  control: ["历史记录", 0, 3500, 100, 2000, " 词元"],
  draw(history, t) {
    const used = 800 + history,
      total = used + 800,
      remain = 4000 - total,
      k = 0.106;
    const svg =
      text(320, 34, "总容量 4,000 词元", white, 21) +
      text(125, 80, "固定输入 800", blue, 17) +
      text(320, 80, "历史 " + history, orange, 17) +
      text(508, 80, "预留 800", mint, 17) +
      rect(46, 115, 4000 * k, 48, "#26394b") +
      rect(46, 115, 800 * k, 48, blue) +
      rect(46 + 800 * k, 115, history * k, 48, orange) +
      rect(46 + used * k, 115, 800 * k, 48, mint + "88") +
      line(470, 95, 470, 184, white, 3) +
      text(470, 207, "容量上限", white, 16) +
      dot(46 + total * k * ((t * 0.5) % 1), 139, 6, white) +
      text(
        320,
        249,
        remain < 0
          ? "超出 " + -remain + "，本地拦截"
          : "还可放 " + remain + " 个词元",
        remain < 0 ? orange : mint,
        21,
      ) +
      text(
        320,
        281,
        remain < 0
          ? "先裁剪历史，再重新估算"
          : "若生成 200 个，合计 " + (used / 1000 + 0.6).toFixed(1) + " 点",
        white,
      ) +
      caption("固定输入包含指令与当前问题。忽略缓存与额外开销。");
    return ["计划用量 " + total + " / 4000", svg];
  },
};
export default {
  "api-call": api,
  tokens,
  attention,
  "sampling-llm": sampling,
  streaming,
  "model-budget": budget,
};
