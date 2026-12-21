const root = document.querySelector("[data-course]");
const slug = root.dataset.lesson;
const links = [...root.querySelectorAll("[data-unit]")];
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
const saved =
  root.dataset.course === "agent" ? "kim.agent.v1" : "kim.course.v1";
let state = { done: [] };
try {
  const stored = JSON.parse(localStorage.getItem(saved));
  if (Array.isArray(stored?.done)) state = stored;
} catch {}
const completed = new Set(
  state.done.filter((id) => links.some((a) => a.dataset.unit === id)),
);
function save() {
  try {
    localStorage.setItem(
      saved,
      JSON.stringify({
        last: slug || state.last,
        done: [...completed],
        visited: Date.now(),
      }),
    );
  } catch {}
}
function progress() {
  for (const a of links) {
    const done = completed.has(a.dataset.unit);
    a.classList.toggle("finished", done);
    if (done) a.setAttribute("aria-label", a.textContent + "，已学完");
    else a.removeAttribute("aria-label");
  }
  for (const card of root.querySelectorAll(".chapter")) {
    const done = card.querySelectorAll(".finished").length;
    const total = card.querySelectorAll("[data-unit]").length;
    card.querySelector("[data-chapter-progress]").textContent =
      done === total ? "已学完" : done ? done + " / " + total + " 已学" : "";
  }
  document.querySelector("[data-progress]").textContent =
    completed.size + " / " + links.length;
  document.querySelector("progress").value = completed.size;
}
progress();
if (slug) {
  const menu = root.querySelector("[data-menu]");
  const nav = root.querySelector("#lesson-menu");
  const small = matchMedia("(max-width: 840px)");
  const active = nav.querySelector("[aria-current]");
  function showNav(open) {
    menu.hidden = !small.matches;
    nav.hidden = small.matches && !open;
    menu.setAttribute("aria-expanded", String(!nav.hidden));
    menu.textContent = open ? "收起" : "目录";
    if (small.matches && open) {
      active.closest("details").open = true;
      nav.scrollTop +=
        active.getBoundingClientRect().top -
        nav.getBoundingClientRect().top -
        nav.clientHeight / 2;
    }
  }
  menu.onclick = () => showNav(nav.hidden);
  small.onchange = () => showNav(false);
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && small.matches && !nav.hidden) {
      showNav(false);
      menu.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (small.matches && !nav.hidden && !event.target.closest("aside"))
      showNav(false);
  });
  showNav(false);
  const finish = document.querySelector("[data-complete]");
  const refresh = () => {
    const done = completed.has(slug);
    finish.setAttribute("aria-pressed", done);
    finish.textContent = done ? "✓ 已学完 · 撤销" : "标记为已学完";
    progress();
  };
  finish.onclick = () => {
    if (completed.has(slug)) completed.delete(slug);
    else completed.add(slug);
    refresh();
    save();
  };
  refresh();
  save();
} else {
  const start = document.querySelector("[data-start]");
  const next =
    links.find(
      (a) => a.dataset.unit === state.last && !completed.has(state.last),
    ) || links.find((a) => !completed.has(a.dataset.unit));
  if (state.last || completed.size) {
    start.href = (next || links[0]).href;
    start.textContent = next ? "继续学习 →" : "从头复习 →";
  }
  const search = document.querySelector("[data-search]");
  const empty = document.querySelector("[data-empty]");
  const cards = document.querySelectorAll(".chapter");
  const cases = document.querySelector(".examples");
  const countLabel = root.querySelector("[data-match-count]");
  const original = countLabel.textContent;
  function filter() {
    const term = search.value.trim().toLowerCase();
    let count = 0;
    for (const card of cards) {
      let matches = 0;
      const chapterMatch = card
        .querySelector("h3")
        .textContent.toLowerCase()
        .includes(term);
      for (const a of card.querySelectorAll("[data-unit]")) {
        a.hidden =
          !chapterMatch &&
          !(a.textContent + a.dataset.keywords).toLowerCase().includes(term);
        if (!a.hidden) matches++;
      }
      card.hidden = matches === 0;
      count += matches;
    }
    countLabel.textContent = term ? "找到 " + count + " 节" : original;
    empty.hidden = count > 0;
    cases.hidden = !!term;
  }
  root.querySelector("[data-clear-search]").onclick = () => {
    search.value = "";
    filter();
    search.focus();
  };
  search.oninput = filter;
  filter();
}
// Only run an animation while its diagram is on screen.
const lab = document.querySelector("[data-lab]");
if (lab) {
  const unit = lab.dataset.lab;
  const draw =
    unit === "orbit"
      ? orbit
      : (await import("./labs/" + lab.dataset.module + ".js")).default[unit]
          .draw;
  const slider = lab.querySelector("input");
  const animation = lab.querySelector("svg");
  const play = lab.querySelector("[data-play]");
  const speed = lab.querySelector("[data-speed]");
  const measure = lab.querySelector("[data-measure]");
  const value = lab.querySelector("output");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let running = !reduced.matches,
    visible = false,
    elapsed = 0,
    last = 0,
    request;
  function render() {
    const [readout, markup] = draw(slider.valueAsNumber, elapsed);
    animation.innerHTML = markup;
    if (measure && measure.textContent !== readout)
      measure.textContent = readout;
    value.textContent = slider.value + slider.dataset.suffix;
    slider.setAttribute("aria-valuetext", value.textContent);
  }
  function loop(now) {
    if (now - last >= 40) {
      elapsed += (Math.min(100, now - last) / 1000) * Number(speed?.value || 1);
      last = now;
      render();
    }
    request = requestAnimationFrame(loop);
  }
  function sync() {
    cancelAnimationFrame(request);
    play.textContent = running ? "暂停" : "播放";
    play.dataset.running = String(running);
    if (running && visible && !document.hidden) {
      last = performance.now();
      request = requestAnimationFrame(loop);
    }
  }
  play.onclick = () => {
    running = !running;
    sync();
  };
  const advance = lab.querySelector("[data-advance]");
  if (advance)
    advance.onclick = () => {
      running = false;
      elapsed += 0.5;
      sync();
      render();
    };
  slider.oninput = render;
  const zoom = lab.querySelector("[data-zoom]");
  if (zoom)
    zoom.onclick = () => {
      const large = lab.classList.toggle("enlarged");
      zoom.setAttribute("aria-pressed", large);
      zoom.textContent = large ? "还原" : "放大";
      const viewport = lab.querySelector(".viewport");
      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    };
  const reset = lab.querySelector("[data-reset]");
  if (reset)
    reset.onclick = () => {
      slider.value = slider.defaultValue;
      elapsed = 0;
      if (zoom?.getAttribute("aria-pressed") === "true") zoom.click();
      speed.value = 1;
      render();
    };
  reduced.onchange = () => {
    running = !reduced.matches;
    sync();
  };
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(lab);
  render();
  sync();
}

// The point travels at constant angular velocity. The curve shows the last
// six seconds of its vertical position, with the present at the left.
function orbit(period, time) {
  const phase = (time * 2 * Math.PI) / period + 0.75;
  const x = 119 + 85 * Math.cos(phase),
    y = 116 - 85 * Math.sin(phase);
  const path = Array.from({ length: 196 }, (_, i) =>
    [
      239 + i * 2,
      116 - 85 * Math.sin(phase - (((i * 6) / 195) * 2 * Math.PI) / period),
    ].join(","),
  ).join(" ");
  return [
    "",
    `
 <circle cx="119" cy="116" r="85" stroke="#6fdcff" stroke-width="2"/>
 <path d="M19 116H632M119 14V218M239 14V218" stroke="#a6d6ff55" stroke-width="1.5"/>
 <path d="M119 116L${x} ${y}" stroke="#70dfff" stroke-width="3"/>
 <path d="M${x} ${y}H239" stroke="#ffb87d" stroke-width="2" stroke-dasharray="5 5"/>
 <polyline points="${path}" stroke="#ff7138" stroke-width="4"/>
 <circle cx="119" cy="116" r="4" fill="#fff"/>
 <circle cx="${x}" cy="${y}" r="8" fill="#70dfff"/>
 <circle cx="239" cy="${y}" r="7" fill="#ff9156"/>
 <g font-size="16" fill="#aebed4" text-anchor="middle"><text x="119" y="244">匀速转动</text><text x="434" y="244">过去 6 秒的高度变化</text></g>`,
  ];
}
