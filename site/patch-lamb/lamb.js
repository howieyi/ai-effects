const $ = (s) => document.querySelector(s);
const desk = $(".desk"),
  pet = $("#lamb"),
  ctx = $("canvas").getContext("2d");
const preview = new URLSearchParams(location.search).has("preview");
document.body.classList.toggle("preview", preview);
const atlas = new Image();
atlas.src = "poses.png";
await atlas.decode();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const rows = ["idle", "pet", "feed", "sleep", "lift", "walk"];
const hints = [
  "摸摸小羊，拖动换位置，点窗台让它走过去。",
  "棉花眯起眼睛，喜欢这样摸头。",
  "三叶草开饭啦！",
  "轻一点，它睡着了。",
  "松手把棉花放下。",
  "盯住一只蹄子，看看它落在哪里。",
];
let x,
  y,
  size,
  start,
  from,
  to,
  mode,
  drag,
  muted = true,
  phase = 0;
const sounds = {
  pet: new Audio("sounds/pet.wav"),
  feed: new Audio("sounds/catch.wav"),
  lift: new Audio("sounds/lift.wav"),
};
const clampX = (n) =>
  Math.max(size / 2, Math.min(desk.clientWidth - size / 2, n));
function enter(name, goal = x) {
  mode = name;
  start = performance.now();
  from = x;
  to = clampX(goal);
  $("#hint").textContent = hints[rows.indexOf(mode)];
  for (const button of document.querySelectorAll("[data-mode]"))
    button.setAttribute("aria-pressed", button.dataset.mode === mode);
  if (!preview && !muted && sounds[name]) {
    sounds[name].currentTime = 0;
    sounds[name].play().catch(() => {});
  }
}
function resize() {
  size = Math.min(desk.clientWidth * 0.75, desk.clientHeight * 0.62, 540);
  pet.style.width = size + "px";
  x = desk.clientWidth / 2;
  y = desk.clientHeight * 0.77;
  drag = null;
  enter(preview ? "feed" : "idle");
}
resize();
new ResizeObserver(resize).observe(desk);
function draw(now) {
  const t = Math.max(0, (now - start) / 1000);
  let f = Math.floor((t / 2.4) * 16) % 16;
  if (mode === "walk") {
    const distance = Math.min(Math.abs(to - from), (t * 74 * size) / 240);
    x = reduced.matches ? to : from + Math.sign(to - from) * distance;
    f = Math.floor(((distance * 240) / size / 52) * 16) % 16;
    if (Math.abs(to - x) < 0.01) enter("idle");
  } else if (preview && t > 2.4) {
    const next = ["walk", "sleep", "walk", "pet", "feed"][phase++ % 5];
    enter(next, (x >= desk.clientWidth / 2 ? 0.28 : 0.72) * desk.clientWidth);
  } else if (!preview && ["pet", "feed"].includes(mode) && t > 2.4)
    enter("idle");
  if (reduced.matches) f = 0;
  const row = rows.indexOf(mode);
  ctx.clearRect(0, 0, 360, 285);
  ctx.drawImage(
    atlas,
    (f % 8) * 360,
    (row * 2 + Math.floor(f / 8)) * 285,
    360,
    285,
    0,
    0,
    360,
    285,
  );
  pet.style.transform = `translate(${x - size / 2}px,${y - (size * 177) / 240}px) scaleX(${mode === "walk" && to < from ? -1 : 1})`;
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
if (!preview) {
  for (const btn of document.querySelectorAll("[data-mode]"))
    btn.onclick = () =>
      enter(
        btn.dataset.mode,
        (x >= desk.clientWidth / 2 ? 0.26 : 0.74) * desk.clientWidth,
      );
  desk.onclick = (e) => {
    if (!pet.contains(e.target))
      enter("walk", e.clientX - desk.getBoundingClientRect().left);
  };
  pet.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    pet.setPointerCapture(e.pointerId);
    enter("idle");
    drag = { x: e.clientX, y: e.clientY, left: x, top: y };
  };
  pet.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (mode !== "lift" && Math.hypot(dx, dy) < 4) return;
    if (mode !== "lift") enter("lift");
    x = clampX(drag.left + dx);
    y = Math.min(
      desk.clientHeight - size * 0.06,
      Math.max(size * 0.74, drag.top + dy),
    );
  };
  pet.onpointerup = (e) => {
    if (drag && e.isPrimary) {
      drag = null;
      enter(mode === "lift" ? "idle" : "pet");
    }
  };
  pet.onlostpointercapture = () => {
    if (drag) {
      drag = null;
      enter("idle");
    }
  };
  pet.onkeydown = (e) => {
    if (["Enter", " "].includes(e.key)) {
      e.preventDefault();
      enter("pet");
    }
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      enter("walk", x + (e.key === "ArrowLeft" ? -55 : 55));
    }
  };
  $("#sound").onclick = () => {
    muted = !muted;
    $("#sound").textContent = muted ? "声音关" : "声音开";
    $("#sound").setAttribute("aria-pressed", !muted);
    if (muted) for (const sound of Object.values(sounds)) sound.pause();
    else enter("pet");
  };
  $("#guide").onclick = () => $("dialog").showModal();
  if (location.hash === "#mac") $("dialog").showModal();
}
