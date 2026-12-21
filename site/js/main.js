import { ambient } from "./ambient.js";
const tint = ambient(document.querySelector("#field"));
const search = document.querySelector(".filters input");
const strip = document.querySelector(".thumbs");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let paused = motion.matches;
let onScreen = true;
let mounted, pending;
const stageControl = document.createElement("button");
stageControl.className = "playback";
function unmount() {
  clearTimeout(pending);
  mounted?.disconnect();
  mounted?.frame.remove();
  mounted = null;
  stageControl.remove();
}
function play() {
  unmount();
  if (!onScreen || indexed || document.hidden || dialog.open) return;
  const card = cards[current];
  const box = card.querySelector(".poster");
  card.append(stageControl);
  stageControl.title = paused ? "播放动态演示" : "停止动态演示";
  stageControl.textContent = paused ? "▶  播放演示" : "加载中";
  stageControl.setAttribute("aria-label", paused ? "播放演示" : "停止演示");
  stageControl.classList.toggle("playing", !paused);
  if (paused) return;
  pending = setTimeout(() => {
    const frame = document.createElement("iframe");
    frame.allow = "camera 'none'; microphone 'none'; autoplay 'none'";
    frame.title = card.querySelector("h2").textContent.trim() + " 动态演示";
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    frame.src = card.dataset.source;
    frame.addEventListener("load", () => {
      if (frame !== mounted?.frame) return;
      frame.classList.add("ready");
      stageControl.textContent = "LIVE";
    });
    const fit = () => {
      const width = Math.max(
        box.clientWidth,
        box.clientWidth < 600 ? 440 : 1000,
      );
      const scale = box.clientWidth / width;
      frame.width = width;
      frame.height = Math.ceil(box.clientHeight / scale);
      frame.style.transform = "scale(" + scale + ")";
    };
    const observer = new ResizeObserver(fit);
    mounted = { frame, disconnect: () => observer.disconnect() };
    fit();
    box.append(frame);
    observer.observe(box);
  }, 180);
}
stageControl.onclick = () => {
  paused = !paused;
  play();
  stageControl.focus({ preventScroll: true });
};
motion.onchange = () => {
  paused = motion.matches;
  play();
};
function centerThumb() {
  if (indexed) return;
  const target = thumbs[current];
  strip.scrollTo({
    left: target.offsetLeft + (target.offsetWidth - strip.clientWidth) / 2,
    behavior: motion.matches ? "instant" : "smooth",
  });
}
window.addEventListener("resize", centerThumb);
const searchText = new WeakMap();
function keywords(card) {
  if (!searchText.has(card)) {
    const details = card
      .querySelector("template")
      .content.querySelector(".copy");
    searchText.set(
      card,
      [
        card.dataset.slug,
        card.querySelector(".caption").textContent,
        details.textContent,
      ]
        .join(" ")
        .toLowerCase(),
    );
  }
  return searchText.get(card);
}
function filter() {
  const term = search.value.toLowerCase().trim();
  let matches = 0;
  cards.forEach((card) => {
    card.hidden = indexed && !keywords(card).includes(term);
    if (!card.hidden) matches++;
  });
  document.querySelector(".filters small").textContent = String(
    matches,
  ).padStart(2, "0");
  document.querySelector(".empty").hidden = !!matches;
}
search.oninput = filter;
document.querySelector(".empty button").onclick = () => {
  search.value = "";
  filter();
  search.focus();
};
const works = document.querySelector(".works");
const cards = [...works.querySelectorAll("article")];
const thumbs = [...document.querySelectorAll(".thumbs button")];
thumbs.forEach((button) => (button.title = button.getAttribute("aria-label")));
const dialog = document.querySelector("dialog[aria-label=作品信息]");
const content = document.querySelector("#content");
const grid = document.querySelector("#grid");
const gallery = document.querySelector("#gallery");
let current = 0;
let indexed = false;

function select(index, updateURL = true) {
  const n = cards.length;
  current = (index + n) % n;
  cards.forEach((card, i) => {
    let offset = (i - current + n) % n;
    if (offset > n / 2) offset -= n;
    card.dataset.pos = offset;
    card.style.setProperty("--side", Math.sign(offset));
    card.inert = !indexed && Math.abs(offset) > 1;
    // Keep one extra poster on each side ready for the next transition.
    card.hidden = indexed ? card.hidden : Math.abs(offset) > 2;
    const link = card.querySelector(".poster");
    link.setAttribute(
      "aria-label",
      (indexed || offset ? "展示" : "进入体验") +
        " · " +
        card.querySelector("h2").textContent.trim(),
    );
    link.tabIndex = indexed || !offset ? 0 : -1;
    thumbs[i].setAttribute("aria-current", i === current);
  });
  document.querySelector(".count span").textContent = String(
    current + 1,
  ).padStart(2, "0");
  document
    .querySelector(".count")
    .style.setProperty("--progress", (current + 1) / n);
  tint(cards[current].dataset.tint);
  centerThumb();
  play();
  if (updateURL)
    history.replaceState(null, "", "#work-" + cards[current].dataset.slug);
}
function view(isGrid, index = current, updateURL = true) {
  const returnToStage =
    indexed && !isGrid && works.contains(document.activeElement);
  indexed = isGrid;
  document.body.classList.toggle("indexed", indexed);
  grid.setAttribute("aria-pressed", indexed);
  gallery.setAttribute("aria-pressed", !indexed);
  filter();
  select(index, updateURL);
  window.scrollTo(0, 0);
  if (returnToStage)
    cards[current].querySelector(".poster").focus({ preventScroll: true });
}
function restore() {
  if (location.hash === "#top") {
    view(false, current);
    return;
  }

  const i = cards.findIndex(
    (card) => location.hash === "#work-" + card.dataset.slug,
  );
  view(location.hash === "#works", Math.max(i, 0), false);
  if (location.hash === "#about" || location.hash === "#stack")
    show(document.querySelector("#bio"));
}
grid.onclick = () => {
  view(true, current, false);
  history.replaceState(null, "", "#works");
};
gallery.onclick = () => {
  if (indexed) view(false);
};
thumbs.forEach(
  (button, i) =>
    (button.onclick = () => {
      if (i !== current) select(i);
    }),
);
document
  .querySelectorAll(".arrows button")
  .forEach(
    (button, i) => (button.onclick = () => select(current + (i ? 1 : -1))),
  );
document.addEventListener("keydown", (e) => {
  if (
    !onScreen ||
    indexed ||
    document.querySelector("dialog[open]") ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return;
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  e.preventDefault();
  const focus = works.contains(document.activeElement);
  select(current + (e.key === "ArrowRight" ? 1 : -1));
  if (focus)
    cards[current].querySelector(".poster").focus({ preventScroll: true });
});

let start = null;
let dragged = false;
works.addEventListener("pointerdown", (e) => {
  dragged = false;
  if (indexed || !e.isPrimary || e.button !== 0 || !e.target.closest(".poster"))
    return;
  start = e.clientX;
});
works.addEventListener("pointermove", (e) => {
  if (start === null || !e.isPrimary) return;
  const dx = e.clientX - start;
  if (Math.abs(dx) < 7 && !dragged) return;
  if (!dragged) works.setPointerCapture(e.pointerId);
  dragged = true;
  works.classList.add("dragging");
  works.style.setProperty(
    "--drag",
    Math.sign(dx) * Math.min(150, Math.abs(dx) * 0.65) + "px",
  );
});
function finish(e) {
  if (start === null || !e.isPrimary) return;
  const dx = e.clientX - start;
  works.classList.remove("dragging");
  works.style.removeProperty("--drag");
  if (e.type === "pointerup" && dragged && Math.abs(dx) > 35)
    select(current - Math.sign(dx));
  start = null;
}
window.addEventListener("pointerup", finish);
window.addEventListener("pointercancel", finish);
cards.forEach((card, i) => {
  card.querySelector(".poster").onclick = (e) => {
    if (dragged && e.detail) {
      e.preventDefault();
      return;
    }
    if (indexed && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      view(false, i);
      return;
    }
    if (!indexed && i !== current) {
      e.preventDefault();
      select(i);
    }
  };
  card.querySelector(".info").onclick = () =>
    show(card.querySelector("template"));
});

let observer;
function stopPreview() {
  observer?.disconnect();
  content.querySelector("iframe")?.remove();
  const button = content.querySelector(".preview button");
  if (button) button.textContent = "实时预览";
}
function show(template) {
  unmount();
  stopPreview();
  content.replaceChildren(template.content.cloneNode(true));
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const box = content.querySelector(".preview");
  if (!box) return;
  box.querySelector("button").onclick = (e) => {
    if (box.querySelector("iframe")) return stopPreview();
    const frame = document.createElement("iframe");
    frame.src = box.dataset.demo;
    frame.title = "实时预览";
    frame.tabIndex = -1;
    frame.allow = "camera 'none'; microphone 'none'; autoplay 'none'";
    box.append(frame);
    observer = new ResizeObserver(
      () => (frame.style.transform = "scale(" + box.clientWidth / 1440 + ")"),
    );
    observer.observe(box);
    e.currentTarget.textContent = "关闭预览";
  };
}
document.querySelector("#about").onclick = () =>
  show(document.querySelector("#bio"));
dialog.onclose = () => {
  stopPreview();
  play();
};
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopPreview();
  play();
});
window.addEventListener("hashchange", restore);
restore();

new IntersectionObserver(([entry]) => {
  if (onScreen === entry.isIntersecting) return;
  onScreen = entry.isIntersecting;
  play();
}).observe(works);
