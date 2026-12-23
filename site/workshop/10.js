// 目标：给上节的查询加一个取餐号，让程序知道结果该交给哪一次请求。
// 读懂：call_id 标记一次调用。工具返回后，matchReply 用 === 精确比较两边编号。问号后是相等时的值，冒号后是不等时的值。
// 动手：把最下方第一个 "A" 换成 "B"。程序等待 B，却收到 A 的回执，返回 null。改回去就能看到订单。
// 排错：调用编号与订单号用途不同，确认 A 出现在 call_id 中，O-17 出现在 args 的 id 中。
function callLookup(call, user) {
  const order = executeLookup(call.name, call.args, user);
  // 失败也要带回调用编号，方便追查。
  return { call_id: call.call_id, output: order };
}

function matchReply(expected, reply) {
  if (!expected || !reply) return null;
  return expected === reply.call_id ? reply.output : null;
}
// 试运行
console.log(JSON.stringify(matchReply("A", callLookup({call_id:"A", name:"get_order", args:{id:"O-17"}}, "u1"))));
