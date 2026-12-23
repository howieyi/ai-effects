// 目标：把上一节收集的资料交给售后专员，让接待助手决定只请专员帮忙，还是把后续对话也交给专员。
// 读懂：这里用两个函数模拟两个角色。专员只收到签收天数和期限。返回的 active 记录下一条消息由谁处理，冒号前后的两个值分别对应条件成立和不成立。
// 动手：把最后一行的 true 改成 false。专员给出的 advice 不变，但 active 会变回“接待助手”。
// 排错：如果始终显示“人工客服”，先看第 22 节的 order 和 policy 是否都有值。只有资料齐全才会调用专员。
function afterSalesAdvice(days, limit) {
  // 模拟窄职责的专员，只比较两项数值，不接触整份订单。
  return days <= limit ? "期限内，等待本人确认" : "超过期限，转人工";
}

async function routeReturn(message, transfer) {
  const { order, policy } = await compareQueries(message, true);
  if (!order || !policy || order.status !== "已签收") {
    return { active: "人工客服", advice: "需补充证据" };
  }
  // 委托时只取回意见，交接时还要切换负责下一轮对话的角色。
  const advice = afterSalesAdvice(order.days, policy.days);
  const active = transfer ? "售后专员" : "接待助手";
  return { active, advice };
}

// 试运行
console.log(JSON.stringify(await routeReturn("请帮我退货，订单 O-17", true)));
