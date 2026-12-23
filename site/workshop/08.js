// 目标：把用户消息交给第一课的模拟模型，检查它返回的表单，拦住缺字段、多字段或格式不对的结果。
// 读懂：本项目沿用第一课的 id，含义与上文的 order 相同。if 表示满足条件才执行，return 会立即结束函数。null 代表没拿到合格编号。
// 动手：在最下方把 O-17 删掉，输出应变成 null。再把整段 readOrderId("我要退货 O-17") 换成 validOrderId({id:"O-17", extra:1})，多余字段也会被拒绝。
// 排错：如果看起来有编号却返回 null，检查开头是大写字母 O、半角短横线，后面只跟数字。
function validOrderId(form) {
  // 本例接收已解析的对象，排除空值和列表。
  if (!form || typeof form !== "object" || Array.isArray(form)) return null;
  const keys = Object.keys(form);
  if (keys.length !== 1 || keys[0] !== "id") return null;
  if (typeof form.id !== "string") return null;
  // ^ 和 $ 限定整串文字，\d+ 表示至少一位数字。
  if (!/^O-\d+$/.test(form.id)) return null;
  return form.id;
}

function readOrderId(message) {
  const messages = orderMessages(message);
  // 第一课的本地模拟器只接收文字，所以取第 2 条的内容。
  const form = askModel(messages[1].content);
  return validOrderId(form);
}
// 试运行
console.log(JSON.stringify(readOrderId("我要退货 O-17")));
