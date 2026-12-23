// 目标：用刚验过的编号查一笔虚构订单。把工具名称、参数和本人身份都核对过，才交出结果。
// 读懂：lookupOrder 是本地模拟订单表。executeLookup 是入口，!== 表示不相等，匹配不上就返回 null。user 来自登录会话，不能让模型自己填写。
// 动手：把最下方的 u1 换成 u2。订单号仍然正确，但当前用户无权读取，结果会变成 null。
// 排错：若本人也查不到，检查工具名 get_order 和参数名 id 的拼写。本地表里只有订单 O-17。
// 模型看到的简化工具说明。客户身份不在可填写的字段里。
function orderTool() {
  return { name: "get_order", description: "查询本人订单", fields: ["id"] };
}

function lookupOrder(id) {
  if (id !== "O-17") return null;
  // days 表示签收天数，owner 表示归属。
  return { id, owner: "u1", days: 3, status: "已签收" };
}

function executeLookup(name, args, user) {
  // 只开放这一项只读能力，绝不按输入直接运行任意函数。
  if (name !== orderTool().name) return null;
  const id = validOrderId(args);
  if (!id) return null;
  const order = lookupOrder(id);
  if (!order || order.owner !== user) return null;
  return order;
}
// 试运行
console.log(JSON.stringify(executeLookup("get_order", {id:"O-17"}, "u1")));
