// 目标：上节知道了怎样发现工具，这一节给工具加门禁，让客服只能替本人查询和申请退货。
// 读懂：! 表示“没有”或“条件不成立”，!== 表示“不完全相等”。return 会立即结束函数，所以第一道检查失败后不会执行后面的语句。
// 动手：把试运行末尾的 "u1" 改成 "u2"，即使订单号没变，输出也会从 true 变成 false。
// 排错：用户编号是字符串，别漏掉引号。这里用固定值模拟登录，实际身份要从服务端已验证的会话中读取。
function mayUseOrder(order, user, action) {
  // 查不到订单或用户未登录时，不能继续读取订单字段。
  if (!order || !user) return false;

  // 订单归属来自可信的业务记录。拿到订单号不代表有权操作。
  if (order.owner !== user) return false;

  // 只列出本节允许的两种动作。列表外的操作一概拒绝。
  const allowed = ["read", "apply"];
  return allowed.includes(action);
}

// 试运行
console.log(JSON.stringify(mayUseOrder(planReturn("请帮我退货，订单 O-17").order, "u1", "apply")));
