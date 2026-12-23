const links = {
  works: "gallery.html#works",
  journal: "notes.html",
  about: "about.html",
  stack: "gallery.html#stack",
};
function legacy() {
  const key = location.hash.slice(1);
  if (key.startsWith("work-")) location.replace("gallery.html" + location.hash);
  else if (Object.hasOwn(links, key)) location.replace(links[key]);
}
legacy();
window.addEventListener("hashchange", legacy);
const search = document.querySelector(".library input");
const empty = document.querySelector(".empty");
const buttons = [...document.querySelectorAll(".categories button")];
const items = [...document.querySelectorAll(".tile, .entry")];
const searchable = new Map(
  items.map((item) => [
    item,
    (item.textContent + " " + item.dataset.keywords).toLowerCase(),
  ]),
);
const more = document.querySelector(".more");
const total = document.querySelector(".total");
const load = document.querySelector("[data-load]");
const layout = document.querySelector("[data-layout]");
const params = new URLSearchParams(location.search);
let selected =
  buttons.find((b) => b.textContent === params.get("group")) || buttons[0];
let limit = load
  ? Math.max(18, Math.min(items.length, Number(params.get("show")) || 18))
  : search
    ? Infinity
    : 6;
if (search) search.value = params.get("q") || "";
function filter() {
  const group = selected?.textContent || "全部";
  const query = search?.value.trim().toLowerCase() || "";
  buttons.forEach((b) => b.setAttribute("aria-pressed", b === selected));
  let count = 0;
  for (const item of items) {
    const text = searchable.get(item);
    const match =
      (group === "全部" || item.dataset.group === group) &&
      query.split(/\s+/).every((t) => text.includes(t));
    item.hidden = !match || count >= limit;
    if (match) count++;
  }
  if (total)
    total.textContent =
      (count > limit ? "已显示 " + limit + " / " : "共 ") +
      count +
      (load ? " 项" : " 篇");
  if (load) load.hidden = count <= limit;
  if (empty) empty.hidden = count > 0;
  if (more)
    more.href =
      {
        作品: "gallery.html#works",
        笔记: "notes.html",
        知识: "knowledge.html",
        "AI Agent": "agent.html",
      }[group] ||
      items.find((item) => item.dataset.group === group)?.dataset.list ||
      "archive.html";
  if (more)
    more.firstChild.textContent =
      ({
        作品: "进入动态展厅",
        笔记: "浏览创作笔记",
        知识: "查看科学课程",
        "AI Agent": "查看 Agent 课程",
      }[group] || "查看全部内容") + " ";
  if (search) {
    const url = new URL(location.href);
    for (const [k, v] of Object.entries({
      group: group === "全部" ? null : group,
      q: search.value.trim(),
      show: load && limit > 18 ? limit : null,
    })) {
      if (v) url.searchParams.set(k, v);
      else url.searchParams.delete(k);
    }
    history.replaceState(history.state, "", url);
  }
}
function change(button) {
  selected = button;
  if (load) limit = 18;
  filter();
}
buttons.forEach((b) => (b.onclick = () => change(b)));
if (search) {
  search.oninput = () => change(selected);
  document.querySelector("[data-clear]").onclick = () => {
    search.value = "";
    change(buttons[0]);
    search.focus();
  };
}
if (load)
  load.onclick = () => {
    const previous = limit;
    limit += 18;
    filter();
    items.filter((a) => !a.hidden)[previous]?.focus({ preventScroll: true });
  };
if (layout) {
  const setLayout = (compact) => {
    document.querySelector(".tiles").classList.toggle("compact", compact);
    layout.setAttribute("aria-pressed", compact);
    layout.textContent = compact ? "卡片视图" : "列表视图";
  };
  try {
    setLayout(localStorage.getItem("kim.archive") === "list");
  } catch {}
  layout.onclick = () => {
    const compact = layout.getAttribute("aria-pressed") !== "true";
    setLayout(compact);
    try {
      localStorage.setItem("kim.archive", compact ? "list" : "grid");
    } catch {}
  };
}
filter();

// Resolve saved lessons against this build. Only navigate to a current course link.
const primary = document.querySelector(".hero .primary");
if (primary) {
  function resume() {
    try {
      const tracks = [
        ["kim.agent.v1", "AI Agent"],
        ["kim.course.v1", "知识"],
      ]
        .map(([key, group]) => ({
          group,
          ...JSON.parse(localStorage.getItem(key)),
        }))
        .sort((a, b) => (b.visited || 0) - (a.visited || 0));
      for (const { group, last, done } of tracks) {
        if (!last || !Array.isArray(done)) continue;
        const link = items.find(
          (a) => a.dataset.unitId === last && a.dataset.group === group,
        );
        if (!link) continue;
        const next = done.includes(last)
          ? items
              .filter(
                (a) =>
                  a.dataset.group === group && !done.includes(a.dataset.unitId),
              )
              .sort(
                (a, b) =>
                  Number(a.dataset.sequence) - Number(b.dataset.sequence),
              )[0]
          : link;
        if (!next) continue;
        primary.href = next.href;
        primary.firstChild.textContent =
          group === "AI Agent" ? "继续学 Agent" : "继续学科学";
        primary.title = next.querySelector("h3").textContent.trim();
        primary.setAttribute(
          "aria-label",
          primary.firstChild.textContent + " · " + primary.title,
        );
        break;
      }
    } catch {}
  }
  window.addEventListener("pageshow", resume);
  resume();
}

// Use the actual lesson renderer for the focused card, with a static fallback.
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let active;
async function preview(card) {
  if (motion.matches || active === card || card.hidden) return;
  active?.stopPreview();
  active = card;
  let timer, svg;
  card.stopPreview = () => {
    clearInterval(timer);
    svg?.remove();
    if (active === card) active = null;
  };
  try {
    const labs = (await import("./labs/" + card.dataset.preview + ".js"))
      .default;
    if (active !== card) return;
    const lab = labs[card.dataset.unitId];
    const start = performance.now();
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 640 340");
    svg.setAttribute("aria-hidden", "true");
    card.querySelector(".media").append(svg);
    function draw() {
      const elapsed = (performance.now() - start) / 1000;
      if (elapsed > 8 || card.hidden || document.hidden || motion.matches)
        return card.stopPreview();
      svg.innerHTML = lab.draw(lab.control[4], elapsed)[1];
    }
    timer = setInterval(draw, 66);
    draw();
  } catch {
    card.stopPreview();
  }
}
for (const card of items.filter((item) => item.dataset.preview)) {
  card.onpointerenter = (e) => {
    if (e.pointerType === "mouse") preview(card);
  };
  card.onfocus = () => preview(card);
  card.onpointerleave = card.onblur = () => card.stopPreview?.();
}
