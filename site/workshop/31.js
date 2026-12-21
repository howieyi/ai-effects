// 目标：把查询、决策、写工单串成一条轨迹，定位同一请求在哪一步停止。
// 读懂：trace 是一份按顺序追加的记录。push 把新步骤放到末尾。把工单表作为参数传进来，就能检查重复请求是否让表变大。
// 动手：把最后一行的 true 改为 false，查看最后一个状态和表中工单数。用户取消后应有 0 份。
// 排错：new Map() 创建空表。若把它写在函数内部，每次调用都会丢掉前次写入的记录。
function traceReturn(message, user, confirmed, ledger) {
  // 日志只保留阶段和结果，不写入用户原话。
  const trace = ["收到申请"];
  const plan = planReturn(message, user);
  // 查询时就检查身份。外部使用统一提示，不向陌生人透露订单是否存在。
  if (!plan.order && user !== "u1") {
    return {trace: [...trace, "denied"], result: {state:"denied",ticket:null}, count: ledger.size};
  }
  trace.push(plan.state);
  const result = submitReturn(plan, user, confirmed, ledger);
  trace.push(result.state);
  return { trace, result, count: ledger.size };
}

// 试运行
console.log(JSON.stringify(traceReturn("请帮我退货，订单 O-17", "u1", true, new Map())))
