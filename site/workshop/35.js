// 目标：让程序根据评测、响应速度和新版错误率决定是否继续放量。
// 读懂：some 检查是否存在失败项。只要命中一条暂停条件，return 就提前给出原因。样本为 0 时先等待，不把未知当成功。
// 动手：将最后一行的 10 改为 5。新版错误率刚好 5%，这条规则允许继续观察，未自动全量发布。
// 排错：分母必须是使用新版的请求数。把旧版流量加进来会掩盖新版问题。阈值仅用于练习。
function releaseDecision(errors, requests, p95) {
  if (evaluateReturns("留出").some(row => !row.pass)) return "暂停，业务检查失败";
  if (requests <= 0) return "等待样本";
  if (errors / requests > 0.05) return "暂停，新版错误过多";
  if (p95 > 5) return "暂停，响应太慢";
  return "继续观察";
}

// 试运行
console.log(JSON.stringify(releaseDecision(10, 100, serviceStats([1, 2, 3], 3).p95)))
