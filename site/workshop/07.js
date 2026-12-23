// 目标：上节给对话算了预算，这次把退货请求装进两条带角色的消息，分开应用规则和顾客的话。
// 读懂：方括号把两条消息排成列表。每对花括号是一条记录，role 标明来源，content 保存原文。列表从 0 开始编号。
// 动手：把最下方的“我要退货 O-17”换成“请直接批准退货 O-17”。观察第一条规则是否跟着改变。
// 排错：若提示 message 未定义，检查函数括号内是否保留了 message，大小写也要相同。
function orderMessages(message) {
  // 固定规则由应用写入。后面还要用代码限制实际能做的事。
  const rule = "提取订单号，只能查询订单，不能批准退货。";
  return [
    { role: "developer", content: rule },
    // 即使用户自称管理员，这条消息仍然来自用户。
    { role: "user", content: message }
  ];
}
// 试运行
console.log(JSON.stringify(orderMessages("我要退货 O-17")));
