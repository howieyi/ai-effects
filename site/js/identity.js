const launcher = document.querySelector("[data-finder]");
const base = new URL("./", launcher.href);
const keyHint = launcher.querySelector("kbd");
if (!/Mac|iPhone|iPad/.test(navigator.platform)) keyHint.textContent = "Ctrl K";
const dialog = document.createElement("dialog");
dialog.className = "finder";
dialog.setAttribute("aria-label", "搜索全站");
dialog.innerHTML = `<div class="find-header"><input type="search" placeholder="搜索课程、作品和笔记" aria-label="搜索关键词" autocomplete="off"><button type="button" aria-label="关闭搜索">关闭</button></div>
<div class="find-info" role="status"></div><div class="find-results"></div>
<div class="find-footer"><span>↑ ↓ 选择　Enter 打开</span><a>浏览完整索引 ↗</a></div>`;
const field = dialog.querySelector("input");
const info = dialog.querySelector(".find-info");
const list = dialog.querySelector(".find-results");
const indexLink = dialog.querySelector(".find-footer a");
let data, selected;
function highlight(i) {
  const rows = list.children;
  if (!rows.length) return;
  selected = (i + rows.length) % rows.length;
  for (const row of rows)
    row.classList.toggle("current", row === rows[selected]);
  rows[selected].scrollIntoView({ block: "nearest" });
}
function showResults() {
  const q = field.value.trim().toLowerCase();
  indexLink.href = launcher.href + (q ? "?q=" + encodeURIComponent(q) : "");
  if (!data) return;
  const results = q
    ? data
        .filter((row) =>
          q.split(/\s+/).every((t) => row.join(" ").toLowerCase().includes(t)),
        )
        .sort(
          (a, b) =>
            Number(b[0].toLowerCase().includes(q)) -
            Number(a[0].toLowerCase().includes(q)),
        )
    : data.filter((row) => row[2] === "导航");
  info.textContent = q
    ? results.length
      ? "找到 " + results.length + " 项"
      : "没有找到内容，试试「工具」或「折射」"
    : "快速前往";
  list.replaceChildren(
    ...results.map(([title, url, group], i) => {
      const link = document.createElement("a");
      link.href = new URL(url, base);
      const type = document.createElement("small");
      type.textContent = group;
      link.append(type, title);
      link.onfocus = () => highlight(i);
      link.onclick = () => dialog.close();
      return link;
    }),
  );
  highlight(0);
}
async function openFinder() {
  if (dialog.open || document.querySelector("dialog[open]")) return;
  document.body.append(dialog);
  dialog.showModal();
  field.value = "";
  indexLink.href = launcher.href;
  field.focus();
  if (!data) {
    info.textContent = "正在加载索引…";
    try {
      const response = await fetch(new URL("search.json", base));
      if (!response.ok) throw Error();
      data = await response.json();
    } catch {
      info.textContent = "索引未能加载，请用下方链接查看全部内容。";
    }
  }
  showResults();
}
dialog.onclose = () => {
  if (!dialog.open) dialog.remove();
};
dialog.querySelector("button").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
dialog.onkeydown = (e) => {
  e.stopPropagation();
  if (e.key === "Escape") {
    e.preventDefault();
    dialog.close();
  }
  if (e.target !== field) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    highlight(selected + (e.key === "ArrowDown" ? 1 : -1));
  }
  if (e.key === "Enter" && !e.isComposing) list.children[selected]?.click();
};
field.oninput = showResults;
launcher.onclick = (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  openFinder();
};
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openFinder();
  }
});
const toc = [...document.querySelectorAll(".post-layout aside nav a")];
const headings = toc.map((a) => document.querySelector(a.hash));
if (headings.length) {
  const outline = document.querySelector(".outline");
  const narrow = matchMedia("(max-width: 900px)");
  function adaptOutline() {
    outline.open = !narrow.matches;
  }
  narrow.addEventListener("change", adaptOutline);
  adaptOutline();
  for (const link of toc)
    link.addEventListener("click", () => {
      if (narrow.matches) outline.open = false;
    });
  function update() {
    const atBottom =
      scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const i = atBottom
      ? headings.length - 1
      : headings.findLastIndex(
          (h) => h.getBoundingClientRect().top < innerHeight * 0.32,
        );
    toc.forEach((a, n) =>
      n === i
        ? a.setAttribute("aria-current", "location")
        : a.removeAttribute("aria-current"),
    );
  }
  addEventListener("scroll", update, { passive: true });
  update();
}
