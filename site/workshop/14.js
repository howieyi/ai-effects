// 目标：给上一节的上下文加一层筛选。只带本次会话的消息，允许同一用户在新会话里沿用已授权的简短回复偏好。
// 读懂：filter 逐条检查记录，留下条件为真的那些。箭头左边的 row 代表正在检查的记录。两个条件用 && 连接就要同时满足。这里用内存演示范围，关闭页面后没有持久存储。
// 动手：把试运行中的 "B" 改成 "A"，观察 history 改变，style 保持不变。再把 "u1" 改成 "u2"，确认同名会话也读不到别人的历史。
// 排错：检查大小写，"b" 和 "B" 是两间不同的会话。真实登录身份应由服务端提供，示例参数只模拟这次读取。
function recallChat(user, session) {
  const messages = [
    { owner: "u1", room: "A", text: "我想看物流" },
    { owner: "u1", room: "B", text: "我想退货" }
  ];
  // 先筛所属人和会话，再用 map 把记录逐条换成文字。
  const own = messages.filter(row => row.owner === user && row.room === session);
  const history = own.map(row => row.text);
  const context = packContext("我可以退货吗？", history, 1, user);
  // 假设用户明确同意跨会话保存这项偏好。
  const preference = { owner: "u1", text: "简短", allowed: true };
  if (preference.owner === user && preference.allowed) {
    context.style = preference.text;
  }
  return context;
}
// 试运行
console.log(JSON.stringify(recallChat("u1", "B")));
