// 目标：让售后专员先发现订单工具，再通过统一入口调用。用本地函数模拟 MCP 消息的先后次序，省去网络、协议版本协商细节和真实服务端。
// 读懂：外层函数创建一次会话，内部的 send 能记住这次会话的阶段。斜杠是方法名的一部分，工具名必须出现在发现结果里才能调用。
// 动手：把试运行里的 lookup_order 改为 delete_order。目录中没有这个名字，程序会返回“工具不可用”，不会执行订单查询。
// 排错：若提示“顺序错误”，检查是否先初始化，再发送初始化完成通知。真实 MCP 还需要协议报文、参数定义和服务端鉴权。
function demoMcp(toolName, orderId) {
  let stage = "new";
  // 教学用的本地服务器只提供一种工具，省略 JSON-RPC 外层报文。
  function send(method, params) {
    if (stage === "new" && method === "initialize") {
      stage = "starting";
      return { capabilities: { tools: {} } };
    }
    if (stage === "starting" && method === "notifications/initialized") {
      stage = "ready";
      return;
    }
    if (stage !== "ready") throw new Error("顺序错误");
    if (method === "tools/list") return ["lookup_order"];
    if (method === "tools/call" && params.name === "lookup_order") {
      // 将新工具的参数转成第 9 节入口所需的格式，模拟已登录的 u1。
      return executeLookup("get_order", { id: params.arguments.orderId }, "u1");
    }
    throw new Error("工具不可用");
  }
  // 客户端先看服务端是否支持工具，再发现具体名称。
  const server = send("initialize");
  send("notifications/initialized");
  if (!server.capabilities.tools) return "不支持工具";
  const names = send("tools/list");
  if (!names.includes(toolName)) return "工具不可用";
  return send("tools/call", { name: toolName, arguments: { orderId } });
}

// 试运行
console.log(JSON.stringify(demoMcp("lookup_order", "O-17")));
