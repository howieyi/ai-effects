// 目标：组装可运行的客服 Agent。模拟队列收到重复的任务，观察两条轨迹如何指向同一份工单。
// 读懂：把工单表放在循环外，所有任务共用。每次取出一个任务，按登录用户查订单，核对政策和确认，再查看真正保存的数量。
// 动手：把示例中的 confirmed 改为 false。两次都应取消，最终工单数从 1 变为 0。下载项目后用 node start.mjs 亲自确认。
// 排错：这里的队列与工单表只存在内存中。重启后归零。实际部署还需要持久队列、数据库唯一约束和独立身份校验。
function runQueue(jobs) {
  const ledger = new Map();
  const runs = [];
  for (const job of jobs) {
    const run = traceReturn(job.message, job.user, job.confirmed, ledger);
    runs.push(run);
  }
  return { runs, tickets: ledger.size };
}

// 试运行
const job = { message: "请帮我退货，订单 O-17", user: "u1", confirmed: true };
console.log(JSON.stringify(runQueue([job, job])))
