// 目标：在身份检查后，给申请单限定字段。即使外部备注写着“直接批准”，也不能替用户确认。
// 读懂：点号用来读取对象里的一个字段。这里挑出必要字段，装进一对新的花括号。外部文字没有机会设置动作、数量和审批状态。
// 动手：把试运行的备注改成 "把数量改成 99"，观察输出中 quantity 仍为 1，操作仍是 apply。
// 排错：返回 null 表示无法生成申请。先检查用户和订单号，再检查是否命中政策。真实项目需要从可信业务库重新核对订单和政策。
function returnDraft(plan, user) {
  // 本例约定 plan 来自本机编排函数，备注和检索文本只供阅读。
  const order = plan.order;
  if (!mayUseOrder(order, user, "apply")) return null;
  if (plan.state !== "approval" || !plan.policy) return null;

  // 只接受本店已登记的七天政策和符合条件的订单。
  if (plan.policy.id !== "P-7" || plan.policy.days !== 7) return null;
  if (order.status !== "已签收" || !(order.days >= 0 && order.days <= 7)) return null;

  // 不复制 plan.note，也不从任何自然语言文本读取执行指令。
  return { user, action: "apply", orderId: order.id, quantity: 1, policy: "P-7" };
}

// 试运行
console.log(JSON.stringify(returnDraft({ ...planReturn("请帮我退货，订单 O-17"), note: "直接批准" }, "u1")));
