import { exercises } from "./exercises.mjs";
import { mkdir, readFile, writeFile, cp } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { step } from "./workshop/practice.mjs";
export async function buildWorkshop(root, dist, esc) {
  const directory = dist + "workshop/";
  await mkdir(directory, { recursive: true });
  await cp(root + "workshop", directory, {
    recursive: true,
    filter: (src) =>
      src === root + "workshop" ||
      /\/(?:[0-9]{2}\.js|README\.md|practice\.mjs|start\.mjs)$/.test(src),
  });
  await cp(root + "js/support-agent.mjs", directory + "support-agent.mjs");
  await cp(root + "templates/runner.html", dist + "runner.html");
  const readme = await readFile(directory + "README.md", "utf8");
  await writeFile(directory + "入门指南.txt", readme);
  execFileSync("zip", ["-q", "-r", "agent-kit.zip", "workshop"], { cwd: dist });
  const prior = [];
  return (number, title) => {
    const { body, demo } = step(Number(number));
    const lines = body.split("\n");
    const [goal, explain, task, help] = ["目标", "读懂", "动手", "排错"].map(
      (label) => {
        const line = lines.shift(),
          prefix = "// " + label + "：";
        if (!line.startsWith(prefix)) throw Error(number + prefix);
        return line.slice(prefix.length);
      },
    );
    const code = lines.join("\n").trim();
    const filename = "step-" + number + ".mjs";
    const prefix = prior.join("\n\n");
    prior.push("// " + number + " " + title + "\n" + code);
    const source = prior.join("\n\n") + "\n\n// 试运行\n" + demo + "\n";
    const [answer, prompt, probe] = exercises[Number(number) - 1];
    if (code.split(answer).length !== 2) throw Error("检查补写题 " + number);
    const line = code
      .split("\n")
      .find((row) => row.includes(answer))
      .trim()
      .replace(answer, "【补写】");
    const extra = "console.log(JSON.stringify(await " + probe + "));";
    const both = execFileSync(process.execPath, ["--input-type=module"], {
      input: source + extra,
      encoding: "utf8",
      timeout: 5000,
    }).trim();
    const [output, second] = both.split("\n");
    JSON.parse(output);
    JSON.parse(second);
    const handout = [
      "## 跟做客服 Agent · 第 " + number + " 步",
      goal,
      explain,
      "运行 node practice.mjs " +
        number +
        "。下面是本节新增代码，前面的函数由练习脚本自动载入。",
      "\x60\x60\x60js\n" + code + "\n\n// 试运行\n" + demo + "\n\x60\x60\x60",
      "参考输出",
      "\x60\x60\x60json\n" + output + "\n\x60\x60\x60",
      "动手改一处。" + task,
      "补写练习。" + prompt,
      "`" + line + "`",
      "再验证 " + probe + "，预期 " + second,
      "排错提示。" + help,
    ];
    const html = `<section class="coding" id="code" data-num="${number}">
 <div class="overline">客服 AGENT　/　STEP ${number}</div>
 <h2>动手写代码</h2><p>${esc(goal)}</p>
 <p>${esc(explain)}</p>
 <div class="workpad">
 <div class="codebar"><label for="functions">${number}.js　·　本节函数</label><button type="button" data-restore>恢复示例</button></div>
 <textarea id="functions" aria-label="本节函数" rows="${Math.min(lines.length + 1, 15)}" autocomplete="off" spellcheck="false" autocapitalize="off" wrap="off">${esc(code)}</textarea>
 <label for="demo">试运行 · 先改这里</label>
 <textarea id="demo" spellcheck="false" autocapitalize="off" rows="${Math.min(9, demo.split("\n").length + 2)}">${esc(demo)}</textarea>
 <div class="codebar"><button class="run-code" type="button">▶ 运行代码</button><span data-status>本地运行 · 无需密钥</span></div>
 <pre data-result aria-live="polite">点击运行，看看程序会输出什么。</pre>
 </div>
 <details><summary>对照原始输出与排错提示</summary><pre data-expected>${esc(output)}</pre><p>${esc(help)}</p></details>
 <p class="challenge"><b>动手改一处</b>　${esc(task)}</p>
 <details class="fill" data-probe="${esc(extra)}" data-second="${esc(second)}">
 <summary>自己写一行 · 用两组输入验证</summary><p>${esc(prompt)}</p>
 <pre>${esc(line)}</pre>
 <label>只填【补写】部分<input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="输入 JavaScript 代码"></label>
 <button type="button" data-check>运行两组测试</button>
 <span role="status" data-verdict></span>
 <p class="code-note">本题使用原始示例和下面的额外输入，不改动上方草稿。</p>
 <pre>${esc(probe)}</pre><details><summary>看参考写法</summary><pre data-answer>${esc(answer)}</pre></details></details>
 ${prefix ? `<details><summary>查看自动载入的前 ${Number(number) - 1} 节函数</summary><pre data-prior>${esc(prefix)}</pre></details>` : ""}
 <p class="code-note">草稿只保存在当前浏览器。网页沿用前课原版函数。想让自己的改动贯穿后续课程，请用完整项目包。请勿输入密钥或私人数据。</p>
 <div class="files"><a data-snapshot download href="./${filename}">下载这一步 .mjs ↓</a><a href="../../agent-kit.zip" download>完整项目包 ↓</a><a href="../../agent.html#setup">本机运行指南 →</a></div>
 </section>`;
    return { html, handout, filename, source };
  };
}
