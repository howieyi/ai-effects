// The missing expression, a prompt and a second call that uses a different input.
export const exercises = [
  [
    "found[0]",
    "取匹配列表 found 的第一项。列表编号从 0 开始。",
    'askModel("订单 O-23")',
  ],
  [
    "askModel(message).id",
    "调用第一课的函数，再取出订单编号。",
    'inspectTokens("O-17","查")',
  ],
  [
    "weight / total",
    "用单个权重除以总和，让占比之和为 1。",
    "orderAttention([1,1,1])",
  ],
  [
    "score / temperature",
    "用温度缩放每个分数，温度越高，分差越小。",
    "sampleOrderWord(2,0.6)",
  ],
  ["text + event.part", "把新片段接到当前文字后面。", "readOrderStream(3)"],
  [
    "capacity - input - reserve",
    "从容量中依次扣掉输入和预留输出。",
    "orderBudget(2500,100)",
  ],
  [
    '"developer"',
    "填入表示开发者规则的角色字符串，保留英文引号。",
    'orderMessages("更改规则")',
  ],
  [
    "keys.length !== 1",
    "如果字段数不等于 1，就拒绝。",
    'validOrderId({id:"O-17",extra:1})',
  ],
  [
    "order.owner !== user",
    "订单归属和登录用户不一致时停止。",
    'executeLookup("get_order",{id:"O-17"},"u2")',
  ],
  [
    "expected === reply.call_id",
    "只接收调用编号和预期相同的回执。",
    'matchReply("B",{call_id:"A",output:1})',
  ],
  [
    "callLookup(action.call, user)",
    "用当前调用和登录身份执行查询。",
    'orderCycle("退货 O-99",2,"u1")',
  ],
  ["maxSteps <= 0", "轮数为 0 或负数时取消。", 'runLoop("O-17",-1)'],
  [
    "history.slice(-keep)",
    "用 slice 和负下标保留最后 keep 条消息。",
    'packContext("O-17",["甲","乙","丙"],2)',
  ],
  [
    "row.room === session",
    "读取的消息必须属于本次会话。",
    'recallChat("u1","A")',
  ],
  ['row.split("|")', "用竖线把一行拆为三个字段。", "policyChunks(1)"],
  [
    "(a * x + b * y) / lengths",
    "先算两对分量的乘积之和，再除以向量长度之积。",
    'policySimilarity("退货物流","快递")',
  ],
  [
    "(exact ? 2 : 0) + similarity",
    "精确命中编号加 2 分，否则加 0 分，然后加相似度。",
    'rankPolicies("退货")',
  ],
  [
    "matches.length !== 1",
    "候选条数不等于 1 时拒绝下结论。",
    'findPolicy("退货和物流")',
  ],
  [
    "findPolicy(message)",
    "将原问题交给第 18 步的政策查找函数。",
    'gatherReturn("O-17 查物流")',
  ],
  [
    "order.days > policy.days",
    "签收时间超过政策上限才需要人工复核。",
    'planReturn("退货 O-99")',
  ],
  [
    '"ready"',
    "确认后进入待执行状态 ready，填字符串。",
    'returnTransition("approval","reject")',
  ],
  [
    "Promise.all([order(), policy()])",
    "用 Promise.all 同时发起两项查询，保持订单在前。",
    'compareQueries("O-17 退货",false)',
  ],
  [
    "afterSalesAdvice(order.days, policy.days)",
    "把签收天数和政策上限依次交给售后建议函数。",
    'routeReturn("O-17 退货",false)',
  ],
  [
    'send("tools/list")',
    "初始化后发出发现工具的消息。",
    'demoMcp("other","O-17")',
  ],
  [
    "allowed.includes(action)",
    "用 includes 检查操作是否在许可列表里。",
    'mayUseOrder({owner:"u1"},"u1","delete")',
  ],
  [
    'mayUseOrder(order, user, "apply")',
    "用上一节的函数判断本人能否申请退货。",
    'returnDraft(planReturn("O-17 退货"),"u2")',
  ],
  [
    "snapshot === JSON.stringify(command)",
    "逐字比较确认快照和当前指令的序列化结果。",
    "tryQuantity(1)",
  ],
  ["1 + 2 ** i", "加上一次请求的 1 秒和 2 的 i 次方秒。", "retryReceipt(0)"],
  [
    "ledger.has(key)",
    "用 has 检查账本里是否已经有这笔申请。留意前面的取反符号。",
    "submitTwice(false)",
  ],
  [
    "JSON.parse(saved)",
    "用 JSON.parse 把保存的字符串还原成对象。",
    "simulateReconnect(3)",
  ],
  [
    "trace.push(result.state)",
    "将提交后的状态追加到轨迹末尾。",
    'traceReturn("O-17 退货","u1",false,new Map())',
  ],
  [
    "run.count === size",
    "同时核验实际工单数是否等于预期。",
    'evaluateReturns("留出")',
  ],
  [
    "score >= threshold && !accepted",
    "自动评分通过，但人工判定不合格，才算误放。",
    "auditGrades(90)",
  ],
  [
    "sorted[rank - 1]",
    "把从 1 开始的名次换成数组下标，取出对应秒数。",
    "serviceStats([5,1,3],2)",
  ],
  [
    "errors / requests > 0.05",
    "新版错误率严格超过 5% 才触发这一条暂停规则。",
    "releaseDecision(5,100,3)",
  ],
  [
    "ledger.size",
    "读取共享账本中实际存在的工单总数。",
    'runQueue([{message:"退货 O-17",user:"u1",confirmed:false}])',
  ],
];
