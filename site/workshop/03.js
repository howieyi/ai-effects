// 目标：上一节看了词元各自的信息。现在模拟客服读“订单 O-17 状态”时，怎样把三个位置的信息汇总成一个数字。
// 读懂：先写通用的 softmax 函数，再让注意力计算调用它。reduce 从末尾指定的初值 0 开始，把每项加进小计。用手工分数和单个数代表模型内部的打分和向量。
// 动手：把末行中间的 1 改为 0。订单号与“订单”的权重变得相同，“状态”占比提高，汇总值从 4.8 升至约 5.09。
// 排错：三个分数必须按“订单、O-17、状态”排列。看到小数最后一位有差别时，检查自己是否在加权之前就做了四舍五入。
function lessonSoftmax(scores) {
  // ... 把数组拆开交给最大值函数。先减去最大分数可避免指数过大，比例不变。
  const peak = Math.max(...scores);
  const weights = scores.map(score => Math.exp(score - peak));
  const total = weights.reduce((sum, value) => sum + value, 0);
  return weights.map(weight => weight / total);
}

function orderAttention(scores) {
  if (scores.length !== 3) return { error: "需要三个分数" };
  const values = [1, 4, 7];
  const weights = lessonSoftmax(scores);
  // i 是所在位置，把同一位置的值和权重相乘。
  const parts = values.map((value, i) => value * weights[i]);
  const mixed = parts.reduce((sum, part) => sum + part, 0);
  // 只在显示时保留有限位数。
  return { weights: weights.map(w => Number(w.toFixed(3))), mixed: Number(mixed.toFixed(2)) };
}
// 试运行
console.log(JSON.stringify(orderAttention([0, 1, 1])));
