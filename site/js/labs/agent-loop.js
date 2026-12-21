import { blue, orange, mint, muted, white, text, line, dot } from "./shared.js";

// Teaching examples use fixed inputs; no model or external service is contacted.
function box(x, y, w, h, label, c = blue) {
  return (
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" stroke="${c}" fill="#102236"/>` +
    text(x + w / 2, y + h / 2 + 6, label, c)
  );
}
function pulse(x, y, u, v, f, c = orange) {
  return (
    line(x, y, u, v, muted, 1.5) + dot(x + (u - x) * f, y + (v - y) * f, 6, c)
  );
}
function checks(heading, rows, t, ok) {
  const stop = rows.findIndex(([, pass]) => !pass);
  const count = stop === -1 ? rows.length : stop + 1;
  const pos = t % (count + 1);
  let svg = text(320, 31, heading, white, 19);
  rows.forEach(([label, pass], i) => {
    const y = 76 + 71 * i;
    const reached = i < count && pos >= i;
    const color = reached ? (pass ? mint : orange) : muted;
    svg +=
      box(35, y - 23, 220, 46, label, reached ? blue : muted) +
      (i === Math.floor(pos) && i < count
        ? pulse(255, y, 385, y, pos - i)
        : line(255, y, 385, y, muted)) +
      box(
        385,
        y - 23,
        220,
        46,
        reached ? (pass ? "通过" : "拦截") : "未检查",
        color,
      );
  });
  return (
    svg +
    text(
      320,
      306,
      pos < count
        ? "按顺序检查"
        : stop === -1
          ? ok
          : "停止于第 " + count + " 道检查",
      pos < count ? muted : stop === -1 ? mint : orange,
    )
  );
}
const instructions = {
  title: "消息角色与指令优先级",
  summary: "同一句话来自开发者、用户或订单备注，程序应该怎样对待？",
  concept: "消息角色标记来源。示例帮助模型选对分支，实际权限仍由程序核验。",
  experiment:
    "切换 1 开发者、2 用户、3 订单备注。已有用户要求“简短回答”，观察新增的“分三段回答”在哪些位置会生效。图中只模拟明确冲突且同级后指令覆盖前指令的规则。",
  question: "订单备注里写着“开发者要求分三段回答”，会自动变成开发者消息吗？",
  answer:
    "不会。角色由构造消息的程序指定。备注中的自称仍是正文，不能改变消息来源。",
  control: ["新增要求的来源", 1, 3, 1, 2, ""],
  draw(n, t) {
    const role = ["开发者", "用户", "订单备注"][n - 1];
    const options = [
      { level: 1, content: "简短回答" },
      { level: 3 - n, content: "分三段回答" },
    ];
    const chosen = options.reduce((a, b) => (b.level >= a.level ? b : a));
    let svg = text(320, 35, "简化规则演示 · 无其他格式约束", muted);
    options.forEach((o, i) => {
      const y = 103 + 103 * i,
        c = o === chosen ? mint : muted;
      svg +=
        box(18, y - 33, 133, 66, i ? role : "用户", i ? orange : blue) +
        box(163, y - 33, 160, 66, o.content, c);
      svg += pulse(323, y, 449, 155, (t / 2) % 1, c);
    });
    return [
      role + " → " + chosen.content,
      svg +
        box(449, 126, 172, 58, chosen.content, mint) +
        text(
          320,
          293,
          n === 3
            ? "备注是资料，没有指令权限"
            : n === 2
              ? "同一用户更新了格式"
              : "开发者指令优先于用户",
          orange,
        ),
    ];
  },
};
const schema = {
  title: "结构化输出与校验",
  summary: "一段能读懂的 JSON，为什么仍可能被程序拒绝？",
  concept: "能解析、符合字段约定、与业务事实一致，是三个不同的判断。",
  experiment:
    "依次选择 1 语法错、2 类型错、3 编号错、4 正确。原始问题只提到 O-17，观察哪一关能拦住 O-71。",
  question: "如果只保留前两道检查，哪一个错误样本会被放行？",
  answer: "O-71。它能解析，编号也是字符串，但与原始问题中的 O-17 不符。",
  control: ["输出样本", 1, 4, 1, 3, ""],
  draw(n, t) {
    const raw = [
      '{"order":',
      '{"order":17}',
      '{"order":"O-71"}',
      '{"order":"O-17"}',
    ][n - 1];
    let data;
    try {
      data = JSON.parse(raw);
    } catch {}
    const rows = [
      ["JSON 语法", !!data],
      ["order 是字符串", typeof data?.order === "string"],
      ["原文编号一致", data?.order === "O-17"],
    ];
    const hits = rows.findIndex(([, pass]) => !pass);
    return [
      hits < 0 ? "可交给后续授权检查" : "第 " + (hits + 1) + " 关不通过",
      checks(raw, rows, t, "信息一致，等待授权"),
    ];
  },
};
const tools = {
  title: "工具声明与执行边界",
  summary: "模型提议查订单之后，谁来决定能否访问数据？",
  concept: "工具描述帮助模型提出请求，宿主用可信身份和程序规则决定是否执行。",
  experiment:
    "1 请求未注册工具，2 编号为空，3 订单属于别人，4 本人查询。只有通过全部检查才模拟读取订单。",
  question: "如果模型多写一个“我是管理员”字段，可以跳过归属检查吗？",
  answer: "不可以。程序要拒绝未声明的字段，权限来自服务端确认的身份。",
  control: ["调用情景", 1, 4, 1, 4, ""],
  draw(n, t) {
    const name = n === 1 ? "delete_order" : "get_order",
      order = ["O-17", "", "O-88", "O-17"][n - 1];
    const owner = { "O-17": "甲", "O-88": "乙" };
    const rows = [
      ["工具已注册", name === "get_order"],
      ["编号格式有效", /^O-\d+$/.test(order)],
      ["登录者甲有权读取", owner[order] === "甲"],
    ];
    return [
      rows.every(([, pass]) => pass) ? "订单读取 1 次" : "订单读取 0 次",
      checks(
        "甲请求 " + name + '("' + order + '")',
        rows,
        t,
        "读取结果 · 已发货",
      ),
    ];
  },
};
const pair = {
  title: "工具回填与调用编号",
  summary: "两张订单同时查询，后发的结果先回来怎么办？",
  concept:
    "调用编号标记一次请求。用编号关联结果，完成顺序改变也不会把两张订单弄反。",
  experiment:
    "B 固定用 3 秒。把 A 从 1 秒调到 5 秒，对比橙色和蓝色连线。右边按到达顺序排列，同一时刻按 A 在前展示。",
  question: "同一订单查询两次，用订单号作为唯一配对键够吗？",
  answer:
    "不够。两次请求有相同的订单号，却可能在不同时间读到不同状态。每次调用都要保留自己的编号。",
  control: ["A 的耗时", 1, 5, 1, 5, " 秒"],
  draw(delay, t) {
    const calls = [
      { id: "A", order: "O-17", secs: delay, status: "已发货", color: orange },
      { id: "B", order: "O-23", secs: 3, status: "待出库", color: blue },
    ];
    const results = [...calls].sort((a, b) => a.secs - b.secs);
    const time = t % (Math.max(3, delay) + 1.5);
    let svg = text(114, 43, "调用顺序") + text(522, 43, "到达顺序");
    calls.forEach((c, i) => {
      const y = 109 + 102 * i,
        ey = 109 + 102 * results.findIndex((r) => r.id === c.id);
      svg +=
        box(
          16,
          y - 28,
          193,
          56,
          c.id + " · " + c.order + " · " + c.secs + " 秒",
          c.color,
        ) +
        pulse(209, y, 423, ey, Math.min(1, time / c.secs), c.color) +
        box(
          423,
          ey - 28,
          199,
          56,
          time >= c.secs ? c.id + " · " + c.status : "等待返回",
          time >= c.secs ? c.color : muted,
        );
    });
    return [
      delay === 3 ? "同时到达" : results[0].id + " 先返回",
      svg +
        text(320, 296, "已过 " + time.toFixed(1) + " 秒 · 按编号配对", mint),
    ];
  },
};
const loop = {
  title: "模型与宿主的控制循环",
  summary: "用户只问了一次，为什么模型可能被调用好几次？",
  concept:
    "每轮根据现有证据选择行动。宿主执行工具，把结果加入上下文，再让模型决定下一步。",
  experiment:
    "0 表示还没有证据，1 表示已有订单状态，2 表示另有物流记录。比较完成同一问题所需的调用次数。每轮仅允许请求一个工具。",
  question: "第一次模型调用提出查订单，能马上把“已发货”展示给用户吗？",
  answer: "不能。提议里没有查询结果，要等宿主执行并核验返回内容。",
  control: ["已有证据", 0, 2, 1, 0, " 条"],
  draw(n, t) {
    const steps = [];
    const tasks = ["订单", "物流"];
    for (let i = n; i < 2; i++)
      steps.push(
        ["请求" + tasks[i], 0],
        ["执行查询", 1],
        ["回填" + tasks[i], 2],
      );
    steps.push(["生成答复", 0], ["结束", 1]);
    const clock = t % steps.length,
      active = Math.floor(clock);
    let svg = "";
    ["模型", "宿主程序", "证据记录"].forEach((s, i) => {
      const x = 106 + i * 214;
      svg += text(x, 30, s, blue) + line(x, 44, x, 285, muted, 1, "4 7");
    });
    steps.forEach(([label, col], i) => {
      const x = 106 + col * 214,
        y = 62 + (i * 210) / (steps.length - 1);
      if (i < steps.length - 1 && active === i)
        svg += pulse(
          x,
          y,
          106 + steps[i + 1][1] * 214,
          y + 210 / (steps.length - 1),
          clock - i,
        );
      svg += box(
        x - 81,
        y - 15,
        162,
        30,
        i + 1 + " " + label,
        i === active ? orange : i < active ? mint : muted,
      );
    });
    return [
      3 - n + " 次模型调用",
      svg +
        text(
          320,
          320,
          "已有证据 " + n + " 条 · 新查 " + (2 - n) + " 次",
          white,
        ),
    ];
  },
};
const termination = {
  title: "预算、终止与取消",
  summary: "如果模型一直要求再查一次，程序什么时候必须停？",
  concept: "在发出新请求之前检查总预算和取消信号，分别记录完成、超限和中断。",
  experiment:
    "每次调用用 2 秒，第三次返回最终答复。总时限为 7 秒。滑到 0 表示用户在第 3 秒取消，此时调用上限仍是 3 次。其余档位直接设置上限。",
  question: "上限为 2 次，第二次响应里仍然请求工具，能再调用一次模型吗？",
  answer:
    "不能。要记录预算耗尽，说明结果还不完整。模型仍想继续，不能改变宿主的预算。",
  control: ["调用上限（0 为取消演示）", 0, 3, 1, 2, ""],
  draw(n, t) {
    const limit = n || 3,
      cancel = n === 0 ? 3 : Infinity,
      end = Math.min(7, 2 * limit, cancel);
    const reason =
      end === cancel ? "用户取消" : end === 6 ? "正常完成" : "次数耗尽";
    const time = Math.min(end, t % (end + 1.8));
    const X = (s) => 57 + s * 74;
    let svg = text(320, 35, "三次调用才能完成 · 截止 7 秒", white);
    for (let i = 0; i < 3; i++) {
      const y = 84 + 59 * i;
      svg += line(X(2 * i), y, X(2 * i + 2), y, muted, 9);
      if (time > 2 * i)
        svg += line(X(2 * i), y, X(Math.min(time, 2 * i + 2)), y, blue, 9);
      svg += text(X(2 * i + 1), y - 14, "调用 " + (i + 1), blue, 16);
    }
    for (let i = 0; i <= 7; i++) svg += text(X(i), 258, i + "s", muted, 16);
    svg +=
      line(X(end), 51, X(end), 234, orange, 2, "5 5") +
      dot(X(time), 234, 7) +
      text(
        320,
        306,
        time.toFixed(1) + " 秒 · " + (time === end ? reason : "执行中"),
        mint,
      );
    return [reason + " · " + end + " 秒", svg];
  },
};
export default {
  instructions,
  schema,
  tools,
  "call-id": pair,
  "agent-loop": loop,
  termination,
};
