// 目标：让本人确认刚刚展示的那份申请。执行之前，再对照一次即将提交的内容。
// 读懂：JSON.stringify 把当前对象写成字符串，像拍了张快照。=== 逐字比较两张快照。示例用 ... 复制原字段，再覆盖最后的 quantity 来模拟改动。
// 动手：把试运行中的数字 2 改成 1，执行数量就和确认时相同，输出从 false 变为 true。
// 排错：true 是布尔值，不能套引号。此处固定字段顺序，实际系统应由服务端保存限时、单次有效的确认记录。
function recordConsent(draft, confirmed) {
  // 只有看到明确同意才保存申请快照。
  if (!draft || confirmed !== true) return null;
  return JSON.stringify(draft);
}

function matchesConsent(snapshot, command) {
  // 空记录不能通行。数量、本人身份或订单号变化都会使旧确认失效。
  return snapshot !== null && snapshot === JSON.stringify(command);
}

function tryQuantity(quantity) {
  const draft = returnDraft(planReturn("请帮我退货，订单 O-17"), "u1");
  const snapshot = recordConsent(draft, true);
  return matchesConsent(snapshot, { ...draft, quantity });
}

// 试运行
console.log(JSON.stringify(tryQuantity(2)));
