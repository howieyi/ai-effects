// Seven sequences of sixteen original AppKit frames. Screen coordinates use the feet as the anchor.
const $ = (selector) => document.querySelector(selector);
const stage = $(".desk"),
  cat = $("#cat"),
  toy = $("#toy"),
  hint = $("#hint"),
  ctx = $("canvas").getContext("2d");
const preview = new URLSearchParams(location.search).has("preview");
document.body.classList.toggle("preview", preview);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const atlas = new Image();
atlas.src = "poses.png";
await atlas.decode();
let w,
  h,
  size,
  x,
  y,
  mode,
  from,
  goal,
  start,
  drag,
  loop,
  chase,
  muted = true,
  last = 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sounds = Object.fromEntries(
  ["pet", "lift", "catch"].map((name) => [
    name,
    new Audio("sounds/" + name + ".wav"),
  ]),
);
function play(name) {
  if (muted || preview) return;
  const audio = sounds[name];
  audio.currentTime = 0;
  audio.play().catch(() => {});
}
function bounds(px, py) {
  return [
    clamp(px, size / 2, w - size / 2),
    clamp(py, size * 0.71, h - size * 0.09),
  ];
}
function enter(next, target = [x, y]) {
  mode = next;
  from = [x, y];
  goal = bounds(...target);
  start = performance.now();
  chase = null;
  toy.style.display = next === "jump" ? "block" : "none";
  toy.style.left = goal[0] - size * 0.1 + "px";
  toy.style.top = goal[1] - size * 0.36 + "px";
  if (["pet", "lift", "catch"].includes(next)) play(next);
  const tip = {
    pet: "摸到了，补丁在呼噜。",
    sleep: "嘘，它在打盹。点它一下就会醒。",
    jump: "起跳了！现在移开指针，看看它能不能抓到。",
    miss: "扑空了。再来一次，起跳后先别移动指针。",
    catch: "抓到了！它叼的是玩具箭头。",
    walk: "看它的脚掌怎样轮流落地。",
    lift: "松开手，补丁就会停在这里。",
    idle: "点击猫脸摸头，拖动换位置，点空白处让它跳过去。",
  };
  hint.textContent = tip[next];
  for (const btn of document.querySelectorAll("[data-mode]"))
    btn.setAttribute("aria-pressed", btn.dataset.mode === next);
  draw(0);
}
function resize() {
  w = stage.clientWidth;
  h = stage.clientHeight;
  size = Math.min(w * 0.78, h * 0.66, 600);
  cat.style.width = size + "px";
  $(".sky").style.top =
    Math.max(h * 0.13, h * 0.77 - size * 0.72 - $(".sky").offsetHeight - 18) +
    "px";
  x = w * 0.5;
  y = h * 0.77;
  drag = null;
  enter(preview ? "catch" : "idle");
}
function draw(t) {
  let row = {
    idle: 0,
    pet: 1,
    catch: 2,
    sleep: 3,
    miss: 0,
    lift: 4,
    walk: 5,
    jump: 6,
  }[mode];
  let f = Math.floor((t / 2.4) * 16) % 16;
  const direction = goal[0] < from[0] ? -1 : 1;
  if (mode === "walk") {
    const dist = Math.abs(goal[0] - from[0]);
    const u = reduced.matches
      ? 1
      : Math.min(1, t / Math.max(0.55, dist / ((74 * size) / 240)));
    x = from[0] + (goal[0] - from[0]) * u;
    f = Math.floor(((dist * u) / ((52 * size) / 240)) * 16) % 16;
    if (u === 1) return enter("idle");
  }
  if (mode === "jump") {
    const u = reduced.matches ? 1 : clamp((t - 0.24) / 0.67, 0, 1);
    const clearance = Math.min(
      size * 0.22,
      Math.min(from[1], goal[1]) - size * 0.7,
    );
    const peak = Math.min(from[1], goal[1]) - clearance;
    const a = Math.sqrt(from[1] - peak),
      b = Math.sqrt(goal[1] - peak);
    x = from[0] + (goal[0] - from[0]) * u;
    y = peak + Math.pow(a - (a + b) * u, 2);
    f = Math.floor(15 * u);
    if (u === 1)
      return enter(
        chase && chase.distance >= (74 * size) / 240 ? "miss" : "catch",
      );
  }
  if (!preview && ["pet", "catch", "miss"].includes(mode) && t > 2.4)
    return enter("idle");
  if (reduced.matches) f = 0;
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
  cat.style.transform =
    "translate(" +
    (x - size / 2) +
    "px," +
    (y - (size * 177) / 240) +
    "px) scaleX(" +
    (row >= 5 ? direction : 1) +
    ")";
}
function action(name) {
  const side = x > w * 0.48 ? 0.29 : 0.71;
  enter(
    name,
    name === "walk"
      ? [w * side, y]
      : name === "jump"
        ? [w * side, h * 0.77]
        : [x, y],
  );
}
function tick(now) {
  if (now - last >= 40) {
    last = now;
    const t = Math.max(0, (now - start) / 1000);
    if (preview && !reduced.matches && mode !== "walk" && t > 1.85) {
      action({ catch: "pet", pet: "walk", idle: "jump" }[mode] || "jump");
    } else draw(t);
  }
  loop = requestAnimationFrame(tick);
}
function sync() {
  cancelAnimationFrame(loop);
  if (!document.hidden) loop = requestAnimationFrame(tick);
}
resize();
new ResizeObserver(resize).observe(stage);
document.addEventListener("visibilitychange", sync);
sync();
if (!preview) {
  for (const button of document.querySelectorAll("[data-mode]"))
    button.onclick = () => action(button.dataset.mode);
  $("#sound").onclick = () => {
    muted = !muted;
    $("#sound").textContent = muted ? "声音关" : "声音开";
    $("#sound").setAttribute("aria-pressed", !muted);
    if (muted) Object.values(sounds).forEach((sound) => sound.pause());
    else play("catch");
  };
  stage.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const box = cat.getBoundingClientRect();
    const cx = Math.floor(((e.clientX - box.x) * 360) / box.width);
    const cy = Math.floor(((e.clientY - box.y) * 285) / box.height);
    const ink =
      e.target === cat &&
      ctx.getImageData(
        (mode === "walk" || mode === "jump") && goal[0] < from[0]
          ? 359 - cx
          : cx,
        cy,
        1,
        1,
      ).data[3] > 30;
    if (ink) {
      drag = { x: e.clientX, y: e.clientY, fromX: x, fromY: y };
      cat.setPointerCapture(e.pointerId);
      enter("idle");
    } else {
      const rect = stage.getBoundingClientRect();
      enter("jump", [
        e.clientX - rect.left,
        e.clientY - rect.top + size * 0.32,
      ]);
      if (mode === "jump") chase = { x: e.clientX, y: e.clientY, distance: 0 };
    }
  };
  stage.onpointermove = (e) => {
    if (!chase || !e.isPrimary) return;
    const dx = e.clientX - chase.x,
      dy = e.clientY - chase.y;
    chase.distance = Math.hypot(dx, dy);
    toy.style.left = goal[0] - size * 0.1 + dx + "px";
    toy.style.top = goal[1] - size * 0.36 + dy + "px";
  };
  cat.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (mode !== "lift" && Math.hypot(dx, dy) < 4) return;
    if (mode !== "lift") enter("lift");
    [x, y] = bounds(drag.fromX + dx, drag.fromY + dy);
  };
  cat.onpointerup = (e) => {
    if (drag && e.isPrimary) {
      drag = null;
      enter(mode === "lift" ? "idle" : "pet");
    }
  };
  cat.onlostpointercapture = () => {
    if (drag) {
      drag = null;
      enter("idle");
    }
  };
  cat.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      enter("pet");
    }
    const delta = {
      ArrowLeft: [-32, 0],
      ArrowRight: [32, 0],
      ArrowUp: [0, -32],
      ArrowDown: [0, 32],
    }[e.key];
    if (delta) {
      e.preventDefault();
      enter("jump", [x + delta[0], y + delta[1]]);
    }
  };
  const guide = $("dialog");
  $("#guide").onclick = () => guide.showModal();
  if (location.hash === "#mac") guide.showModal();
}
