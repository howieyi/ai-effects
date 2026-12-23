// 目标：确认完成后，可能需要查询提交结果。先用一只虚拟时钟练习怎样在超时后重查。
// 读懂：for 让程序按顺序尝试。每次失败后用 ** 做乘方，等待时间依次是 1、2 秒。push 会把每次发起查询的时刻追加到数组末尾。
// 动手：把试运行中的 2 改成 3，模拟连续三次超时。结果会变成 unknown，程序不会发起第四次查询。
// 排错：时间单位是秒，模拟查询立即成功或耗尽 1 秒。这里只重试只读查询，写入结果不明时先核对原业务编号。
function retryReceipt(timeouts) {
  const starts = [];
  let second = 0;
  // 序号从 0 开始，最多查询三次，总时限 7 秒。
  for (let i = 0; i < 3 && second + 1 <= 7; i++) {
    starts.push(second);
    if (i >= timeouts) return { state: "found", starts };

    // 单次超时花 1 秒，再加上发起下次查询前的等待时间。
    second += 1 + 2 ** i;
  }
  return { state: "unknown", starts };
}

// 试运行
console.log(JSON.stringify(retryReceipt(2)));
