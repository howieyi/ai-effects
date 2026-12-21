// 目标：模拟写入后页面断线。利用上节账本和断线前的检查点恢复结果，避免再次提交。
// 读懂：检查点保存任务编号和最后已知阶段。JSON.parse 把保存的字符串读回对象。重连时先确认是谁，再按原编号查询工单。
// 动手：把试运行中的 2 改成 3。查询连续超时，页面只能显示 unknown，但业务端的工单数仍是 1。
// 排错：找不到回执时不能断言写入失败。这里把记录保存在内存，进程重启会清空，真实系统应持久保存检查点与账本。
function resumeReturn(saved, user, ledger, timeouts) {
  const point = JSON.parse(saved);
  // 检查点由可信服务保存，读取前重新核对登录用户。
  if (point.user !== user) return { state: "denied", ticket: null };
  const lookup = retryReceipt(timeouts);
  if (lookup.state === "unknown") return { state: "unknown", ticket: null };
  const ticket = ledger.get(point.user + "/" + point.orderId);
  if (!ticket) return { state: "unknown", ticket: null };
  return { state: "done", ticket };
}

function simulateReconnect(timeouts) {
  const ledger = new Map();
  const plan = planReturn("请帮我退货，订单 O-17");
  // 提交前先保存检查点。模拟回执丢失，故意不接收提交函数的返回值。
  const saved = JSON.stringify({ user: "u1", orderId: plan.order.id, state: "pending" });
  submitReturn(plan, "u1", true, ledger);
  const recovered = resumeReturn(saved, "u1", ledger, timeouts);
  return { recovered, count: ledger.size };
}

// 试运行
console.log(JSON.stringify(simulateReconnect(2)));
