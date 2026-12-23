import { blue, orange, white, muted, mint, text, line, dot } from "./shared.js";

const box = (x, y, w, h, fill) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}"/>`;
const array = (length, f) => Array.from({ length }, (_, i) => f(i)).join("");
const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1) + "%" : "无样本");

export default {
  tracing: {
    title: "执行追踪与观测",
    summary: "一条回复迟了两秒，到底慢在哪一步？",
    concept:
      "追踪把一次任务拆成有起止时间的操作。并行分支中，决定下一步何时能开始的是最后完成的那条。",
    experiment:
      "橙条是查订单，蓝条是查规则。把查订单从 800 毫秒缩到 500，再缩到 200，比较总耗时。白点沿时间轴循环移动。",
    question:
      "若先查订单 800 毫秒，再查规则 500 毫秒，其他步骤不变，改成并行能省多久？",
    answer:
      "两步串行要 1300 毫秒，并行要 800 毫秒，理想情况下省 500 毫秒。前提是两步互不依赖，且资源足够。",
    control: ["查订单耗时", 100, 1500, 100, 800, " 毫秒"],
    draw(v, t) {
      const wait = Math.max(500, v),
        total = wait + 700;
      const x = (ms) => 136 + ms / 5;
      let s =
        text(320, 29, "一次客服请求 · 毫秒") +
        array(
          5,
          (i) =>
            line(x(i * 500), 66, x(i * 500), 309, muted, 1, "3 6") +
            text(x(i * 500), 56, i * 500, muted, 16),
        );
      [
        ["总耗时", 0, total, white],
        ["理解问题", 0, 300, mint],
        ["查订单", 300, v, orange],
        ["查规则", 300, 500, blue],
        ["撰写回复", 300 + wait, 400, mint],
      ].forEach(([name, start, d, c], i) => {
        const y = 90 + i * 49;
        s +=
          text(65, y + 6, name) +
          box(x(start), y - 8, d / 5, 16, c) +
          text(x(start + d) + 8, y + 6, d, c, 16, "start");
      });
      const now = x((t * 380) % total);
      return [
        `完成需 ${total} 毫秒`,
        s + line(now, 72, now, 306, white, 1.3) + dot(now, 306, 5, white),
      ];
    },
  },
  "eval-set": {
    title: "评测集与留出集",
    summary: "为什么练习题全对，遇到新问法还是答错？",
    concept:
      "开发集用于发现问题，留出集用于独立检验。按来源分组拆分，避免同一条记录的改写同时进入两边。",
    experiment:
      "每列是同一问题的两个问法。拖动分界，比较蓝色开发集和橙色留出集。观察上排有多少列同时出现两种颜色。",
    question:
      "把留出集做错的题都写进提示词，再用原题考试，能据此宣布泛化能力提高吗？",
    answer:
      "不能。这批题已经参与改进，可以保留作回归测试。需要另一批未参与调试的独立样本测量泛化。",
    control: ["留出题数", 2, 10, 2, 6, " 题"],
    draw(v, t) {
      const active = Math.floor(t * 2) % 10;
      let s =
        text(180, 30, "蓝色 · 开发集", blue) +
        text(460, 30, "橙色 · 留出集", orange);
      for (let j = 0; j < 2; j++) {
        const y = 88 + j * 144;
        s += text(
          30,
          y - 22,
          j ? "按来源成组留出" : "每组先抽一个改写",
          white,
          18,
          "start",
        );
        s += array(10, (i) => {
          const x = 36 + 58 * i;
          return (
            array(
              2,
              (r) =>
                box(
                  x,
                  y + r * 36,
                  44,
                  29,
                  (j ? i < v / 2 : i < v && r === 1) ? orange : blue,
                ) +
                text(
                  x + 22,
                  y + 21 + r * 36,
                  String.fromCharCode(65 + i) + (r + 1),
                  "#071421",
                  16,
                ),
            ) + (active === i ? line(x, y + 73, x + 44, y + 73, white, 3) : "")
          );
        });
        s += text(
          610,
          y + 94,
          `跨集合重复来源 ${j ? 0 : v} 组`,
          j ? mint : orange,
          17,
          "end",
        );
      }
      return [`开发 ${20 - v} 题 · 留出 ${v} 题`, s];
    },
  },
  grading: {
    title: "评分器与误判分析",
    summary: "自动评分说合格，有多少是真的合格？",
    concept:
      "先固定人工判定，再对比自动判定。提高通过门槛通常能减少误放，也可能错拦更多正确答案。",
    experiment:
      "圆点代表十条模拟回复，白圈逐条复核。向右移动门槛，线右侧含线上都通过。对比误放数和错拦数。",
    question: "若把门槛提高到所有回答都不通过，误放为零，是否证明评分器完美？",
    answer:
      "不。合格答案全部被错拦，召回率为零，而且没有自动通过样本，精确率无从计算。",
    control: ["通过门槛", 0, 100, 5, 70, " 分"],
    draw(v, t) {
      const data = [
        [45, 60, 72, 86, 95],
        [10, 25, 42, 62, 80],
      ];
      const x = (n) => 148 + 4.3 * n;
      const [tp, fp] = data.map((a) => a.filter((n) => n >= v).length);
      const k = Math.floor(t * 2) % 10;
      const s =
        text(320, 35, "人工判定与自动评分") +
        box(x(v), 67, x(100) - x(v), 142, "#173e45") +
        line(x(v), 59, x(v), 211, white) +
        text(x(v), 57, v, white, 16) +
        array(2, (i) => {
          const y = 105 + i * 70,
            c = i ? orange : blue;
          return (
            text(73, y + 6, i ? "人工不合格" : "人工合格", c) +
            array(
              5,
              (j) =>
                dot(x(data[i][j]), y, k === 5 * i + j ? 17 : 12, white) +
                dot(x(data[i][j]), y, 12, c),
            )
          );
        }) +
        array(5, (i) => text(x(25 * i), 233, i * 25, muted, 16)) +
        text(320, 271, `误放 ${fp} 条　错拦 ${5 - tp} 条`, orange, 21) +
        text(
          320,
          311,
          `精确率 ${pct(tp, tp + fp)}　召回率 ${pct(tp, 5)}`,
          mint,
        );
      return [`自动通过 ${tp + fp} / 10`, s];
    },
  },
  performance: {
    title: "延迟分位数与单位成功成本",
    summary: "平均响应很快，为什么还是有用户等很久？",
    concept:
      "高分位延迟显示慢请求的体验。算每次成功的成本时，失败和重试的花费也要计入总成本。",
    experiment:
      "把重试任务从 1 个调到 2 个，观察第 19 根柱子的高度。蓝柱一次成功，橙柱重试成功，红柱最终失败。白点沿排序结果移动。",
    question:
      "二十条任务里有四条重试，按图中的规则，成功几条？每次成功的成本是多少？",
    answer:
      "四条重试中两条恢复、两条失败。总计 24 次调用、18 条成功。每次调用 1 点，单位成功成本约为 1.33 点。",
    control: ["需要重试的任务", 0, 10, 1, 2, " 个"],
    draw(v, t) {
      const n = 20 - Math.floor(v / 2),
        lat = (i) => (i < 20 - v ? 1 : 5);
      const bar = (i) => 47 + 28 * i;
      const s =
        text(320, 32, "20 个任务按耗时从短到长排序") +
        array(20, (i) =>
          box(
            bar(i),
            229 - lat(i) * 33,
            19,
            lat(i) * 33,
            i >= n ? "#ff6575" : lat(i) === 5 ? orange : blue,
          ),
        ) +
        text(20, 73, "5秒", muted, 14) +
        text(20, 205, "1秒", muted, 14) +
        line(41, 230, 608, 230, muted) +
        text(bar(18) + 9, 253, "↑ P95", white, 17) +
        dot(bar(Math.floor(t * 4) % 20) + 9, 46, 5, white) +
        text(
          320,
          288,
          `平均 ${(1 + v / 5).toFixed(1)} 秒　P95 为 ${lat(18)} 秒`,
          mint,
        ) +
        text(320, 320, `总花费 ${20 + v} 点　成功 ${n} 次`, white);
      return [`${((20 + v) / n).toFixed(2)} 点 / 成功任务`, s];
    },
  },
  rollout: {
    title: "灰度发布与回滚",
    summary: "小部分人用上新版后，如何发现它出了问题？",
    concept:
      "灰度发布限制影响范围。分开比较新版和旧版的结果，并在放量之前确定停止条件。",
    experiment:
      "每个点代表 10 个请求。调高新版流量，比较总体与新版错误率。图中两版错误率固定，用来演示总体数字如何掩盖差异。",
    question: "新版停止接收新请求后，之前已经创建的重复工单会自动消失吗？",
    answer:
      "不会。切换版本只影响后续处理。还要核对已经写入的记录，按业务流程合并或撤销重复工单。",
    control: ["新版流量比例", 5, 50, 5, 10, "%"],
    draw(v, t) {
      const count = 10 * v,
        failNew = count * 0.1,
        failOld = (1000 - count) * 0.02;
      let s =
        text(320, 32, "1,000 个请求 · 每点代表 10 个请求") +
        array(100, (i) =>
          dot(
            44 + (i % 20) * 29,
            70 + Math.floor(i / 20) * 27,
            Math.floor(t * 25) % 100 === i ? 10 : 6,
            i < v ? orange : blue,
          ),
        );
      s +=
        text(170, 226, `旧版 ${failOld} / ${1000 - count} 错误`, blue) +
        text(470, 226, `新版 ${failNew} / ${count} 错误`, orange) +
        text(170, 261, "错误率 2%", blue, 21) +
        text(470, 261, "错误率 10%", orange, 21) +
        text(320, 310, "示例门槛：新版超过 5% 就暂停放量", white);
      return [`总体错误率 ${pct(failNew + failOld, 1000)}`, s];
    },
  },
  "system-design": {
    title: "完整架构与部署实践",
    summary: "十个用户同时找客服，谁来接单，谁负责执行？",
    concept:
      "入口核验身份，队列保存待处理任务，执行器推进流程，工具执行受控操作，持久存储与追踪支持恢复和复盘。",
    experiment:
      "每秒送入 6 条任务，每个执行器每秒完成 2 条。调整执行器数量，看 10 秒内排队数如何变化。每轮结束会短暂停留。",
    question:
      "增加到四个执行器，但下游每秒最多处理四次调用，每条任务都要调用一次，队列能清空吗？",
    answer:
      "不能。系统吞吐量受下游限制，每秒仍会积压至少两条。可以限流、推迟低优先级任务，或提升下游容量。",
    control: ["执行器数量", 1, 5, 1, 2, " 个"],
    draw(v, t) {
      const secs = Math.min(10, Math.floor(t % 12)),
        done = Math.min(6, 2 * v) * secs,
        waiting = 6 * secs - done;
      let s =
        text(320, 31, `模拟第 ${secs} 秒 · 累计收到 ${6 * secs} 条`) +
        line(92, 102, 542, 102, muted) +
        line(382, 102, 382, 244, muted) +
        dot(92 + 450 * (t % 1), 102, 6, orange) +
        dot(382, 102 + 142 * (t % 1), 6, mint);
      [
        ["入口", "6 条/秒"],
        ["队列", waiting + " 条"],
        ["执行器", v + " 个"],
        ["模型与工具", "调用"],
        ["状态与追踪", "持久保存"],
      ].forEach(([a, b], i) => {
        const x = i === 4 ? 382 : 92 + i * 145,
          y = i === 4 ? 245 : 102;
        s +=
          box(x - 61, y - 36, 122, 72, "#164366") +
          text(x, y - 5, a) +
          text(x, y + 22, b, i === 1 ? orange : mint, 16);
      });
      s +=
        text(152, 205, "排队任务", muted) +
        array(waiting, (i) =>
          dot(44 + (i % 10) * 23, 227 + Math.floor(i / 10) * 20, 6, orange),
        ) +
        text(534, 242, "已完成", muted) +
        text(534, 273, done + " 条", mint, 24);
      return [`处理上限 ${2 * v} 条/秒`, s];
    },
  },
};
