// 目标：把检索结果接回订单查询。只在退货证据唯一、编号和原文相符时引用，申请资格与实际提交分开。
// 读懂：null 表示没有足够依据。只有一条匹配结果也要检查业务类型、适用期限和订单状态。这里仅支持固定格式的示例政策，真实条款还需核验版本和适用范围。
// 动手：把试运行里的“退货”改成“退货和物流”。两条资料都被找出，程序会请用户澄清，避免从第一名直接推断。
// 排错：订单号和政策编号用途不同。若提示缺少订单，先查 O-17 是否拼对。若提示核对政策，回到上节打印候选列表。
function findPolicy(question, chunks = policyChunks()) {
  const matches = rankPolicies(question, chunks);
  // 多个候选可能相互冲突。教学版宁可追问，也不随意挑一条。
  if (matches.length !== 1) return null;
  const rule = matches[0].rule;
  if (rule.id !== "P-7" || rule.days !== 7) return null;
  if (rule.text !== "签收后 7 天内可提交退货申请，需本人确认。") return null;
  return rule;
}

function explainReturn(question) {
  const order = packContext(question, [], 0).order;
  if (!order) return "缺少订单，请补充订单号。";
  const rule = findPolicy(question);
  if (!rule) return "请澄清问题或转人工核对政策。";
  if (order.status !== "已签收" || order.days > rule.days) return "请人工核实申请条件。";
  // 模板拼出有出处的答复，此处没有创建工单。
  return order.id + " 可申请，尚未提交。依据 " + rule.id + "：" + rule.text;
}
// 试运行
console.log(JSON.stringify(explainReturn("请帮我退货，订单 O-17")));
