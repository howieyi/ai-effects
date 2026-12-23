// 目标：搭出客服的第一个入口。把顾客的话作为请求，拿回带订单号的结果。先用本地规则模拟模型响应，无需联网或密钥。
// 读懂：function 给一组操作取名。最末行用括号把一段文字传给 askModel，函数内用 message 代表它。return 把结果送回末行，JSON.stringify 把结果转成文字，console.log 把它印出来。
// 动手：把最后一行的 O-17 改成 O-23，结果中的 id 应变成 O-23。再删掉订单号，观察 id 变成 null。
// 排错：订单号开头是大写字母 O。文字要放在一对英文引号内，括号也要成对。出现 null 表示没找到编号。
function askModel(message) {
  // 双斜线后是给人看的注释。const 给一个值起名，等号右边是要保存的值。
  const request = { input: message };

  // 点号用来读取字段。match 从输入中找第一段符合规则的文字。
  // O- 是固定开头，\d 表示数字，+ 表示前面的数字可以有一个或多个。
  const found = request.input.match(/O-\d+/);

  // 如果找到，取第一个匹配结果。列表的位置从 0 开始数。
  if (found) return { id: found[0] };

  // 找不到就明确留空，后续程序可以据此询问顾客。
  return { id: null };
}
// 试运行
console.log(JSON.stringify(askModel("请帮我退回订单 O-17")));
