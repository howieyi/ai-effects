// 在练习文件旁边运行 node start.mjs，使用你写的函数接待一位顾客。
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { assemble } from "./practice.mjs";
const source =
  assemble(36) +
  "\nexport {planReturn,returnDraft,submitReturn,executeLookup,evaluateReturns};";
const {
  planReturn,
  returnDraft,
  submitReturn,
  executeLookup,
  evaluateReturns,
} = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);
const chat = createInterface({ input: stdin, output: stdout });
// 一次读取一行，既可手动输入，也能用预设输入做测试。
const lines = chat[Symbol.asyncIterator]();
async function ask(question) {
  stdout.write(question);
  const { value, done } = await lines.next();
  if (done) throw Error("没有收到输入，已停止。");
  return value;
}
try {
  console.log("本地客服 · 虚构订单 O-17 · 登录用户 u1");
  const message =
    (await ask("请输入请求（回车试用“帮我退货 O-17”） ")).trim() ||
    "帮我退货 O-17";
  const user = "u1",
    ledger = new Map();
  const plan = planReturn(message, user);
  const draft = returnDraft(plan, user);
  if (!draft) {
    console.log("资料不足，转人工核对。未创建工单。");
  } else {
    if (process.argv.includes("--live")) {
      // 只把固定的虚构问题发给模型。使用第 9 步的查询函数，模型没有写权限。
      const { lookupWithModel } = await import("./support-agent.mjs");
      const response = await lookupWithModel({
        apiKey: process.env.OPENAI_API_KEY,
        model: process.env.OPENAI_MODEL,
        lookup: (id) => executeLookup("get_order", { id }, user),
      });
      console.log(
        "模型回答",
        response.answer,
        "工具回执",
        response.verifiedStatus,
      );
      if (response.verifiedStatus !== plan.order.status)
        throw Error("状态发生变化，请重新核对。");
    }
    console.log(plan.policy.text);
    console.log(
      "订单",
      draft.orderId,
      "签收",
      plan.order.days,
      "天，申请退货",
      draft.quantity,
      "件。",
    );
    const yes = await ask("输入 确认 才会创建模拟工单，其他输入取消 ");
    const result = submitReturn(plan, user, yes.trim() === "确认", ledger);
    console.log(
      result.ticket ? "已提交，等待审核 " + result.ticket : "已取消。",
      "工单数",
      ledger.size,
    );
  }
  console.log(
    "独立测试（使用新的模拟数据）",
    evaluateReturns("留出").every((x) => x.pass)
      ? "通过"
      : "有失败，请检查第 32 步",
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  chat.close();
}
