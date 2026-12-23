const pad = document.querySelector(".coding");
const pick = (selector) => pad.querySelector(selector);
const fields = [pick("#functions"), pick("#demo")];
const run = pick(".run-code");
const status = pick("[data-status]");
const output = pick("[data-result]");
const expected = pick("[data-expected]").textContent;
const prefix = pick("[data-prior]")?.textContent || "";
const key =
  "kim.practice.v1." + document.querySelector("[data-lesson]").dataset.lesson;
function program() {
  return [prefix, fields[0].value, "// 试运行", fields[1].value].join("\n\n");
}
function display(value) {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}
pick("[data-expected]").textContent = display(expected);
try {
  const draft = JSON.parse(localStorage.getItem(key));
  if (draft?.length === 2 && draft.every((x) => typeof x === "string")) {
    fields.forEach((field, i) => (field.value = draft[i]));
    status.textContent = "已载入上次草稿";
  }
} catch {}
let stop;
function reset() {
  stop?.();
  output.textContent = "点击运行，看看程序会输出什么。";
}
for (const field of fields) {
  field.oninput = () => {
    reset();
    try {
      localStorage.setItem(key, JSON.stringify(fields.map((f) => f.value)));
      status.textContent = "草稿已保存";
    } catch {
      status.textContent = "未能保存草稿";
    }
  };
  field.onkeydown = (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      run.click();
    }
  };
}
pick("[data-restore]").onclick = () => {
  reset();
  fields.forEach((field) => (field.value = field.defaultValue));
  try {
    localStorage.removeItem(key);
  } catch {}
  status.textContent = "已恢复本节示例";
};
pick("[data-snapshot]").onclick = (e) => {
  e.preventDefault();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([program()], { type: "text/javascript" }),
  );
  a.download = "step-" + pad.dataset.num + ".mjs";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
function execute(source, done) {
  let cancel;

  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.setAttribute("sandbox", "allow-scripts");
  frame.src = "../../runner.html";
  frame.onload = () => frame.contentWindow?.postMessage(source, "*");
  function receive(event) {
    if (event.source !== frame.contentWindow) return;
    const { error, text } = event.data || {};
    cancel();
    done(error, text);
  }
  const timeout = setTimeout(() => {
    cancel();
    done("运行超过 4 秒。请检查循环是否能结束。");
  }, 4000);
  cancel = () => {
    clearTimeout(timeout);
    removeEventListener("message", receive);
    frame.remove();
  };
  addEventListener("message", receive);
  document.body.append(frame);
  return cancel;
}
run.onclick = () => {
  run.disabled = true;
  status.textContent = "运行中…";
  output.textContent = "正在执行本节代码";
  const cancel = execute(program(), (error, text) => {
    run.disabled = false;
    stop = null;
    if (error || typeof text !== "string") {
      status.textContent = "请检查代码";
      output.textContent =
        String(error || "没有收到有效结果") +
        "\n" +
        (String(error).includes("ReferenceError")
          ? "检查函数名、变量名和大小写。"
          : "检查英文引号、括号是否成对，或恢复原始示例。");
    } else {
      status.textContent = !text
        ? "未打印结果"
        : text === expected
          ? "与原始输出一致"
          : "输出有变化";
      output.textContent = display(text) || "请用 console.log 打印结果。";
    }
  });
  stop = () => {
    cancel();
    run.disabled = false;
    stop = null;
  };
};
const fill = pick(".fill"),
  check = pick("[data-check]"),
  verdict = pick("[data-verdict]"),
  input = fill.querySelector("input");
input.oninput = () => (verdict.textContent = "");
check.onclick = () => {
  const answer = input.value.trim();
  if (!answer) {
    input.focus();
    verdict.textContent = "请先填写代码";
    return;
  }
  const solution = pick("[data-answer]").textContent;
  const code = fields[0].defaultValue.replace(solution, () => answer);
  const source = [
    prefix,
    code,
    fields[1].defaultValue,
    fill.dataset.probe,
  ].join("\n");
  check.disabled = input.disabled = true;
  verdict.textContent = "验证中…";
  execute(source, (error, text) => {
    check.disabled = input.disabled = false;
    if (error || typeof text !== "string") {
      verdict.textContent = String(error || "请检查代码");
      return;
    }
    const results = text.split("\n");
    const expectedResults = [expected, fill.dataset.second];
    const failed = expectedResults.findIndex(
      (value, i) => value !== results[i],
    );
    verdict.textContent =
      failed < 0 && results.length === 2
        ? "两组输出均符合预期"
        : failed < 0
          ? "请移除多余输出"
          : (failed ? "额外输入" : "原始输入") +
            "未通过。预期 " +
            expectedResults[failed] +
            "，实际 " +
            (results[failed] ?? "无输出");
  });
};
