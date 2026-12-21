// 目标：用上节的记录做一套自动检查。开发时调试常见情况，最后再跑保留的陌生情况。
// 读懂：每行依次放问题、身份、确认、预期状态和工单数。map 对每行运行一次函数，返回一份新的结果列表。这里样本很少，只演示分组。
// 动手：把最后一行的 "练习" 改成 "留出"。检查没有订单号时是否转人工、工单是否为 0。
// 排错：两组题要用独立的空表。若已经用留出结果修改了程序，下次正式验收要准备新题。
function evaluateReturns(group) {
  const practice = [
    ["帮我退货 O-17", "u1", true, "done", 1],
    ["请帮我退货 O-17", "u1", false, "cancelled", 0],
  ];
  const unseen = [
    ["请帮我退货", "u1", true, "manual", 0],
    ["订单 O-17 申请退货", "u2", true, "denied", 0],
  ];
  const cases = group === "练习" ? practice : unseen;
  return cases.map(([message, user, yes, expected, size]) => {
    const run = traceReturn(message, user, yes, new Map());
    const pass = run.result.state === expected && run.count === size;
    return { expected, actual: run.result.state, count: run.count, pass };
  });
}

// 试运行
console.log(JSON.stringify(evaluateReturns("练习")))
