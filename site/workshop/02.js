// 目标：把上节提取出的订单号拼回一句短消息，在客服程序里增加一个教学分词器，查看模型输入会被拆成哪些小块。
// 读懂：方括号装一组值，map 逐项加工。箭头左边给当前项取名，右边写加工办法。下面先切分，再从小词表查编号，最后查向量。
// 动手：把末行的 "订单" 改成 "查"。整句仍分成四块，查看的编号从 8 变为 1，向量变为 [0.4,0.2,-0.6]。
// 排错：本例只收录图里的十个词元。改出词表外的内容会得到 null。编号从 1 开始，数组位置却从 0 开始，留意加一和减一。
function inspectTokens(message, focus) {
  const id = askModel(message).id;
  if (!id) return { error: "请提供订单号" };
  const text = "查订单" + id;
  // 优先匹配三个合并片段，否则每次取一个字符。g 表示继续匹配到末尾。
  const pieces = text.match(/订单|17|O-|./gu);
  const vocab = ["查", "订", "单", "O", "-", "1", "7", "订单", "17", "O-"];
  const rows = [
    [0.4, 0.2, -0.6], [-0.4, 0.1, 0.5], [0.7, -0.3, 0.8],
    [0.1, 0.7, -0.3], [-0.6, 0.4, 0.3], [0.3, 0.1, 0.1],
    [0.5, 0.9, -0.1], [0.8, -0.5, 0.4], [-0.1, 0.8, 0.6], [0.6, 0.2, -0.3]
  ];
  // indexOf 找不到时返回 -1。加一后，0 用 || 换成空值。
  const ids = pieces.map(piece => vocab.indexOf(piece) + 1 || null);
  const number = ids[pieces.indexOf(focus)] || null;
  const vector = number ? rows[number - 1] : null;
  return { pieces, ids, number, vector };
}
// 试运行
console.log(JSON.stringify(inspectTokens("订单 O-17", "订单")));
