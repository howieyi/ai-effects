// 目标：顾客说“退回”，手册写“退货”。为两种说法指定同一方向，找出上一节里相关的条款。
// 读懂：手写词表模拟嵌入，真实嵌入模型会从数据学习。向量的两个位置分别代表退货和物流。Math.hypot 计算向量长度，点积除以两条长度的乘积得到余弦相似度。
// 动手：把试运行里的“退回”改成“退回和物流”，两个方向都有信号，与纯退货条款的相似度从 1 降到约 0.707。
// 排错：输入“换颜色”会得到 0。词表没覆盖它，向量长度为零，程序约定不给匹配分，以免除以零。
function policyVector(text) {
  // includes 检查文字里有没有这个词，|| 表示两种说法任意一种都行。
  const returns = text.includes("退货") || text.includes("退回");
  const delivery = text.includes("物流") || text.includes("快递");
  return [Number(returns), Number(delivery)];
}

function policySimilarity(question, passage) {
  const [a, b] = policyVector(question);
  const [x, y] = policyVector(passage);
  const lengths = Math.hypot(a, b) * Math.hypot(x, y);
  if (lengths === 0) return 0;
  return (a * x + b * y) / lengths;
}
// 试运行
console.log(JSON.stringify(policySimilarity("退回", policyChunks()[0].text)));
