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
const box = (x, y, w, h, color, fill = color + "19") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" stroke="${color}" fill="${fill}"/>`;
const phase = (t, n) => Math.floor(t / 1.35) % n;
const context = {
  title: "上下文组装与压缩",
  summary: "为什么对话越长，越容易挤掉眼前的证据？",
  concept:
    "一次调用的空间有限。先为必要事实、指令与输出留位置，再决定怎样压缩历史。",
  experiment:
    "把历史从 400 调到 600，再调到 800。观察何时需要压缩。下方摘要预设为 160 个 token，滑杆只改变原文长度。",
  question: "历史从 600 压到 160，空出 440 个位置。能否据此断言答案更可靠？",
  answer:
    "不能。如果只留下“已处理”却删掉“尚未到账”，空间够了，判断依据却错了。还要逐项检查摘要保留了什么。",
  control: ["历史长度", 200, 800, 50, 600, " tokens"],
  draw(v, t) {
    const fixed = 450,
      reserved = 150,
      capacity = 1000,
      available = capacity - fixed - reserved;
    let svg = text(320, 33, "窗口容量 1,000 tokens · 教学示例", white, 20);
    for (const [i, size] of [v, Math.min(v, 160)].entries()) {
      const y = 77 + i * 107;
      svg += text(
        30,
        y - 11,
        i ? "压缩历史后" : "使用原始历史",
        white,
        17,
        "start",
      );
      let offset = 30;
      for (const [n, c] of [
        [fixed, blue],
        [size, orange],
        [reserved, mint],
      ]) {
        svg +=
          box(offset, y, n * 0.4, 41, c) +
          text(offset + n * 0.2, y + 27, n, c, 18);
        offset += n * 0.4;
      }
      const free = available - size;
      svg += text(
        605,
        y - 11,
        free < 0 ? "超出 " + -free : "剩余 " + free,
        free < 0 ? orange : mint,
        17,
        "end",
      );
      svg += dot(30 + (offset - 30) * ((t * 0.35) % 1), y + 44, 4, white);
    }
    svg +=
      line(430, 70, 430, 241, white, 1, "4 4") +
      text(430, 264, "容量边界", muted, 16);
    return [
      v > available ? "需减少 " + (v - available) + " tokens" : "原文可放入",
      svg +
        text(135, 308, "指令、问题和证据", blue) +
        text(313, 308, "历史", orange) +
        text(490, 308, "预留输出", mint),
    ];
  },
};
const memory = {
  title: "会话状态与长期记忆",
  summary: "换了一个会话，还应该记住哪些事？",
  concept:
    "把记录放进当前请求前，先检查归属、用途和有效期。可跨会话的偏好与需要实时查询的业务状态分开处理。",
  experiment:
    "当前是用户甲的会话 B，正在查 O-17。调整偏好记录的年龄，观察哪些信息能进入本轮。这里的 7 天是示例策略。",
  question: "用户甲的新会话中只问“它到了吗”，系统能直接沿用旧会话的订单号吗？",
  answer:
    "若订单只属于旧会话，就不能。先请对方确认是哪张订单，再由服务端校验访问资格并查询最新状态。",
  control: ["偏好记录年龄", 0, 14, 1, 3, " 天"],
  draw(age, t) {
    const rows = [
      ["甲 · B", "订单 O-17", "当前任务", true],
      ["甲 · A", "旧订单 O-12", "会话不同", false],
      [
        "甲 · 跨会话",
        "偏好简短回答",
        age < 7 ? "偏好有效" : "偏好过期",
        age < 7,
      ],
      ["乙 · 跨会话", "偏好英语", "用户不同", false],
    ];
    let svg = ["记录范围", "内容", "检查结果"]
      .map((s, i) => text([104, 278, 528][i], 36, s, muted))
      .join("");
    rows.forEach(([scope, item, result, ok], i) => {
      const y = 78 + i * 60,
        c = ok ? mint : orange;
      svg +=
        text(104, y + 6, scope, blue) +
        text(278, y + 6, item) +
        line(357, y, 441, y, muted) +
        box(448, y - 21, 159, 42, c) +
        text(528, y + 6, result, c);
      if (phase(t, 4) === i) svg += dot(357 + 84 * ((t / 1.35) % 1), y, 6, c);
    });
    return [
      rows.filter((r) => r[3]).length + " 条进入本轮",
      svg + text(320, 319, "绿色保留 · 橙色排除 · 偏好满 7 天失效", muted, 17),
    ];
  },
};
const chunking = {
  title: "RAG 入库与文档分块",
  summary: "把一份长文档拆开，怎样避免条件和结论分家？",
  concept:
    "分块决定检索时能一起取回哪些信息。合理的重叠可以保留边界上的关系，也会增加存储和重复内容。",
  experiment:
    "固定每块最多 6 句，把重叠从 0 调到 1，再调到 3。观察第 6、7 句能否落在同一块，以及索引里一共收录了多少句次。",
  question: "第 6、7 句总是成对使用，除了增加重叠，还有什么办法？",
  answer:
    "按完整条款切分，把条件和结论放进同一块。也可以检索小块后再读取它所属的完整段落。",
  control: ["相邻块重叠", 0, 3, 1, 1, " 句"],
  draw(overlap, t) {
    const chunks = [];
    for (let i = 1; i <= 18; i += 6 - overlap) {
      chunks.push([i, Math.min(i + 5, 18)]);
      if (i + 5 >= 18) break;
    }
    const x = (i) => 81 + (i - 1) * 30;
    let svg = text(320, 31, "第 6 句是条件，第 7 句是结论", white, 20);
    for (let i = 1; i <= 18; i++)
      svg += text(x(i), 69, i, i === 6 || i === 7 ? orange : muted, 16);
    let total = 0,
      complete = 0;
    chunks.forEach(([a, b], i) => {
      const y = 91 + 41 * i,
        ok = a <= 6 && b >= 7,
        c = ok ? mint : blue;
      total += b - a + 1;
      complete += Number(ok);
      svg +=
        text(32, y + 19, "块" + (i + 1), muted, 16) +
        box(x(a) - 13, y, (b - a) * 30 + 26, 26, c);
      for (let j = a; j <= b; j++)
        svg += dot(x(j), y + 13, 5, j === 6 || j === 7 ? orange : c);
      if (phase(t, chunks.length) === i)
        svg += dot(
          x(a) - 10 + ((t / 1.35) % 1) * ((b - a) * 30 + 20),
          y + 25,
          4,
          white,
        );
    });
    return [
      chunks.length + " 块 · " + total + " 句次",
      svg +
        text(
          320,
          321,
          "包含完整条件和结论的块数：" + complete,
          complete ? mint : orange,
        ),
    ];
  },
};
const embedding = {
  title: "向量嵌入与余弦相似度",
  summary: "两个句子没有共同的关键词，怎么判断意思相近？",
  concept:
    "嵌入把内容转成一组数，余弦相似度比较两个非零向量的方向。分数高代表方向接近，不能证明内容正确。",
  experiment:
    "旋转橙色箭头到 0°、90° 和 180°，观察分数怎样变化。二维箭头用于演示几何，未调用嵌入模型。",
  question: "把向量 (3, 4) 拉长成 (6, 8)，它与原向量的余弦相似度会变成 2 吗？",
  answer:
    "不会。两者方向相同，夹角为零，相似度仍是 1。长度在除以两个向量长度的乘积时抵消了。",
  control: ["向量夹角", 0, 180, 5, 45, "°"],
  draw(deg, t) {
    const a = (deg * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a),
      x = 194 + 134 * c,
      y = 222 - 134 * s;
    const score = Math.abs(c) < 1e-8 ? 0 : c;
    const f = (t * 0.5) % 1;
    let svg =
      text(194, 40, "单位向量的方向", white, 20) +
      path("M60 222A134 134 0 0 1 328 222", muted, 1) +
      line(38, 222, 349, 222, muted) +
      line(194, 60, 194, 247, muted) +
      line(194, 222, 328, 222, blue, 5) +
      path("M317 213L331 222 317 231", blue, 2, blue) +
      line(194, 222, x, y, orange, 3) +
      path(
        `M${x - 12 * c + 6 * s} ${y + 12 * s + 6 * c} L${x} ${y} L${x - 12 * c - 6 * s} ${y + 12 * s - 6 * c}`,
        orange,
        2,
        orange,
      ) +
      line(x, y, x, 222, mint, 1.5, "6 5") +
      dot(x, y + (222 - y) * f, 4, mint) +
      dot(194 + 134 * c * f, 222 - 134 * s * f, 5, white);
    svg +=
      text(490, 114, "余弦相似度", muted) +
      text(490, 170, score.toFixed(3), mint, 36) +
      line(391, 211, 589, 211, muted, 3) +
      dot(490 + 99 * score, 211, 8, mint) +
      text(391, 245, "−1") +
      text(490, 245, "0") +
      text(589, 245, "1");
    return [
      "cos " + deg + "° = " + score.toFixed(3),
      svg +
        text(187, 297, "查询向量", blue) +
        text(416, 297, "候选段落向量", orange),
    ];
  },
};
const retrieval = {
  title: "混合召回与重排",
  summary: "先找哪些段落，再让谁排到第一位？",
  concept:
    "召回负责让必要证据进入候选集，重排负责调整已有候选的次序。没被取回的段落无法靠重排补救。",
  experiment:
    "先让两路各取 1 条，再各取 2 条。留意 C 如何进入候选。重排示例按是否同时匹配订单和到账问题打分。",
  question: "把重排器换成更强的模型，就能一定找到被两路检索同时漏掉的 C 吗？",
  answer:
    "不能。先检查原文和索引，再尝试补充查询词或扩大候选数。如果 C 没进入候选集，重排器看不到它。",
  control: ["每路取前几条", 1, 3, 1, 2, " 条"],
  draw(k, t) {
    const a = ["A", "C", "B"],
      b = ["B", "C", "A"],
      match = { A: 1, B: 1, C: 2 };
    const fused = a
      .map((id) => ({
        id,
        score: [a, b].reduce((sum, list) => {
          const r = list.indexOf(id) + 1;
          return sum + (r <= k ? 1 / (10 + r) : 0);
        }, 0),
      }))
      .filter((r) => r.score)
      .sort((l, r) => r.score - l.score);
    const ranked = [...fused].sort((l, r) => match[r.id] - match[l.id]);
    let svg = "";
    [a, b, fused, ranked].forEach((list, i) => {
      const x = 88 + 152 * i;
      svg += text(
        x,
        41,
        ["词面排序", "语义排序", "融合分数", "重排得分"][i],
        i === phase(t, 4) ? orange : white,
      );
      list.forEach((v, j) => {
        const id = v.id || v,
          y = 72 + 53 * j,
          c = i < 2 && j >= k ? muted : id === "C" ? mint : blue;
        svg +=
          box(x - 61, y, 122, 40, c) +
          text(
            x,
            y + 26,
            id +
              (i === 2
                ? "  " + v.score.toFixed(3)
                : i === 3
                  ? "  " + match[id]
                  : ""),
            c,
            17,
          );
      });
    });
    svg +=
      line(88, 245, 544, 245, muted, 1) +
      dot(88 + 456 * ((t / 5.4) % 1), 245, 6, orange);
    return [
      "首位 " + ranked[0].id + " · 候选 " + fused.length + " 条",
      svg +
        text(
          320,
          282,
          "A 订单商品　 B 通用到账说明　 C 本单到账记录",
          white,
          17,
        ) +
        text(320, 318, "灰色未入选 · 分数来自教学规则", muted, 16),
    ];
  },
};
const grounding = {
  title: "证据引用、冲突与拒答",
  summary: "查到了好几条记录，究竟能说到哪一步？",
  concept:
    "先核对来源、对象和有效时间，再逐条检查结论。只回答有依据的部分，冲突未消除时说明需要核验的事实。",
  experiment:
    "从 0 到 4 逐条加入记录。观察第 3 条为何触发核验，第 4 条又怎样明确修订关系。四条记录均为虚构。",
  question:
    "假如第 4 条只写着“已到账”，没有订单号，也没有指明替代哪条记录，能解除冲突吗？",
  answer:
    "不能。它可能描述另一笔订单，也没有消除同一时点的矛盾。应请求可追溯的权威核验记录。",
  control: ["可用记录数", 0, 4, 1, 2, " 条"],
  draw(n, t) {
    const rows = [
      "①  O-17　申请已受理",
      "②  O-17　10 时未到账",
      "③  O-17　10 时已到账",
      "④  复核　② 作废，③ 有效",
    ];
    const states = rows.slice(1, Math.min(n, 3)).map((_, i) => i === 1);
    if (n === 4) states.shift();
    const conflict = new Set(states).size > 1;
    const verdict = conflict
      ? "记录矛盾，需核验"
      : states.length
        ? states[0]
          ? "10 时已到账"
          : "10 时未到账"
        : n
          ? "只确认受理"
          : "没有可用证据";
    const source = [
      "请提供记录",
      "依据 ①",
      "依据 ②",
      "冲突 ② 与 ③",
      "依据 ③ 与 ④",
    ][n];
    let svg =
      text(171, 38, "本轮可见记录", white) +
      text(486, 38, "可以给出的结论", white);
    rows.forEach((s, i) => {
      const y = 57 + i * 63,
        c =
          i >= n || (n === 4 && i === 1)
            ? muted
            : i === 0
              ? blue
              : conflict
                ? orange
                : mint;
      svg +=
        box(26, y, 284, 46, c) +
        text(168, y + 30, i >= n ? "尚未提供" : s, c, 18);
      if (i < n && (n !== 4 || i !== 1))
        svg += line(310, y + 23, 390, 173, c, 1.4);
    });
    const f = (t * 0.56) % 1;
    if (n) {
      const i =
        n === 4
          ? [0, 2, 3][Math.floor(t * 0.56) % 3]
          : Math.floor(t * 0.56) % n;
      svg += dot(310 + 80 * f, (80 + i * 63) * (1 - f) + 173 * f, 5, orange);
    } else svg += dot(342, 173, 5 + 2 * Math.sin(t * 4), muted);
    return [
      verdict,
      svg +
        box(390, 115, 220, 116, conflict ? orange : blue) +
        text(500, 162, verdict, conflict ? orange : white, 19) +
        text(500, 201, source, blue, 17),
    ];
  },
};
export default { context, memory, chunking, embedding, retrieval, grounding };
