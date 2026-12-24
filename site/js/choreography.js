// Only the gallery's passive iframe imports this module. Full-screen demos keep
// their own controls, permissions and camera lifecycle.
export function choreograph(slug) {
  let timer, frame;
  const stop = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  };
  window.addEventListener("pagehide", stop, { once: true });

  function step() {
    switch (slug) {
      case "coaster": {
        const play = document.querySelector("#play");
        if (!play?.onclick || document.hidden) break;
        document.querySelector("#sound").click();
        play.click();
        const seek = document.querySelector("#seek");
        function replay() {
          if (!document.hidden && seek.valueAsNumber >= Number(seek.max) - 0.01) play.click();
          timer = setTimeout(replay, 500);
        }
        replay();
        return;
      }
      case "drinks":
        if (!document.querySelector("main canvas")) break;
        window.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowRight" }),
        );
        timer = setTimeout(step, 5200);
        return;
      case "koma": {
        const view = document.querySelector("#ui")?.dataset.view;
        if (!view || view === "loading") break;
        if (view === "home")
          document.querySelector('[data-tab="cast"]')?.click();
        else document.querySelector(".view-cast .arrow.next")?.click();
        timer = setTimeout(step, 2700);
        return;
      }
      case "pearl": {
        const scene = document.querySelector(".pearl");
        if (!scene) break;
        if (!new URLSearchParams(location.search).has("tour"))
          scene.querySelector(".tour-start")?.click();
        if (!scene.classList.contains("immersive"))
          scene.querySelector(".expand")?.click();
        return;
      }
      case "airdraw": {
        const canvas = document.querySelector("#paper");
        if (!canvas?.onpointerdown || !canvas.clientWidth) break;
        const draw = catSketch(canvas);
        function tick(now) {
          draw(now);
          frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
        return;
      }
      default:
        return;
    }
    timer = setTimeout(step, 180);
  }
  timer = setTimeout(
    step,
    slug === "drinks" ? 1200 : slug === "koma" ? 1800 : 300,
  );
  return stop;
}

// Feed the same brush, stroke smoothing and undo stack as a real stylus.
function catSketch(canvas) {
  const strokes = [
    [
      "#336aff",
      "M-133 -33 Q-162 -205 -66 -92 Q0 -110 66 -92 Q162 -205 133 -33 C220 152 -220 152 -133 -33Z",
    ],
    ["#192642", "M-86 0 Q-67 -31 -48 0"],
    ["#192642", "M48 0 Q67 -31 86 0"],
    ["#192642", "M-28 26 Q-15 49 0 23 Q15 49 28 26"],
    ["#ff5967", "M-102 24 L-71 24"],
    ["#ff5967", "M71 24 L102 24"],
    ["#ff5967", "M0 20 L-8 12 H8Z"],
    [
      "#ffb51b",
      "M-200 -94 Q-199 -60 -166 -59 Q-198 -55 -200 -24 Q-204 -55 -233 -59 Q-204 -60 -200 -94Z",
    ],
    [
      "#ff5967",
      "M215 -85 C175 -125 145 -79 217 -46 C290 -98 232 -123 215 -85Z",
    ],
    ["#1abd91", "M-150 151 Q0 122 150 151"],
  ].map(([color, d]) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    return { color, path, length: path.getTotalLength() };
  });
  const width = document.querySelector("#widths input");
  width.value = Math.max(
    6,
    Math.min(canvas.clientWidth, canvas.clientHeight) / 62,
  );
  width.dispatchEvent(new Event("input"));
  let index = 0,
    distance = 0,
    last = 0;
  return (now) => {
    if (now < last) return;
    if (index === strokes.length) {
      // Undo the preview's own strokes to avoid accumulating history on loops.
      while (index > 0) {
        document.querySelector("#undo").click();
        index--;
      }
    }
    const { path, color, length } = strokes[index];
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 700, rect.height / 500);
    function mark(type, at) {
      const point = path.getPointAtLength(at);
      canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          pointerType: "pen",
          clientX: rect.left + rect.width / 2 + point.x * scale,
          clientY: rect.top + rect.height / 2 + point.y * scale,
        }),
      );
    }
    if (distance === 0) {
      document.querySelector(`[data-color="${color}"]`)?.click();
      // Synthetic pointers have no OS capture. Scope the shim to this event.
      canvas.setPointerCapture = () => {};
      try {
        mark("pointerdown", 0);
      } finally {
        delete canvas.setPointerCapture;
      }
    }
    const end = Math.min(length, distance + Math.min(now - last, 50) * 0.53);
    while (distance < end) {
      distance = Math.min(distance + 3, end);
      mark("pointermove", distance);
    }
    last = now;
    if (distance === length) {
      mark("lostpointercapture", length);
      distance = 0;
      index++;
      last += index === strokes.length ? 1800 : 95;
    }
  };
}
