import { createRun, scenarios } from "./support-agent.mjs";
const $ = (id) => document.getElementById(id);
const topics = {
  request: "api-call",
  model: "tools",
  lookup: "permissions",
  evidence: "grounding",
  approval: "approval",
  write: "idempotency",
  reconcile: "retry",
  answer: "agent-loop",
};
const goals = {
  normal: "先观察模型如何提议查询，再检查程序何时真正写入。",
  missing: "订单状态已知，缺少政策时还能答应退货吗？",
  denied: "订单号正确，登录用户却不是订单本人。在哪一步应该停止？",
  timeout: "写入后网络断开。留意业务端和调用方各自看到了什么。",
  changed: "确认之后数量发生变化，旧的授权还有效吗？",
};
for (const [value, text] of Object.entries(scenarios))
  $("mode").add(new Option(text, value));
let run, timer;
function inspect(index) {
  const item = run.trace[index];
  const replay = index < run.trace.length - 1;
  $("latest").hidden = !replay;
  $("payload").scrollTop = 0;
  $("step").textContent = item
    ? (replay ? "回看 " : "步骤 ") +
      String(index + 1).padStart(2, "0") +
      " · " +
      item.step
    : "本地模拟";
  $("title").textContent = item?.title || scenarios[$("mode").value];
  $("detail").textContent = item?.detail || goals[$("mode").value];
  $("payload").textContent = JSON.stringify(
    item?.data || { message: "请帮我申请退回订单 O-17。" },
    null,
    2,
  );
  $("related").href = "learn/" + (topics[item?.step] || "agent-loop") + "/";
  $("related").textContent =
    "学习" +
    ({
      request: "模型调用",
      model: "工具声明",
      lookup: "权限校验",
      evidence: "证据核对",
      approval: "人工确认",
      write: "幂等与对账",
      reconcile: "重试策略",
      answer: "控制循环",
    }[item?.step] || "控制循环") +
    " →";
  [...$("history").children].forEach((el, i) =>
    el.setAttribute("aria-pressed", i === index),
  );
}
function pause() {
  clearInterval(timer);
  timer = null;
  $("auto").textContent = "自动演示";
  $("auto").setAttribute("aria-pressed", "false");
}
function render() {
  const waiting = run.state === "approval",
    ended = run.state === "end";
  if (waiting || ended) pause();
  const focusedControls =
    $("actions").contains(document.activeElement) ||
    $("decision").contains(document.activeElement);
  $("actions").hidden = waiting || ended;
  $("again").hidden = !ended;
  $("status").dataset.state = run.state;
  $("decision").hidden = !waiting;
  $("count").textContent = run.count;
  $("status").textContent = waiting
    ? "本人确认 · O-17 退货 1 件，创建申请工单？"
    : ended
      ? "已结束 · " + run.trace.at(-1).title
      : "待执行 · " +
        {
          request: "接收请求",
          model: "调用模型",
          lookup: "查询订单",
          evidence: "核对政策",
          write: "提交申请",
          reconcile: "核对结果",
          answer: "答复顾客",
        }[run.state];
  $("history").replaceChildren(
    ...run.trace.map((record, index) => {
      const btn = document.createElement("button");
      btn.textContent =
        String(index + 1).padStart(2, "0") + "　" + record.title;
      btn.onclick = () => {
        pause();
        inspect(index);
      };
      return btn;
    }),
  );
  inspect(run.trace.length - 1);
  const list = $("history");
  list.scrollLeft = list.scrollWidth;
  list.scrollTop = list.scrollHeight;
  if (focusedControls && document.activeElement.getClientRects().length === 0) {
    $(ended ? "again" : waiting ? "reject" : "next").focus({
      preventScroll: true,
    });
  }
}
function advance(choice) {
  run.next(choice);
  render();
}
function reset() {
  pause();
  run = createRun($("mode").value);
  render();
}
$("mode").onchange = $("reset").onclick = reset;
$("again").onclick = () => {
  reset();
  $("next").focus({ preventScroll: true });
};
$("latest").onclick = () => {
  inspect(run.trace.length - 1);
  $("history").lastElementChild.focus();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
$("next").onclick = () => {
  pause();
  advance();
};
$("confirm").onclick = () => advance("confirm");
$("reject").onclick = () => advance("reject");
$("auto").onclick = () => {
  if (timer) return pause();
  $("auto").textContent = "暂停";
  $("auto").setAttribute("aria-pressed", "true");
  timer = setInterval(() => advance(), 1800);
  advance();
};
reset();
