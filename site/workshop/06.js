// 目标：为客服问答加上发送前的容量检查，再根据完成后的用量计算示例点数。两次计算在这里合并演示。
// 读懂：第一个参数代表历史词元数，第二个参数代表实际生成量。先按最坏情况预留空间。遇到 return 就结束函数，因此被拦截的请求不会走到账单计算。
// 动手：把末行的 2000 改成 2500。原先剩余 400 个位置、花费 3.4 点，现在超出 100 个位置，请求被拦截。恢复后把 200 改成 100，花费降为 3.1 点。
// 排错：传入词元数量，不要输入带逗号的千分位数字。输出不能超过示例预留量。真实结算要读取服务返回的用量，不能照搬这里的虚构单价。
function orderBudget(historyTokens, actualOutput) {
  const capacity = 4000;
  const fixedInput = 800;
  const reserve = 800;
  if (historyTokens < 0 || actualOutput < 0 || actualOutput > reserve) {
    return { error: "请检查历史和输出数量" };
  }
  const input = fixedInput + historyTokens;
  const space = capacity - input - reserve;
  if (space < 0) return { status: "拦截", excess: -space };

  // 每千输入词元 1 点，每千输出词元 3 点。
  const points = (input + actualOutput * 3) / 1000;
  return { status: "可发送", space, points };
}
// 试运行
console.log(JSON.stringify(orderBudget(2000, 200)));
