// 逐节读取你的代码。分界线上方是可复用函数，下方是本节的试运行。
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export function step(n) {
  const file = String(n).padStart(2, "0") + ".js";
  const source = readFileSync(
    new URL(file, import.meta.url),
    "utf8",
  ).replaceAll("\r\n", "\n");
  const parts = source.split(/^\/\/ 试运行\s*$/m);
  if (parts.length !== 2) throw Error(file + " 需要保留一行 // 试运行");
  return { body: parts[0].trim(), demo: parts[1].trim() };
}
export function assemble(n) {
  return (
    Array.from({ length: n }, (_, i) => step(i + 1).body).join("\n\n") + "\n"
  );
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const n = Number(process.argv[2] || 1);
  if (!Number.isInteger(n) || n < 1 || n > 36)
    throw Error("请输入 01 到 36 的课号");
  const result = spawnSync(process.execPath, ["--input-type=module"], {
    input: assemble(n) + "\n" + step(n).demo,
    stdio: ["pipe", "inherit", "inherit"],
    timeout: 10000,
  });
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
}
