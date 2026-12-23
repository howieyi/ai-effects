// 目标：把前面做的零件接起来。第一轮模型提出查询，程序执行后带着回执进入第二轮，决定是否已有答案。
// 读懂：for 让代码重复执行，step 从 1 开始，每轮加 1。第一轮 reply 是空值。第二轮已有回执，即使查不到也会结束。这里用本地规则模拟模型选动作。
// 动手：把最下方的 O-17 改为 O-99。模型仍能提取编号，两轮后 order 却是 null。再删掉编号，就会在第一轮结束。
// 排错：若始终只有一轮，请先回到第 8 课确认 readOrderId 能取出 O-17。这里只演示登录用户 u1 查询一笔订单。
function decideOrder(message, reply) {
  // 只查一笔订单，约定本次独立会话的调用编号为 A。
  if (reply) return { order: matchReply("A", reply) };
  const id = readOrderId(message);
  if (!id) return { order: null };
  return { call: { call_id: "A", name: orderTool().name, args: { id } } };
}

function orderCycle(message, limit, user) {
  let reply = null;
  for (let step = 1; step <= limit; step++) {
    const action = decideOrder(message, reply);
    if (!action.call) return { order: action.order, steps: step };
    // 只有宿主程序真正运行工具，并保留回执。
    reply = callLookup(action.call, user);
  }
  return { order: null, steps: limit };
}
// 试运行
console.log(JSON.stringify(orderCycle("我要退货 O-17", 2, "u1")));
