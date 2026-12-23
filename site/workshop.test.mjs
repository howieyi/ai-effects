import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chapters } from "./agent-curriculum.mjs";
import { exercises } from "./exercises.mjs";
import { assemble } from "./workshop/practice.mjs";
import { lookupWithModel } from "./js/support-agent.mjs";
const dist = fileURLToPath(new URL("dist/", import.meta.url));
function run(args, input = "", cwd = dist) {
  return execFileSync(process.execPath, args, {
    cwd,
    input,
    encoding: "utf8",
    timeout: 6000,
  }).trim();
}
test("解压后逐步运行，并与单节快照逐一比对", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "return-kit-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  execFileSync("unzip", ["-q", join(dist, "agent-kit.zip"), "-d", dir]);
  const cwd = join(dir, "workshop");
  const entries = chapters.flatMap((ch) => ch[3]);
  assert.equal(entries.length, 36);
  assert.equal(exercises.length, entries.length);
  for (const [i, [slug]] of entries.entries()) {
    const n = String(i + 1).padStart(2, "0");
    const actual = run(["practice.mjs", n], "", cwd);
    assert.equal(actual, run(["learn/" + slug + "/step-" + n + ".mjs"]), slug);
    const html = readFileSync(join(dist, "learn", slug, "index.html"), "utf8");
    assert.ok(html.includes("data-check") && html.includes('id="code"'), slug);
    JSON.parse(actual);
  }
  for (const [input, expected] of [
    ["\n确认\n", /T-001 工单数 1/],
    ["\n取消\n", /已取消。 工单数 0/],
    ["退货 O-99\n", /转人工核对/],
  ]) {
    assert.match(run(["start.mjs"], input, cwd), expected);
  }
});
test("累计实现的业务结果与工单数", () => {
  const result = JSON.parse(
    run(
      ["--input-type=module"],
      assemble(36) +
        `
 const job={message:"申请退货 O-17",user:"u1",confirmed:true};
 console.log(JSON.stringify(runQueue([job,job,{...job,user:"u2"},{...job,confirmed:false},{...job,message:"请帮我退货"}])));
 `,
    ),
  );
  assert.equal(result.tickets, 1);
  assert.deepEqual(
    result.runs.map((row) => row.result.state),
    ["done", "done", "denied", "cancelled", "manual"],
  );
  assert.equal(result.runs[0].result.ticket, result.runs[1].result.ticket);
});
test("模型工具使用第九课函数并限制回填字段", async () => {
  const { executeLookup } = await import(
    "data:text/javascript;base64," +
      Buffer.from(assemble(9) + "\nexport {executeLookup}").toString("base64")
  );
  const request = async (_, options) => {
    const { input } = JSON.parse(options.body);
    const first = input.length === 1;
    if (!first)
      assert.deepEqual(JSON.parse(input.at(-1).output), {
        id: "O-17",
        status: "已签收",
      });
    return Response.json({
      status: "completed",
      output: first
        ? [
            {
              type: "function_call",
              name: "lookup",
              call_id: "a",
              arguments: '{"id":"O-17"}',
            },
          ]
        : [
            {
              type: "message",
              content: [{ type: "output_text", text: "已签收" }],
            },
          ],
    });
  };
  const call = (user) =>
    lookupWithModel({
      model: "fixture",
      apiKey: "fixture",
      request,
      lookup: (id) => executeLookup("get_order", { id }, user),
    });
  assert.equal((await call("u1")).verifiedStatus, "已签收");
  await assert.rejects(call("u2"), /不可读取/);
});
