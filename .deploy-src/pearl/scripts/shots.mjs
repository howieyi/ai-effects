// 用无头 Chrome 给指定机位截图，用于核对渲染效果。
// 用法：node scripts/shots.mjs [名称=查询串 ...]   （需要先启动 pnpm dev:pearl）
// 例：node scripts/shots.mjs skyline="view=skyline&time=day"
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const OUT = `${ROOT}.shots/`;
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BASE = process.env.BASE ?? "http://localhost:5176/";
const SIZE = process.env.SIZE ?? "1280,800";
const BUDGET = process.env.BUDGET ?? "25000";

const DEFAULTS = {
  skyline: "view=skyline&time=day",
  "skyline-night": "view=skyline&time=night",
  pearl: "view=pearl&time=day",
  jinmao: "view=jinmao&time=day",
  swfc: "view=swfc&time=day",
  shanghai: "view=shanghai&time=day",
};

const shots = process.argv.slice(2).length
  ? Object.fromEntries(
      process.argv.slice(2).map((arg) => {
        const cut = arg.indexOf("=");
        return [arg.slice(0, cut), arg.slice(cut + 1)];
      }),
    )
  : DEFAULTS;

await mkdir(OUT, { recursive: true });
for (const [name, query] of Object.entries(shots)) {
  const url = `${BASE}?${query}`;
  const file = `${OUT}${name}.png`;
  const args = [
    "--headless=new",
    "--hide-scrollbars",
    "--mute-audio",
    "--enable-unsafe-swiftshader",
    "--enable-logging=stderr",
    "--ignore-gpu-blocklist",
    `--window-size=${SIZE}`,
    `--virtual-time-budget=${BUDGET}`,
    `--screenshot=${file}`,
    `--user-data-dir=${OUT}profile-${name}`,
    url,
  ];
  const started = Date.now();
  const code = await new Promise((resolve) => {
    const child = spawn(CHROME, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (chunk) => (err += chunk));
    child.on("exit", (value) => {
      // 控制台里的报错与警告（页面黑屏时先看这里）
      const logs = err.split("\n").filter((line) => /CONSOLE|Uncaught|TypeError|ReferenceError/.test(line));
      if (value !== 0) console.log(err.split("\n").slice(-4).join("\n"));
      if (logs.length) console.log(logs.slice(0, 12).join("\n"));
      resolve(value ?? 1);
    });
  });
  console.log(`${name}: ${code === 0 ? "ok" : `exit ${code}`} ${((Date.now() - started) / 1000).toFixed(1)}s → .shots/${name}.png`);
}
