// 目标：让评分器看工单证据，再用人工标注数出误放和漏放。
// 读懂：每个样本有自动得分和人工判定。>= 表示达到门槛。两个条件同时为真用 && 表示。错误放行与错拦合格答案需要分别计数。
// 动手：把最后一行的 70 改到 90。误放从 1 降到 0，漏放从 1 增到 2，门槛越高未必越好。
// 排错：先确认上节的业务检查全部通过。这里的分数和人工标签是教学数据，不能代替真实人工复核。
function auditGrades(threshold) {
  const checks = evaluateReturns("留出");
  if (checks.some(row => !row.pass)) return { blocked: true };
  const labels = [[95,true], [78,true], [62,true], [80,false], [44,false]];
  let falsePass = 0;
  let falseReject = 0;
  for (const [score, accepted] of labels) {
    if (score >= threshold && !accepted) falsePass++;
    if (score < threshold && accepted) falseReject++;
  }
  return { falsePass, falseReject };
}

// 试运行
console.log(JSON.stringify(auditGrades(70)))
