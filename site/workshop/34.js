// 目标：通过正确性检查后，再看慢请求拖了多久，每完成一次申请要花多少点。
// 读懂：先把秒数按数字从小到大排序。ceil 向上取整得到名次，数组从第 0 格开始，取值时减 1。失败也耗费资源。
// 动手：把最后的 5, 5 改成 1, 5。P95 从 5 秒变成 1 秒，最慢的一次仍花 5 秒。
// 排错：当成功数为 0 时，每次成功的成本没有定义，用 null 表示。示例按每秒 1 点计算。
function serviceStats(seconds, successes) {
  if (!seconds.length) return null;
  const sorted = [...seconds].sort((a, b) => a - b);
  const rank = Math.ceil(0.95 * sorted.length);
  let total = 0;
  for (const duration of seconds) total += duration;
  return { p95: sorted[rank - 1], cost: successes ? total / successes : null };
}

// 试运行
console.log(JSON.stringify(serviceStats([...Array(18).fill(1), 5, 5], 19)))
