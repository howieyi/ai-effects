// 目标：把条款编号精确匹配和上一节的向量匹配合起来，先保留任一路命中的条款，再按相关程度重排。
// 读懂：这里用教学权重演示融合，精确编号加 2 分，向量相似度最多 1 分。sort 比较两个候选，如果右边分高就排到前面。这种排法只决定阅读顺序，不能解决政策冲突。
// 动手：把示例里的 D-2 改为 P-7，观察返回条数由两条变为一条，并找到同时命中两种条件的 3 分候选。
// 排错：编号要完整，P-70 不能命中 P-7。match 提取形如字母、短横线、数字的完整片段，没有匹配时用空数组继续检索。
function rankPolicies(question, chunks = policyChunks()) {
  const ids = question.match(/[A-Z]-[0-9]+/g) || [];
  const candidates = [];
  // for...of 每次取一条公开政策。私有资料必须先做权限过滤。
  for (const rule of chunks) {
    const exact = ids.includes(rule.id);
    const similarity = policySimilarity(question, rule.text);
    if (exact || similarity > 0) {
      const score = (exact ? 2 : 0) + similarity;
      candidates.push({ rule, score });
    }
  }
  return candidates.sort((left, right) => right.score - left.score);
}
// 试运行
console.log(JSON.stringify(rankPolicies("D-2 可以退回吗？")));
