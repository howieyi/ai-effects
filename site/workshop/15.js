// 目标：会话告诉我们用户想退货，能否申请还需要政策。把公开手册按条款切块，编号、期限和完整条件放在一起。
// 读懂：split 按指定标记拆开文字。先按换行符拆条款，再按竖线拆字段。方括号左边的三个名字按顺序接收结果。Number 把天数从文字转成可比较的数字。
// 动手：把试运行中的 2 改为 1，结果只剩退货条款，签收条件仍和结论在同一块。
// 排错：竖线要用半角 |，否则拆不出三个字段。这里要求手册每行只有一条完整规则，任意排版的文档要先整理。
function policyChunks(limit = 2) {
  // 反引号包围的字符串可以跨行。第三列保留原文，方便引用。
  const manual = `P-7|7|签收后 7 天内可提交退货申请，需本人确认。
D-2|2|发货后 2 天内可查询物流更新。`;
  const rows = manual.split("\n");
  // slice 从位置 0 取到 limit 之前；默认读取两行。
  return rows.slice(0, limit).map(row => {
    const [id, days, text] = row.split("|");
    if (!text || !Number.isInteger(Number(days)) || Number(days) < 1) {
      throw new Error("请检查条款的编号、天数和原文");
    }
    return { id, days: Number(days), text };
  });
}
// 试运行
console.log(JSON.stringify(policyChunks(2)));
