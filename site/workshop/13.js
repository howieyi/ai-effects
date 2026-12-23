// 目标：上一节限制了查询次数。这次给模型整理材料，保住本轮订单证据，再决定带上多少旧消息。
// 读懂：用数组保存多条消息，末尾是最新一条。slice 从指定位置复制到末尾，负数表示从后往前数。这里用消息条数练习，接入模型时还要按词元预算裁剪。
// 动手：把示例末尾的 1 改成 2，观察 history 多出哪句话，再改成 0 验证订单仍然保留。
// 排错：如果把 0 传给 slice(-keep)，会得到全部历史，因为负零也表示位置 0。看函数中如何单独处理它。
function packContext(question, history, keep, user = "u1") {
  // 从第 12 节的查询结果里只取订单，不把执行日志也塞进上下文。
  const order = runLoop(question, 3, user).order;
  // 条件成立就取问号后面的值，否则取冒号后面的空数组。
  const recent = keep > 0 ? history.slice(-keep) : [];
  return {
    instruction: "依据订单和政策作答，缺资料就追问。",
    question: question,
    order: order,
    history: recent
  };
}
// 试运行
console.log(JSON.stringify(packContext("请帮我退货，订单 O-17", ["你好", "昨天收到包裹"], 1)));
