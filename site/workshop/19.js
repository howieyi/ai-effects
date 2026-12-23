// 目标：把工具循环和政策检索装进同一条退货流程，观察程序在哪一步决定停下。
// 读懂：函数名后的括号接收顾客的话。点号读取结果中的字段，return 把结果交给调用者，同时结束当前函数。
// 动手：把试运行里的 O-17 改成 O-99。查不到订单时，政策也会变成 null，因为程序跳过了后续检索。
// 排错：若提示 runLoop 或 findPolicy 未定义，请带上第 12 和 18 节及其前置代码。
function gatherReturn(message, user = "u1") {
  // 工具循环在内部决定要不要查订单，外层只关心最终拿到了什么。
  const order = runLoop(message, 3, user).order;

  // ! 表示“没有”。没拿到订单就提前退出，不让流程带病往下走。
  if (!order) return { order: null, policy: null };

  // 外层流程预先规定了下一步，直接调用上一章的检索函数。
  const policy = findPolicy(message);
  // 变量和字段同名时，{ order } 是 { order: order } 的简写。
  return { order, policy };
}

// 试运行
console.log(JSON.stringify(gatherReturn("请帮我退货，订单 O-17")));
