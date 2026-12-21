// 目标：把本人校验、人工确认和工单写入串起来。同一申请重复送达时，复用原工单。
// 读懂：Map 是按编号存取数据的账本。has 检查是否已有记录，set 保存，get 读取。本例限定每位用户每张订单只能申请一次整单退货。
// 动手：把试运行中的 true 改为 false，两次都将返回 cancelled，工单总数从 1 变为 0。
// 排错：两次提交要使用同一个账本。真实系统应给每个独立申请分配稳定编号，使用数据库唯一约束和事务处理并发。
function submitReturn(plan, user, confirmed, ledger) {
  if (!plan.order) return { state: "manual", ticket: null };
  if (!mayUseOrder(plan.order, user, "apply")) return { state: "denied", ticket: null };
  const draft = returnDraft(plan, user);
  if (!draft) return { state: "manual", ticket: null };

  // 教学版把确认和提交放在同一次调用里。
  const snapshot = recordConsent(draft, confirmed);
  if (!matchesConsent(snapshot, draft)) return { state: "cancelled", ticket: null };
  const key = user + "/" + draft.orderId;
  if (!ledger.has(key)) {
    // 账本为空时，第一份工单编号为 T-001。
    ledger.set(key, "T-" + String(ledger.size + 1).padStart(3, "0"));
  }
  return { state: "done", ticket: ledger.get(key) };
}

function submitTwice(confirmed) {
  const ledger = new Map();
  const plan = planReturn("请帮我退货，订单 O-17");
  const first = submitReturn(plan, "u1", confirmed, ledger);
  const second = submitReturn(plan, "u1", confirmed, ledger);
  return { first, second, count: ledger.size };
}

// 试运行
console.log(JSON.stringify(submitTwice(true)));
