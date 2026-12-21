// 目标：给上节的循环设置可调上限，允许启动前取消。即使已执行查询，剩余轮数不足时也不交付未经核对的结果。
// 读懂：maxSteps = 3 表示省略第二个参数时默认最多三轮。Number.isInteger 检查整数。steps 记录实际走了几轮，正常查询只需要两轮。
// 动手：把最下方的 3 改成 1，结果是 order 为空且 steps 为 1。改成 0 表示启动前取消，这时连模型都不会调用。
// 排错：请写数字 3，别写带引号的 "3"。本例只管轮数与启动前取消，联网时还需要给在途请求设置超时和中止信号。
function runLoop(message, maxSteps = 3, user = "u1") {
  // u1 是练习用的固定登录身份，真实服务要从会话中读取。
  if (!Number.isInteger(maxSteps) || maxSteps <= 0) {
    return { order: null, steps: 0 };
  }
  // 给循环传一个总上限，每次请求工具之后都不重置。
  return orderCycle(message, maxSteps, user);
}
// 试运行
console.log(JSON.stringify(runLoop("我要退货 O-17", 3)));
