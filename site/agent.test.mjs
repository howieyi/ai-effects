import { test } from "node:test";
import assert from "node:assert/strict";
import { createRun, lookupWithModel } from "./js/support-agent.mjs";

for (const [mode, choice, result, count] of [
  ["normal", "confirm", "根据回执答复", 1],
  ["normal", "reject", "用户拒绝", 0],
  ["denied", null, "拒绝读取", 0],
  ["missing", null, "转交人工核对", 0],
  ["changed", "confirm", "阻止参数变化", 0],
  ["timeout", "confirm", "根据回执答复", 1],
]) {
  test(mode + " / " + result, () => {
    const run = createRun(mode);
    for (let i = 0; i < 12 && run.state !== "end"; i++) {
      if (run.state === "approval") {
        run.next();
        assert.equal(run.state, "approval");
        assert.equal(run.count, 0);
        assert.ok(choice);
      }
      if (run.state === "reconcile") {
        assert.equal(run.trace.at(-1).data.status, "unknown");
        assert.equal(run.count, 1);
      }
      run.next(choice);
    }
    assert.equal(run.state, "end");
    assert.equal(run.count, count);
    assert.equal(run.trace.at(-1).title, result);
    assert.equal(
      run.trace.some((t) => t.step === "reconcile"),
      mode === "timeout",
    );
    if (mode === "denied")
      assert.doesNotMatch(JSON.stringify(run.trace), /已签收/);
    const size = run.trace.length;
    run.next("confirm");
    assert.equal(run.trace.length, size);
  });
}
const call = {
  type: "function_call",
  call_id: "q1",
  name: "lookup",
  arguments: '{"id":"O-17"}',
};
function runMock(outputs, queries = []) {
  return lookupWithModel({
    apiKey: "fixture",
    model: "fixture",
    request: async (url, options) => {
      const body = JSON.parse(options.body);
      queries.push(body);
      return Response.json({
        status: "completed",
        output: outputs[queries.length - 1],
      });
    },
  });
}
test("tool result is paired with the original call", async () => {
  const queries = [];
  const result = await runMock(
    [
      [call],
      [{ type: "message", content: [{ type: "output_text", text: "已签收" }] }],
    ],
    queries,
  );
  assert.equal(result.answer, result.verifiedStatus);
  assert.equal(queries.length, 2);
  const output = queries[1].input.at(-1);
  assert.equal(output.call_id, call.call_id);
  assert.deepEqual(JSON.parse(output.output), { id: "O-17", status: "已签收" });
});
test("reject wrong order, unrecognized tool, invalid arguments and repeated IDs", async () => {
  for (const override of [
    { arguments: '{"id":"O-18"}' },
    { name: "write" },
    { arguments: '{"id":"O-17","owner":1}' },
  ]) {
    await assert.rejects(runMock([[{ ...call, ...override }]]), /校验失败/);
  }
  await assert.rejects(runMock([[call], [call]]), /校验失败/);
  await assert.rejects(
    runMock([1, 2, 3].map((i) => [{ ...call, call_id: "q" + i }])),
    /三轮/,
  );
});
