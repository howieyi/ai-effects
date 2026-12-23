// 目标：接住上节的计划，让相同的“确认”在不同阶段触发不同结果，避免重复推进。
// 读懂：state 是当前阶段，event 是刚发生的事。=== 表示严格相等，!== 表示严格不相等。程序根据两项输入算出下一阶段。
// 动手：把试运行里的 confirm 改成 reject，结果将从 ready（准备校验）变为 cancelled（已取消）。再把订单号改成 O-99，观察人工处理分支。
// 排错：ready 只代表收到了确认事件，还没有实际提交。拼错事件名时系统会停在原阶段。
function returnTransition(state, event) {
  // 只有等待确认的任务可以接受这两种事件。
  // 如果任务已是 ready，再收到 confirm 也会直接返回 ready。
  if (state !== "approval") return state;

  if (event === "reject") return "cancelled";
  if (event === "confirm") return "ready";

  // 其他消息不能代替本人确认。
  return state;
}

// 试运行
console.log(JSON.stringify(returnTransition(planReturn("请帮我退货，订单 O-17").state, "confirm")));
