// A moving bundle of filaments. Each strand winds around a closed 3D curve.
const canvas = document.querySelector("#sculpture");
const ctx = canvas.getContext("2d");
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let running = !reduced.matches,
  visible = true,
  last = 0,
  time = 0,
  raf,
  width,
  height,
  scale,
  yaw = 0,
  pitch = 0,
  drag;
const pause = document.querySelector("#motion");
let seed = 1729;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const dust = Array.from({ length: 630 }, () => [
  random(),
  random(),
  random(),
  random(),
]);
const threads = Array.from({ length: 116 }, (_, i) => ({
  phase: (tau * i) / 116,
  radius: 0.18 + 0.28 * Math.sqrt(random()) + (i % 11 === 0 ? 0.16 : 0),
  thin: random(),
  speed: random(),
  offset: random(),
}));
const forms = [
  { name: "环面结", turns: 2, loops: 3, rise: 0.9 },
  { name: "五叶结", turns: 2, loops: 5, rise: 0.68 },
  { name: "扭转环", turns: 1, loops: 2, rise: 1.35 },
];
let form = 0;
function switchForm(direction) {
  form = (form + direction + forms.length) % forms.length;
  yaw = pitch = 0;
  document.querySelector("#form-name").textContent =
    "0" + (form + 1) + " / " + forms[form].name;
  canvas.setAttribute("aria-label", forms[form].name + "，用方向键或拖动旋转");
  paint();
}
document.querySelector("#form-prev").onclick = () => switchForm(-1);
document.querySelector("#form-next").onclick = () => switchForm(1);
const N = 264;
const points = new Float32Array((N + 1) * 3);
const projected = new Float32Array(threads.length * points.length);
function paint() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = "lighter";
  for (const [x, y, s, r] of dust) {
    ctx.fillStyle = r > 0.7 ? "#ff7935" : "#77baff";
    ctx.globalAlpha = (0.23 + 0.17 * sin(x * 70 + time * r)) * s;
    ctx.fillRect(
      x * width,
      (y * height + time * 4 * s) % height,
      1.8 * s + 0.4,
      1.8 * s + 0.4,
    );
  }
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity,
    cursor = 0;
  const ry = yaw + 0.18 * sin(time * 0.38),
    rx = pitch + 0.63 + 0.11 * cos(time * 0.32);
  const cy = cos(ry),
    sy = sin(ry),
    cx = cos(rx),
    sx = sin(rx);
  const twist = time * 0.23;
  const { turns, loops, rise } = forms[form];
  for (let i = 0; i <= N; i++) {
    const t = (i * tau) / N;
    // Each pair of coprime frequencies traces one closed curve.
    const a = turns * t + 0.37,
      b = loops * t + twist;
    const radius = 1.69 + 0.77 * cos(b);
    points[3 * i] = radius * cos(a);
    points[3 * i + 1] = radius * sin(a);
    points[3 * i + 2] = rise * sin(b);
  }
  for (const f of threads) {
    const { phase, radius, thin, speed, offset } = f;

    for (let i = 0; i <= N; i++) {
      const t = (i * tau) / N;
      const a = t * turns + 0.37,
        b = t * loops + twist,
        angle = phase + t * 5 + time * 0.42 + 0.5 * sin(t * 3 + time * 0.3);
      const rad =
        radius * (0.77 + 0.26 * sin(3 * t + time * 0.48 + phase * 0.35));
      const dr = rad * cos(angle);
      const x = points[3 * i] + dr * cos(a),
        y = points[3 * i + 1] + dr * sin(a),
        z = points[3 * i + 2] + rad * sin(angle);
      const X = x * cy + z * sy,
        Z = z * cy - x * sy;
      const Y = y * cx - Z * sx,
        depth = y * sx + Z * cx;
      const p = 8 / (8 - depth * 0.78);
      const px = (X * 0.94 + Y * 0.34) * p * 1.15,
        py = (Y * 0.94 - X * 0.34) * p;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
      projected[cursor++] = px;
      projected[cursor++] = py;
      projected[cursor++] = depth;
    }
  }
  // Reframe the moving projection, including extreme user-selected rotations.
  const zoom = Math.min(
    (width * 0.88) / (right - left),
    (height * 0.79) / (bottom - top),
  );
  ctx.translate(
    width * 0.5 - (zoom * (left + right)) / 2,
    height * 0.455 - (zoom * (top + bottom)) / 2,
  );
  cursor = 0;
  for (const { thin, phase, offset, speed } of threads) {
    const bright = thin > 0.89;
    ctx.lineWidth = bright ? 1.25 : 0.72;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = (i * tau) / N,
        a = turns * t + 0.37,
        b = loops * t + twist;
      const px = projected[cursor++] * zoom,
        py = projected[cursor++] * zoom,
        depth = projected[cursor++];
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      if (i % 8 === 0 && i) {
        const heat = sin(b + 0.6 + phase * 0.2) * 0.58 + cos(a - 0.5) * 0.42;
        const light = Math.min(1, Math.max(0.09, 0.61 + depth * 0.2));
        ctx.globalAlpha = light * (bright ? 0.96 : 0.26 + thin * 0.46);
        ctx.strokeStyle =
          heat > 0.46
            ? bright
              ? "#ffad58"
              : "#ff5514"
            : heat > 0.3
              ? "#c6785c"
              : heat < -0.35
                ? bright
                  ? "#72cbff"
                  : "#2175ef"
                : bright
                  ? "#addaff"
                  : "#5281cf";
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px, py);
      }
      if ((i + Math.floor(time * (8 + speed * 12) + offset * 120)) % 67 === 0) {
        ctx.fillStyle = sin(b + 0.6) > 0.55 ? "#ffb675" : "#a5dcff";
        ctx.globalAlpha = 0.68;
        const size = 0.8 + 1.7 * thin;
        ctx.fillRect(px, py, size, size);
      }
    }
  }
  ctx.globalAlpha = 1;
}
function loop(now) {
  cancelAnimationFrame(raf);
  if (!visible || !running || document.hidden) return;
  if (now - last >= 32) {
    time += Math.min(64, now - last) / 1000;
    paint();
    last = now;
  }
  raf = requestAnimationFrame(loop);
}
function toggle() {
  pause.setAttribute("aria-label", running ? "暂停动画" : "播放动画");
  pause.dataset.playing = running;
  loop(performance.now());
}
pause.onclick = () => {
  running = !running;
  toggle();
};
reduced.onchange = () => {
  running = !reduced.matches;
  toggle();
};
new ResizeObserver(() => {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  scale = Math.min(devicePixelRatio, 1.8);
  canvas.width = width * scale;
  canvas.height = height * scale;
  paint();
}).observe(canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  loop(performance.now());
}).observe(canvas);
document.addEventListener("visibilitychange", toggle);
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, yaw, pitch];
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  yaw = drag[2] + (e.clientX - drag[0]) * 0.01;
  pitch = drag[3] + (e.clientY - drag[1]) * 0.01;
  paint();
};
canvas.onlostpointercapture = () => (drag = null);
canvas.onkeydown = (e) => {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
    return;
  e.preventDefault();
  if (e.key === "ArrowLeft" || e.key === "ArrowRight")
    yaw += e.key === "ArrowLeft" ? -0.15 : 0.15;
  else pitch += e.key === "ArrowUp" ? -0.15 : 0.15;
  paint();
};
toggle();
