// Flowing contour lines are drawn at a lower rate than the live WebGL scene.
export function ambient(canvas) {
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let w,
    h,
    hue,
    mouse = 0,
    last = 0,
    request;
  function resize() {
    w = canvas.width = innerWidth;
    h = canvas.height = innerHeight;
    draw(0);
  }
  function draw(t) {
    cancelAnimationFrame(request);
    if (!reduced.matches && !document.hidden)
      request = requestAnimationFrame(draw);
    if (t && t - last < 55) return;
    last = t;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = hue;
    ctx.lineWidth = 0.8;
    const phase = t * 0.00035;
    for (let i = 0; i < 42; i++) {
      ctx.beginPath();
      ctx.globalAlpha = 0.07 + 0.24 * Math.pow(Math.sin(i * 0.077), 2);
      for (let x = 0; x <= w + 10; x += 10) {
        const u = x / w;
        const y =
          0.59 +
          0.14 * Math.sin(phase + u * 7 + i * 0.039) +
          0.08 * Math.sin(2 * phase + u * 10 - i * 0.07) +
          0.003 * i +
          mouse * (u - 0.5);
        ctx.lineTo(x, y * h);
      }
      ctx.stroke();
    }
  }
  window.addEventListener("pointermove", (e) => {
    mouse = (e.clientY / h - 0.5) * 0.32;
  });
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => draw(0));
  reduced.onchange = () => draw(0);
  resize();
  return (color) => {
    hue = color;
    document.documentElement.style.setProperty("--tint", color);
    if (reduced.matches) draw(0);
  };
}
