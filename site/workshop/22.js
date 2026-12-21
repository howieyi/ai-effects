// 目标：保留上一节的确认关口，试着把前面的订单查询和公共政策检索同时发出，等两份证据到齐再作判断。
// 读懂：Promise 代表将来才能拿到的结果。async 函数可以用 await 等结果。这里用计时器模拟等待，两次延迟能重叠，实际计算仍在同一线程。
// 动手：把最后一行的 true 改成 false。观察 finished 数组，先完成的会从“政策”变成“订单”，总等待时间也会增加。
// 排错：若只打印出空对象，检查试运行是否写了 await。计时器的数字以毫秒为单位，1000 毫秒等于 1 秒。
async function compareQueries(message, parallel) {
  const finished = [];
  // 先等一段时间，再把任务名记入完成顺序，交付查询结果。
  async function waitFor(name, delay, query) {
    await new Promise((resolve) => setTimeout(resolve, delay));
    finished.push(name);
    return query();
  }
  const order = () => waitFor("订单", 120, () => runLoop(message).order);
  const policy = () => waitFor("政策", 40, () => findPolicy(message));

  // 两项都只依赖顾客的问题。并发时一起启动，串行时等第一项结束。
  const results = parallel
    ? await Promise.all([order(), policy()])
    : [await order(), await policy()];
  // 即使政策先完成，Promise.all 也会按传入顺序排列结果。
  return { finished, order: results[0], policy: results[1] };
}

// 试运行
console.log(JSON.stringify(await compareQueries("请帮我退货，订单 O-17", true)));
