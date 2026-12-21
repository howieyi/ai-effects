import { blue, orange, mint, white, muted, text, line, dot } from "./shared.js";

function box(x, y, w, label, color = blue, size = 18) {
  return (
    `<rect x="${x - w / 2}" y="${y - 23}" width="${w}" height="46" rx="9" stroke="${color}" fill="#102338"/>` +
    text(x, y + 6, label, color, size)
  );
}
const heading = (s) => text(320, 35, s, white, 20);
const caption = (s) => text(320, 317, s, muted, 17);
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
function route(points, labels, time, color) {
  const step = time % points.length;
  const i = Math.floor(step),
    u = step - i;
  const [x, y] = points[i],
    [x1, y1] = points[Math.min(i + 1, points.length - 1)];
  return (
    repeat(points.length - 1, (j) =>
      line(...points[j], ...points[j + 1], color, 2),
    ) +
    repeat(points.length, (j) =>
      box(...points[j], 124, labels[j], j <= i ? color : muted),
    ) +
    dot(x + (x1 - x) * u, y + (y1 - y) * u - 26, 6, color)
  );
}

export default {
  workflow: {
    title: "工作流与自主选择",
    summary: "哪些步骤可以事先写好，什么时候让模型选路？",
    concept:
      "先确定哪些决定能用规则表达。只把依赖新信息、难以枚举的部分交给模型，并让程序限制它能执行的动作。",
    experiment:
      "把异常件数从 0 调到 10。比较两种方案处理同一批工单所需的总时间。这里给定的时间只用于练习。",
    question:
      "如果异常件需要的人工时间从 8 分钟降到 4 分钟，5 件异常时哪个方案用时更少？",
    answer:
      "固定流程用 10 × 1 + 5 × 4 = 30 分钟，自主方案用 10 × 2 + 5 × 3 = 35 分钟。只改人工耗时就改变了结论。",
    control: ["10 件中的异常件", 0, 10, 1, 3, " 件"],
    draw(n, t) {
      const a = 10 + 8 * n,
        b = 20 + 3 * n;
      let svg = heading("处理 10 件工单 · 依次办理");
      for (const [j, label, base, total] of [
        [0, "固定流程", 10, a],
        [1, "自主选择", 20, b],
      ]) {
        const y = 105 + 96 * j;
        svg +=
          text(73, y + 6, label) +
          line(136, y, 496, y, "#253b50", 24) +
          line(136, y, 136 + base * 4, y, blue, 24) +
          line(136 + base * 4, y, 136 + total * 4, y, orange, 24) +
          dot(
            136 + 4 * Math.min(total, (t * 14) % (Math.max(a, b) + 12)),
            y,
            6,
            white,
          ) +
          text(555, y + 6, total + " 分钟");
      }
      return [
        a === b
          ? "耗时相同"
          : (a < b ? "固定" : "自主") + "方案少 " + Math.abs(a - b) + " 分钟",
        svg +
          text(196, 267, "蓝色 · 基础用时", blue) +
          text(444, 267, "橙色 · 异常追加", orange) +
          caption("固定每件 1 分钟，异常再加 8 分钟。自主为 2 和 3 分钟。"),
      ];
    },
  },
  planning: {
    title: "任务分解与计划纠偏",
    summary: "新证据推翻原计划时，应该从哪一步重来？",
    concept:
      "把大目标拆成能核对结果的小任务。根据新证据替换失效的步骤，保留仍有效的成果。",
    experiment:
      "订单共 3 件。改变首个包裹装入的件数，观察后续应该核查哪些记录。假定已知首包已签收。",
    question: "订单还差 1 件，另一个包裹显示运输中，能直接标为全部送达吗？",
    answer:
      "不能。可以向用户解释分包和剩余物流状态，但不能把运输中误记为签收。查明原因与送达是两种目标。",
    control: ["首包装入", 1, 3, 1, 2, " 件"],
    draw(n, t) {
      const rest = 3 - n,
        y = rest ? 229 : 108;
      const steps = [
        [86, 166],
        [242, 166],
        [397, y],
        [552, y],
      ];
      return [
        "待核查 " + rest + " 件",
        heading("目标 · 查清 3 件商品各自的去向") +
          route(
            steps,
            [
              "核对订单",
              "首包 " + n + " 件",
              rest ? "查其余包裹" : "核对签收",
              "汇总证据",
            ],
            t,
            blue,
          ) +
          box(
            397,
            rest ? 108 : 229,
            124,
            rest ? "核对签收" : "查其余包裹",
            muted,
          ) +
          text(397, rest ? 68 : 278, "跳过", muted, 16) +
          caption("保留订单与首包记录，按剩余件数决定下一步"),
      ];
    },
  },
  "state-machine": {
    title: "状态机与条件路由",
    summary: "为什么一句“确认”有时能提交申请，有时却不能？",
    concept:
      "状态记录任务走到哪里。收到事件时，程序结合当前状态和条件选择下一步，并拒绝不允许的跳转。",
    experiment:
      "固定事件为用户确认。依次选择 0 缺信息、1 待确认、2 已登记，观察同一事件产生的三种结果。假设待确认的内容与授权均已核对。",
    question: "在已登记状态重复收到确认，应该再创建一次申请吗？",
    answer:
      "应返回现有申请编号。还要由存储层保证同一业务请求不会重复创建，以免两次确认同时通过检查。",
    control: ["当前状态编号", 0, 2, 1, 1, ""],
    draw(n, t) {
      const names = ["缺信息", "待确认", "已登记"],
        next = [0, 2, 2][n],
        ops = ["请补充", "登记申请", "返回编号"];
      return [
        "下一状态 · " + names[next],
        heading("同一事件 · 收到用户确认") +
          repeat(3, (j) =>
            box(
              98,
              95 + j * 76,
              142,
              j + " · " + names[j],
              j === n ? orange : muted,
            ),
          ) +
          route(
            [
              [270, 95 + n * 76],
              [410, 95 + n * 76],
              [550, 95 + n * 76],
            ],
            ["检查条件", ops[n], names[next]],
            t,
            orange,
          ) +
          line(169, 95 + n * 76, 208, 95 + n * 76, orange) +
          caption("当前状态　　　　　　　　判断　　　　　动作　　　　下一状态"),
      ];
    },
  },
  parallel: {
    title: "依赖图与并行执行",
    summary: "同时查两份资料能快多少？为什么还要等待？",
    concept:
      "满足前置条件的独立任务可以同时启动。全部结果都必需时，最慢的分支决定何时能合并。",
    experiment:
      "把查物流从 1 秒调到 6 秒，留意并行总时长何时开始增加。模型假定资源充足，不计调度开销。",
    question: "查物流从 3 秒优化到 1 秒，为什么并行方案没有变快？",
    answer:
      "查库存一直要 4 秒。两个分支同时开始，物流再快也要等库存，整体仍需 1 + 4 + 1 = 6 秒。",
    control: ["查物流耗时", 1, 6, 1, 3, " 秒"],
    draw(n, t) {
      const serial = 6 + n,
        parallel = 2 + Math.max(4, n),
        clock = t % (serial + 1);
      const bar = (y, start, duration, label, color) =>
        line(
          128 + 38 * start,
          y,
          128 + 38 * (start + duration) - 2,
          y,
          color,
          30,
        ) +
        text(127 + 38 * (start + duration / 2), y + 5, label, "#04121e", 15);
      const cap = (y, end) =>
        bar(y, 0, 1, "单", muted) + bar(y, end - 1, 1, "合", mint);
      return [
        "节约 " + (serial - parallel) + " 秒",
        heading("时间从左向右流动 · 每格 1 秒") +
          repeat(
            13,
            (i) =>
              line(128 + 38 * i, 70, 128 + 38 * i, 270, "#264057", 1) +
              text(128 + 38 * i, 61, i, muted, 14),
          ) +
          text(63, 105, "串行 " + serial + " 秒") +
          cap(100, serial) +
          bar(100, 1, n, "运", orange) +
          bar(100, 1 + n, 4, "库存", blue) +
          text(63, 210, "并行 " + parallel + " 秒") +
          cap(205, parallel) +
          bar(178, 1, n, "运", orange) +
          bar(232, 1, 4, "库存", blue) +
          line(128 + 38 * clock, 70, 128 + 38 * clock, 266, white, 2) +
          caption("单 = 核对订单　　运 = 查物流　　合 = 汇总结果"),
      ];
    },
  },
  handoff: {
    title: "多智能体协作与交接",
    summary: "请同事帮忙和把工单转给同事，差别在哪里？",
    concept:
      "委托工具时主智能体保留对话控制权。交接时接收方负责后续对话，程序需要明确移交内容、权限和终止条件。",
    experiment:
      "选择 0 代查、1 交接、2 交接后要求再次转接。这里为每张工单设置一次转接上限，再次转接由人工处理。",
    question:
      "转给物流助手后，用户问能否改地址。移交时带上订单号就能直接改吗？",
    answer:
      "订单号只用于定位。执行前还要核验身份、归属、可修改状态和对应的操作权限。",
    control: ["协作情境", 0, 2, 1, 1, ""],
    draw(n, t) {
      const actor = ["接待助手", "物流助手", "人工客服"][n];
      return [
        "接下来由" + actor + "回复",
        heading(
          [
            "委托查询 · 结果回到接待助手",
            "转交工单 · 物流助手接管",
            "再转一次 · 超出上限",
          ][n],
        ) +
          route(
            [
              [90, 163],
              [243, 163],
              [397, 163],
              [550, 163],
            ],
            [
              "接待助手",
              n ? "转交物流" : "委托物流",
              n === 0 ? "返回结果" : n === 1 ? "继续处理" : "请求再转",
              actor,
            ],
            t,
            blue,
          ) +
          text(320, 90, "允许转接 1 次", muted) +
          text(
            320,
            252,
            "已转接 " +
              Math.min(n, 1) +
              " 次　·　剩余 " +
              (1 - Math.min(n, 1)) +
              " 次",
            mint,
          ) +
          caption(
            n === 2
              ? "达到上限时转人工，不再循环分配"
              : "最后一格表示下一条用户消息的接收者",
          ),
      ];
    },
  },
  mcp: {
    title: "MCP 协商、发现与调用",
    summary: "换了工具服务器，智能体如何知道有哪些操作？",
    concept:
      "先协商协议版本和能力，再发现工具，最后按工具声明发出调用。能看见工具与有权执行是两道检查。",
    experiment:
      "选择 0 未声明工具能力、1 有工具但无订单权限、2 允许查询。假设版本兼容、连接已建立，且客户端在发出调用前先检查权限。",
    question:
      "初始化已经成功，但没有需要的工具，还能依据以前见过的名字直接调用吗？",
    answer:
      "应先核对当前服务器的能力和可用工具，检查列表是否分页或已变更。仍未找到就明确说明不可用，不要虚构结果。",
    control: ["服务情境", 0, 2, 1, 2, ""],
    draw(n, t) {
      const messages = [
        "initialize",
        "版本与能力",
        "notifications/initialized",
        "tools/list",
        "工具描述",
        "tools/call",
        "查询结果",
      ].slice(0, [3, 5, 7][n]);
      const step = (t * 1.6) % (messages.length + 1);
      return [
        ["未启用工具", "本地拦截", "返回订单状态"][n],
        text(92, 30, "客户端", blue) +
          text(548, 30, "服务器", mint) +
          line(92, 45, 92, 282, muted) +
          line(548, 45, 548, 282, muted) +
          messages
            .map((message, i) => {
              const forward = [0, 2, 3, 5].includes(i),
                a = forward ? 92 : 548,
                b = 640 - a,
                y = 60 + i * 35,
                c = step >= i ? (forward ? blue : mint) : muted;
              return (
                line(a, y, b, y, c, 1.3) +
                dot(b, y, 4, c) +
                `<rect x="190" y="${y - 15}" width="260" height="30" rx="5" fill="#102338"/>` +
                text(320, y + 6, message, c, 16) +
                (step >= i && step < i + 1
                  ? dot(a + (b - a) * (step - i), y + 14, 5)
                  : "")
              );
            })
            .join("") +
          caption(
            [
              "没有工具能力，停在初始化后",
              "能发现工具，但调用前未通过本地权限检查",
              "橙点表示消息方向，初始化完成通知无需回复",
            ][n],
          ),
      ];
    },
  },
};
