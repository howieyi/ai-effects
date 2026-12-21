// 目标：模型逐段生成后，客服端如何接收？用一份预先录好的事件列表重放订单答复，把可显示的文字和任务完成状态分别保存。
// 读懂：slice(0, limit) 从头取出指定数量的事件。for...of 依次读取每个事件。三个等号检查两边的值和类型是否相同。
// 动手：把末行的 6 改成 5。“已发出。”仍然完整，状态却变成“未确认”。再改成 3，画面只剩“已发”。
// 排错：先看收到几个事件。创建和完成各占一个位置，都不贡献文字。这里简化了事件名称，重放时也省去了网络等待。
function readOrderStream(limit) {
  const events = [
    { type: "start" },
    { type: "text", part: "已" },
    { type: "text", part: "发" },
    { type: "text", part: "出" },
    { type: "text", part: "。" },
    { type: "completed" }
  ];
  let text = "";
  let status = "未确认";
  for (const event of events.slice(0, limit)) {
    // 每次只加新来的片段，收到完成信号再改变状态。
    if (event.type === "text") text = text + event.part;
    if (event.type === "completed") status = "已完成";
  }
  return { text, status };
}
// 试运行
console.log(JSON.stringify(readOrderStream(6)));
