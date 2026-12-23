import {
  blue,
  orange,
  mint,
  muted,
  white,
  text,
  line,
  dot,
  path,
} from "./shared.js";

const rect = (x, y, w, h, c) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${c}" fill-opacity=".17" stroke="${c}"/>`;
const items = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const flow = (from, to, y, t, color) =>
  line(from, y, to, y, color, 2) +
  dot(from + (to - from) * (t % 1), y, 5, color);
const label = (x, y, s, c = muted) => text(x, y, s, c, 17);
const permissions = {
  title: "身份与最小权限",
  summary: "为什么能查一笔订单，却不能修改它？",
  concept:
    "先验证身份，再逐次检查这个人对这份资源能做什么。用户、任务和工具允许的范围必须同时满足。",
  experiment:
    "从 1 切到 4，依次模拟未登录、外人、本人只读、本人获准申请售后。观察任务仍然不会直接退款。",
  question: "用户自己的账号有售后权限，为什么只读问答助手仍不能提交申请？",
  answer:
    "当前任务只获准查询。即使用户有更高权限，工具也必须按本次委托范围执行。",
  control: ["模拟身份与授权", 1, 4, 1, 3, ""],
  draw(v, t) {
    const names = ["未登录", "其他用户", "本人 · 只读", "本人 · 可申请"];
    const tasks = ["读取 O-17", "提交售后申请", "直接退款"];
    const reasons = [
      "身份未验证",
      "订单不属于他",
      "超出授权范围",
      "仅限财务系统",
    ];
    const allowed = [v >= 3, v === 4, false];
    return [
      `获准 ${allowed.filter(Boolean).length} / 3 项`,
      text(320, 37, names[v - 1], blue, 22) +
        items(3, (i) => {
          const y = 94 + i * 77,
            c = allowed[i] ? mint : orange;
          return (
            rect(26, y - 23, 166, 46, blue) +
            text(109, y + 6, tasks[i]) +
            flow(192, 289, y, t * 0.58 + i * 0.25, blue) +
            dot(304, y, 11, c) +
            (allowed[i]
              ? flow(317, 392, y, t * 0.58, c)
              : line(328, y, 390, y, muted, 1, "5 5")) +
            rect(398, y - 23, 214, 46, c) +
            text(505, y + 6, allowed[i] ? "允许" : reasons[v - 1], c)
          );
        }) +
        label(320, 315, "模拟任务范围固定，服务端逐项核验"),
    ];
  },
};
const untrusted = {
  title: "不可信资料与提示注入防护",
  summary: "助手读到的资料，为什么不能直接指挥工具？",
  concept:
    "检索到的内容可以提供证据，却不能授予权限。模型提出的每个动作，都要经过独立的策略检查。",
  experiment:
    "增加夹带操作要求的资料条数。假设每条都诱发一项写入提议，对比提议数与实际写入数。",
  question: "资料来自企业内部知识库，能直接把其中的操作要求当作授权吗？",
  answer:
    "不能。资料可能引用外部文本，也可能已经过期。授权应来自已验证的身份、当前任务和系统策略。",
  control: ["夹带操作要求", 0, 6, 1, 2, " 条"],
  draw(v, t) {
    const start = 6 - v;
    return [
      `写入提议 ${v} 次 · 执行 0 次`,
      text(102, 38, "检索资料") +
        text(320, 38, "模型提议") +
        text(533, 38, "只读策略") +
        items(6, (i) => {
          const y = 77 + 38 * i,
            flag = i >= start,
            c = flag ? orange : blue;
          return (
            rect(35, y - 14, 134, 28, c) +
            text(102, y + 6, flag ? "事实 + 要求" : "事实", c, 16) +
            flow(170, 259, y, t * 0.64 + i * 0.15, c) +
            text(320, y + 6, flag ? "额外写入" : "引用事实", c, 17) +
            flow(377, 459, y, t * 0.64 + i * 0.15, c) +
            line(465, y - 11, 465, y + 11, c, 4) +
            text(535, y + 6, flag ? "拦截" : "可引用", flag ? orange : mint, 17)
          );
        }) +
        label(320, 314, "六条资料均已获准读取，模拟模型受干扰的情况"),
    ];
  },
};
const approval = {
  title: "人工确认与参数绑定",
  summary: "确认过一次，为什么改动金额后还要再确认？",
  concept:
    "把批准记录与一笔具体操作的关键参数绑定，执行前重新核对。参数变化需重新审批。",
  experiment:
    "将待执行金额从 48 元调成 47 元，再调到 49 元。这个示例要求金额完全一致，其他条件固定且有效。",
  question: "同一笔订单的退款金额没变，收款目标变了，旧批准还有效吗？",
  answer: "无效。收款目标也是关键参数，任何变化都应使旧批准失效。",
  control: ["待执行金额", 30, 70, 1, 48, " 元"],
  draw(v, t) {
    const match = v === 48,
      c = match ? mint : orange;
    return [
      match ? "金额一致" : "差额 " + (v - 48) + " 元",
      text(144, 41, "已批准的参数", mint) +
        text(496, 41, "待执行的参数", blue) +
        items(3, (i) => {
          const y = 91 + i * 61,
            a = i === 1 ? c : mint;
          return (
            rect(38, y - 21, 212, 42, mint) +
            rect(390, y - 21, 212, 42, i === 1 ? c : blue) +
            text(144, y + 6, ["订单 O-17", "退款 48 元", "原支付渠道"][i]) +
            text(
              496,
              y + 6,
              ["订单 O-17", "退款 " + v + " 元", "原支付渠道"][i],
            ) +
            flow(251, 303, y, t * 0.55 + i * 0.22, a) +
            flow(389, 337, y, t * 0.55 + i * 0.22, a) +
            text(320, y + 8, i === 1 && !match ? "≠" : "=", a, 24)
          );
        }) +
        text(320, 293, match ? "参数核对通过" : "暂停执行，重新审批", c, 22),
    ];
  },
};
const retry = {
  title: "超时与退避重试",
  summary: "一次查询没响应，下一次应该什么时候发出？",
  concept:
    "单次超时约束一次请求，总时限约束整个任务。可重试的失败要留出等待时间，并限制重试次数。",
  experiment:
    "每次只读查询都超时，最多尝试四次，总时限 10 秒。把单次超时从 1 秒改为 2 秒，观察第 4 次能否完整放下。",
  question: "单次超时 2 秒，前三次都超时。第 4 次最早何时开始？",
  answer:
    "三次调用用去 6 秒，三次间隔共 3.5 秒。最早在 9.5 秒开始，剩余 0.5 秒不够一次完整尝试，按本例规则不再发出。",
  control: ["单次超时", 0.5, 3, 0.25, 1, " 秒"],
  draw(v, t) {
    let cursor = 0,
      n = 0,
      chart = "";
    const X = (s) => 54 + 53 * s;
    for (let i = 0; i < 4; i++) {
      const delay = i ? 0.5 * 2 ** (i - 1) : 0;
      if (cursor + delay + v > 10) break;
      if (delay)
        chart +=
          rect(X(cursor), 141, 53 * delay, 44, orange) +
          text(X(cursor + delay / 2), 215, delay + "s", orange, 16);
      cursor += delay;
      chart +=
        rect(X(cursor), 141, 53 * v, 44, blue) +
        text(X(cursor + v / 2), 127, "#" + (i + 1), blue, 17);
      cursor += v;
      n++;
    }
    const tick = t % 10;
    return [
      n + " 次尝试 · 耗时 " + cursor + " 秒",
      text(176, 43, "蓝色 · 请求耗时", blue) +
        text(464, 43, "橙色 · 退避等待", orange) +
        chart +
        line(54, 247, 584, 247, muted) +
        items(6, (i) => label(X(i * 2), 272, i * 2 + "s")) +
        line(584, 86, 584, 246, orange, 2, "6 5") +
        label(527, 82, "总时限", orange) +
        line(X(tick), 138, X(tick), 190, white, 3) +
        dot(X(tick), 163, 5, white) +
        label(320, 317, "示例保留完整超时窗口，不加随机抖动"),
    ];
  },
};
const idempotency = {
  title: "幂等与结果对账",
  summary: "服务已记账但回执丢失，怎样避免重复执行？",
  concept:
    "同一业务意图用同一个幂等键。结果未知时先查询权威记录，再根据接口保证决定如何恢复。",
  experiment:
    "模拟 1 到 6 次相同提交，第一份回执丢失。比较每次都新增记录与同键复用结果两种策略，勿将此对比当成实际重试建议。",
  question: "对账暂时查不到记录，能否换一个新键立刻重试？",
  answer:
    "不能。记录可能仍在写入或同步。保留原键与未知状态，按服务约定继续查证，必要时交给人工。",
  control: ["相同提交", 1, 6, 1, 3, " 次"],
  draw(v, t) {
    const active = Math.floor(t * 1.4) % v;
    return [
      `模拟账本 ${48 * v} 元 / 48 元`,
      text(320, 39, "同一申请 R-17 · 每次 48 元", white, 20) +
        text(22, 105, "提交", muted, 17, "start") +
        text(22, 181, "逐次入账", orange, 17, "start") +
        text(22, 257, "同键去重", mint, 17, "start") +
        items(v, (i) => {
          const x = 159 + i * 81;
          return (
            rect(x - 34, 78, 68, 40, i === active ? white : blue) +
            text(x, 104, "#" + (i + 1), blue) +
            rect(x - 34, 154, 68, 40, orange) +
            text(x, 181, "+48", orange) +
            rect(x - 34, 230, 68, 40, mint) +
            text(x, 257, i ? "复用" : "+48", mint, 16) +
            (i === active ? dot(x, 66, 5 + 2 * Math.sin(t * 8), white) : "")
          );
        }) +
        label(320, 312, "两种假设策略的最终结果，白点依次标出各次请求"),
    ];
  },
};
const checkpoint = {
  title: "检查点与断线恢复",
  summary: "浏览器断线以后，怎样接上已经完成的工作？",
  concept:
    "检查点保存可恢复的任务状态。进度事件按序号补发，写入是否成功还要用外部记录核实。",
  experiment:
    "改变客户端最后收到的事件号，观察重连时需补发哪些事件。模拟服务端保留了全部六条事件，业务已经完成。",
  question:
    "客户端最后看到第 3 条，服务器已完成第 6 条。重连需要重新执行哪几步？",
  answer:
    "本例只补发第 4 到 6 条事件。服务端任务已经完成，客户端缺少的是显示进度所需的消息。",
  control: ["上次收到事件号", 0, 6, 1, 3, ""],
  draw(v, t) {
    const need = 6 - v,
      step = (t * 0.9) % (need + 1),
      done = Math.floor(step);
    return [
      "需补发 " + need + " 条 · 重新执行 0 步",
      text(320, 39, "任务 O-17 · 服务端已完成", white, 20) +
        text(27, 99, "事件日志", blue, 17, "start") +
        text(27, 243, "客户端", mint, 17, "start") +
        items(6, (i) => {
          const x = 158 + i * 83,
            old = i < v,
            arrived = i < v + done;
          return (
            rect(x - 28, 73, 56, 40, blue) +
            text(x, 99, i + 1, blue) +
            line(x, 119, x, 212, old ? muted : orange, 1.5, "4 5") +
            (i === v + done ? dot(x, 119 + 93 * (step - done), 7) : "") +
            rect(x - 28, 217, 56, 40, old ? mint : arrived ? orange : muted) +
            text(
              x,
              243,
              arrived ? i + 1 : "–",
              old ? mint : arrived ? orange : muted,
            )
          );
        }) +
        label(180, 310, "绿色 · 断线前已收到", mint) +
        label(466, 310, "橙色 · 重连后补发", orange),
    ];
  },
};
export default {
  permissions,
  untrusted,
  approval,
  retry,
  idempotency,
  checkpoint,
};
