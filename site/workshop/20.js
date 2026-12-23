// 目标：把“帮我退货”拆成收集证据、核对条件和选择下一步。证据不足就改走人工处理。
// 读懂：花括号放在等号左边时，表示从结果里取出同名字段。每个 if 都是一道检查，只有全部通过才会走到最后。
// 动手：把最后一行的 O-17 改为 O-99。找不到订单时，计划会从 approval（等确认）变成 manual（转人工）。
// 排错：检查签收天数和政策期限的方向。第 7 天仍可申请，所以只有超过期限才转人工。
function planReturn(message, user = "u1") {
  const { order, policy } = gatherReturn(message, user);
  // 预先准备保守的退路，保留已取得的证据，方便人工接手。
  const fallback = { order, policy, state: "manual" };
  // || 读作“或者”。缺任何一份资料，都不能继续比较天数。
  if (!order || !policy) return fallback;
  if (order.status !== "已签收") return fallback;
  if (order.days > policy.days) return fallback;

  // 这一步只是提出计划。下一章还会核验身份和确认内容。
  return { order, policy, state: "approval" };
}

// 试运行
console.log(JSON.stringify(planReturn("请帮我退货，订单 O-17")));
