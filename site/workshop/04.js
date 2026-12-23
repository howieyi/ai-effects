// 目标：复用上一节的 softmax，模拟客服生成下一段文字。让同一张抽签票在不同温度下选出不同词元。
// 读懂：把候选词的概率首尾相接。let 允许我们反复更新区间右端点。for 循环从位置 0 开始，每轮把 i 加一，直到抽中或走完列表。
// 动手：把末行第一个数字 1 改成 0.5，保留抽签值 0.86。第一段概率从约 0.665 增至 0.867，选中的词从“请”变成“查询”。
// 排错：温度必须大于 0，票号要在 0 到 1 之间且不能等于 1。先保持票号不变，才能单独比较温度造成的差别。
function sampleOrderWord(temperature, ticket) {
  // || 表示任一条件成立就进入分支。
  if (temperature <= 0 || ticket < 0 || ticket >= 1) {
    return { error: "检查温度和抽签值" };
  }
  const words = ["查询", "请", "我"];
  const scores = [2, 1, 0];
  const adjusted = scores.map(score => score / temperature);
  const chances = lessonSoftmax(adjusted);
  let edge = 0;
  for (let i = 0; i < words.length; i++) {
    edge = edge + chances[i];
    // 最后一段收下余下的票，避免小数累加误差留下空隙。
    if (ticket < edge || i === words.length - 1) {
      return { word: words[i], firstChance: Number(chances[0].toFixed(3)) };
    }
  }
}
// 试运行
console.log(JSON.stringify(sampleOrderWord(1, 0.86)));
