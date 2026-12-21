// Node.js 20+，保存为 support-agent.mjs。默认完全离线。
// node support-agent.mjs                    运行本地流程
// node support-agent.mjs --test             检查正常、拒绝、断线等路径
// node support-agent.mjs --live             只读模型调用，需要环境变量 OPENAI_API_KEY、OPENAI_MODEL
// 教学用虚构订单。真实系统须用服务端身份、持久事务与审计记录。
const order = { id: "O-17", owner: "user-1", status: "已签收", days: 3 };
const policy = {
  id: "P-7",
  days: 7,
  text: "签收后 7 天内可提交退货申请，需本人确认。",
};

export const scenarios = {
  normal: "正常申请",
  missing: "缺少政策依据",
  denied: "不是本人订单",
  timeout: "提交后响应丢失",
  changed: "确认后参数变化",
};
export function createRun(mode = "normal") {
  if (!Object.hasOwn(scenarios, mode)) throw Error("未知场景");
  // 服务端可信身份与模型提议的参数分开。这里只模拟一次新的业务申请。
  const user = mode === "denied" ? "user-2" : "user-1";
  const tickets = new Map();
  const trace = [];
  const key = "request-01";
  let state = "request",
    approval,
    proposal,
    result;
  const event = (title, detail, data, next) => {
    trace.push({ step: state, title, detail, data });
    state = next;
  };
  const stop = (title, detail, data = {}) => event(title, detail, data, "end");
  function next(choice) {
    if (state === "end") return;
    if (trace.length >= 10) return stop("达到步数上限", "不再发起新操作。");
    switch (state) {
      case "request":
        return event(
          "收到用户请求",
          "服务端生成任务编号，把会话绑定到已登录的用户。",
          { user, key, message: "请帮我申请退回订单 O-17。" },
          "model",
        );
      case "model":
        return event(
          "模型提出工具调用",
          "本地规则模拟模型输出。此时程序还没有读取订单。",
          {
            type: "function_call",
            call_id: "c1",
            name: "lookup",
            arguments: { id: "O-17" },
          },
          "lookup",
        );
      case "lookup":
        if (user !== order.owner)
          return stop(
            "拒绝读取",
            "登录用户与订单归属不符，不能把订单详情交给模型。",
            { error: "forbidden" },
          );
        result = { id: order.id, status: order.status, days: order.days };
        return event(
          "校验身份并查询",
          "只返回当前任务需要的字段。用 c1 将结果与上一步配对。",
          { type: "function_call_output", call_id: "c1", output: result },
          "evidence",
        );
      case "evidence": {
        const rule = mode === "missing" ? null : policy;
        if (!rule)
          return stop(
            "转交人工核对",
            "找不到有效政策。订单已签收并不能单独证明可以申请。",
            { evidence: [] },
          );
        if (result.days > rule.days)
          return stop("不符合政策", "已超过申请期限。");
        proposal = {
          user,
          action: "创建退货工单",
          orderId: result.id,
          quantity: 1,
          policy: rule.id,
          key,
        };
        return event(
          "核对政策",
          "订单签收 3 天，在示例政策的 7 天内。接下来需要本人确认。",
          { evidence: rule, proposal },
          "approval",
        );
      }
      case "approval":
        if (choice === "reject")
          return stop("用户拒绝", "流程已终止，没有创建工单。");
        if (choice !== "confirm") return;
        approval = JSON.stringify(proposal);
        return event(
          "确认本次申请",
          "确认记录绑定申请人、操作、订单号、数量、政策版本和业务编号。",
          { ...proposal },
          "write",
        );
      case "write": {
        const command =
          mode === "changed" ? { ...proposal, quantity: 2 } : proposal;
        if (user !== order.owner || JSON.stringify(command) !== approval)
          return stop(
            "阻止参数变化",
            "数量从 1 件变为 2 件，旧确认失效。应展示新参数并重新确认。",
            { command },
          );
        // 此处模拟业务端唯一键。实际应由数据库唯一约束或服务端幂等协议保证。
        if (!tickets.has(key))
          tickets.set(key, { ticket: "T-001", ...command });
        if (mode === "timeout")
          return event(
            "没有收到回执",
            "业务端已写入，但调用方只看到超时。先核对原业务编号，不能直接换编号重试。",
            { key, status: "unknown" },
            "reconcile",
          );
        return event(
          "创建工单",
          "业务端按业务编号保存结果并返回工单号。",
          tickets.get(key),
          "answer",
        );
      }
      case "reconcile": {
        const found = tickets.get(key);
        if (!found) return stop("等待核实", "仍未获得确切结果，转人工核实。");
        return event(
          "找回已有工单",
          "用原业务编号查到已提交的工单，跳过第二次写入。",
          found,
          "answer",
        );
      }
      case "answer":
        return stop(
          "根据回执答复",
          "退货申请已提交，工单号 T-001。是否通过还要等待审核。",
          { ticket: tickets.get(key).ticket, count: tickets.size },
        );
    }
  }
  return {
    next,
    trace,
    get state() {
      return state;
    },
    get count() {
      return tickets.size;
    },
  };
}

function simulate(mode, choice = "confirm") {
  const run = createRun(mode);
  for (let i = 0; i < 12 && run.state !== "end"; i++) run.next(choice);
  return run;
}

// 可选的真实模型示例只开放订单查询。不会写入订单，也不向模型传递密钥。
export async function lookupWithModel({
  apiKey,
  model,
  request = fetch,
  lookup = (id) => (id === order.id && order.owner === "user-1" ? order : null),
}) {
  if (!apiKey || !model)
    throw Error("请先在本机设置 OPENAI_API_KEY 与 OPENAI_MODEL。");
  const tools = [
    {
      type: "function",
      name: "lookup",
      description: "查询本次会话的示例订单",
      strict: true,
      parameters: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
        additionalProperties: false,
      },
    },
  ];
  const input = [
    { role: "user", content: "订单 O-17 是什么状态？请查订单后只回答状态。" },
  ];
  const deadline = AbortSignal.timeout(30000);
  const calls = new Set();
  let verifiedStatus;
  for (let round = 0; round < 3; round++) {
    const response = await request("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: deadline,
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        tools,
        input,
        parallel_tool_calls: false,
        tool_choice: round === 0 ? "required" : "auto",
        max_output_tokens: 1200,
        store: false,
        include: ["reasoning.encrypted_content"],
      }),
    });
    if (!response.ok) throw Error("模型请求失败 HTTP " + response.status);
    const data = await response.json();
    if (data.status !== "completed") throw Error("未得到完整响应，停止。");
    const actions = data.output.filter((item) => item.type === "function_call");
    if (!actions.length) {
      const answer = data.output
        .filter((item) => item.type === "message")
        .flatMap((item) => item.content)
        .filter((item) => item.type === "output_text")
        .map((item) => item.text)
        .join("");
      if (!calls.size || !answer) throw Error("没有拿到有工具结果的回答。");
      return { answer, verifiedStatus };
    }
    if (actions.length !== 1) throw Error("本例每轮只接收一次调用。");
    const call = actions[0],
      args = JSON.parse(call.arguments);
    if (
      !call.call_id ||
      calls.has(call.call_id) ||
      call.name !== "lookup" ||
      !args ||
      Object.keys(args).length !== 1 ||
      args.id !== order.id
    )
      throw Error("工具、调用编号或订单校验失败。");
    const result = lookup(args.id);
    if (result?.id !== args.id || typeof result.status !== "string")
      throw Error("订单不可读取。");
    verifiedStatus = result.status;
    calls.add(call.call_id);
    input.push(...data.output, {
      type: "function_call_output",
      call_id: call.call_id,
      output: JSON.stringify({ id: args.id, status: verifiedStatus }),
    });
  }
  throw Error("已达到三轮调用上限。");
}

if (typeof process !== "undefined" && process.versions?.node) {
  const { pathToFileURL } = await import("node:url");
  if (
    process.argv[1] &&
    import.meta.url === pathToFileURL(process.argv[1]).href
  ) {
    if (process.argv.includes("--live")) {
      console.log(
        await lookupWithModel({
          apiKey: process.env.OPENAI_API_KEY,
          model: process.env.OPENAI_MODEL,
        }),
      );
    } else if (process.argv.includes("--test")) {
      const { default: assert } = await import("node:assert/strict");
      for (const mode of Object.keys(scenarios)) {
        const run = simulate(mode);
        assert.equal(run.state, "end");
        assert.equal(run.count, ["normal", "timeout"].includes(mode) ? 1 : 0);
        console.log("通过", scenarios[mode], run.trace.at(-1).title);
      }
      assert.equal(simulate("normal", "reject").count, 0);
      console.log("通过 用户拒绝");
    } else {
      console.log("本地模拟，使用预设确认。");
      console.dir(simulate("timeout").trace, { depth: null });
    }
  }
}
