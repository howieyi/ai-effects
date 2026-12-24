// Diagrams are deliberately isolated from the full applications. Distances and
// angles describe the teaching models, independent of the apps' art direction.
const ice = "#80d6ff",
  hot = "#ff844e",
  pale = "#d5e9fa";
const line = (x, y, x2, y2, color = ice, dash = "") =>
  `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2" stroke-dasharray="${dash}"/>`;
const text = (x, y, value, color = pale) =>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="middle">${value}</text>`;
const dot = (x, y, r, color = hot) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const rad = Math.PI / 180;

const lessons = {
  coaster: {
    title: "落差翻倍，速度会翻倍吗？",
    label: "下降高度",
    range: [0, 90, 1, 40],
    unit: " 米",
    hint: "从静止出发，忽略阻力。蓝色为剩余势能，橙色为动能，满条相当于每千克 882.9 焦耳。",
    source: "../../learn/pendulum/",
    draw(h) {
      const x = 65 + (460 * Math.acos(1 - h / 45)) / Math.PI,
        y = 48 + 1.78 * h;
      return [
        Math.sqrt(2 * 9.81 * h * 12.96).toFixed(1) + " km/h",
        '<polyline points="' +
          Array.from(
            { length: 101 },
            (_, i) =>
              65 +
              4.6 * i +
              "," +
              (48 + 1.78 * 45 * (1 - Math.cos((Math.PI * i) / 100))),
          ).join(" ") +
          '" fill="none" stroke="#677989" stroke-width="5"/>' +
          line(65, 48, 525, 48, ice, "5 6") +
          line(x, 48, x, y, ice, "4 4") +
          dot(x, y, 9) +
          text(148, 28, "静止出发") +
          text(494, 186, "坡底") +
          '<rect x="65" y="240" width="460" height="12" rx="4" fill="' +
          ice +
          '"/><rect x="65" y="240" width="' +
          (460 * h) / 90 +
          '" height="12" rx="4" fill="' +
          hot +
          '"/>' +
          text(150, 282, "动能 " + Math.round(9.81 * h) + " J/kg", hot) +
          text(435, 282, "势能 " + Math.round(9.81 * (90 - h)) + " J/kg", ice),
      ];
    },
  },
  "patch-lamb": {
    title: "一只蹄子走完一步",
    label: "步态进度",
    range: [0, 100, 0.5, 50],
    unit: "%",
    hint: "蓝点随身体前进。橙点在前 63% 的时间踩住左侧脚印，随后抬起并落在下一枚脚印上。",
    source: "../../learn/coordinates/",
    draw(percent) {
      const t = percent / 100,
        s = Math.max(0, (t - 0.63) / 0.37);
      const path = s ** 3 * (10 - 15 * s + 6 * s * s),
        lift = 8 * Math.sin(Math.PI * s) ** 2;
      const hip = 144 + 312 * (t - 0.315),
        hoof = 144 + 312 * path,
        y = 222 - 6 * lift;
      return [
        (t <= 0.63 ? "支撑" : t === 1 ? "落地" : "前摆") +
          " · 抬高 " +
          lift.toFixed(1) +
          " 点",
        line(30, 222, 570, 222, pale) +
          line(hip, 84, hip, 222, ice, "5 6") +
          line(hip, 84, hoof, y, pale) +
          line(119, 229, 169, 229, hot) +
          line(431, 229, 481, 229, hot) +
          dot(hip, 84, 11, ice) +
          dot(hoof, y, 10) +
          text(hip, 53, "腿根", ice) +
          text(144, 264, "起点") +
          text(456, 264, "下个脚印") +
          text(300, 264, "52 点", hot),
      ];
    },
  },
  "patch-cat": {
    title: "跳得高，就一定抓得到吗？",
    label: "上方净空",
    range: [0, 90, 1, 35],
    unit: " 点",
    extra: { label: "指针向右偏移", range: [0, 110, 1, 60], unit: " 点" },
    hint: "同高起落，水平距离 240 点。橙点慢放腾空过程，蓝色短线标出每四分之一段时间的位置。虚线是预留窗口空间后的高度上限。",
    source:
      "https://openstax.org/books/university-physics-volume-1/pages/4-3-projectile-motion",
    draw(room, offset) {
      // Equal-height special case of Leap.sample(). Screen y increases downwards here.
      const height = Math.min(room, 58, 240 * 0.23);
      const duration = Math.max(0.2, 2 * Math.sqrt((2 * height) / 2550));
      const y = (f) => 180 - 1.5 * 4 * height * f * (1 - f);
      const guide = 180 - 1.5 * room;
      const pointer = 398 + 1.5 * offset;
      const color = offset < 74 ? "#79e9c2" : hot;
      const quarters = [0.25, 0.5, 0.75]
        .map((f) => line(38 + 360 * f, y(f) - 7, 38 + 360 * f, y(f) + 7, ice))
        .join("");
      return [
        `腾空 ${duration.toFixed(2)} 秒`,
        `
        ${text(145, 29, "额外跳高 " + height.toFixed(1) + " 点", hot)}
        ${line(18, guide, 580, guide, ice, "7 6")}
        ${line(24, 180, 576, 180, "#56768c")}
        <path d="M38 180 Q218 ${180 - 3 * height} 398 180" fill="none" stroke="${hot}" stroke-width="3"/>
        ${quarters}
        ${dot(38, 180, 5, ice)}${dot(398, 180, 6, ice)}
        <g data-marker transform="translate(218 ${y(0.5)})">${dot(0, 0, 10)}${dot(0, 0, 4, pale)}</g>
        ${line(398, 194, 509, 194, "#79e9c2", "4 3")}
        ${line(509, 181, 509, 206, hot)}
        <path transform="translate(${pointer} 180)" fill="${color}" stroke="#06131f" stroke-width="2" d="M0 0L2 32L10 24L19 37L25 33L16 20L27 18Z"/>
        ${text(63, 222, "起点")}
        ${text(338, 222, "落点", ice)}
        ${text(498, 246, "74 点边界", hot)}
        ${text(300, 281, offset < 74 ? "抓到了 · 距离小于 74 点" : "扑空了 · 距离达到或超过 74 点", color)}
        `,
        // Equal time steps preserve constant horizontal speed.
        (marker) =>
          marker.animate(
            Array.from({ length: 61 }, (_, i) => ({
              transform: `translate(${38 + i * 6}px,${y(i / 60)}px)`,
            })),
            { duration: duration * 6000, iterations: Infinity },
          ),
      ];
    },
  },
  drinks: {
    title: "光进水后转了多少？",
    label: "入射角",
    range: [0, 80, 1, 48],
    unit: "°",
    hint: "角度从虚线法线量起。空气和淡水的折射率分别取 1 和 1.333，水面保持水平。",
    source:
      "https://pressbooks.bccampus.ca/introductorygeneralphysics2phys1207opticsfirst/chapter/25-3-the-law-of-refraction/",
    draw(deg) {
      const a = deg * rad,
        b = Math.asin(Math.sin(a) / 1.333);
      const x = 300 - 128 * Math.sin(a),
        y = 154 - 128 * Math.cos(a);
      const end = 300 + 121 * Math.tan(b);
      return [
        `折射角 ${(b / rad).toFixed(1)}°`,
        `
        <rect y="154" width="600" height="146" fill="#107bcd" opacity=".19"/>
        ${line(0, 154, 600, 154)}
        ${text(72, 55, "空气")}${text(72, 260, "淡水")}
        ${line(300, 10, 300, 290, pale, "5 6")}
        ${line(x, y, 300, 154, hot)}${dot(x, y, 7)}
        ${line(300, 154, end, 275)}${dot(end, 275, 5, ice)}
        ${dot(300, 154, 4, "white")}
        ${text(465, 104, "入射光", hot)}${text(505, 227, "折射光", ice)}
      `,
      ];
    },
  },
  swayline: {
    title: "摆绳越长，摆得越快吗？",
    label: "摆长",
    range: [0.25, 2, 0.05, 1],
    unit: " m",
    hint: "理想单摆从 10° 松手，忽略阻力，取重力加速度 9.81 m/s²。曲线表示摆角，往返一次的时间约为 2π√(摆长 / 重力加速度)。",
    source:
      "https://phys.libretexts.org/Bookshelves/College_Physics/College_Physics_1e_%28OpenStax%29/16%253A_Oscillatory_Motion_and_Waves/16.04%253A_The_Simple_Pendulum",
    draw(length) {
      const period = 2 * Math.PI * Math.sqrt(length / 9.81);
      const axis = length * 105,
        dx = axis * Math.sin(10 * rad),
        y = 36 + axis * Math.cos(10 * rad);
      const graph = Array.from(
        { length: 321 },
        (_, i) =>
          `${235 + i},${145 - 76 * Math.cos((2 * Math.PI * i) / 80 / period)}`,
      ).join(" ");
      return [
        `周期 ${period.toFixed(2)} s`,
        `
        ${line(56, 35, 184, 35)}${line(120, 36, 120, 265, ice, "5 7")}
        ${line(120, 36, 120 - dx, y, ice, "6 5")}${dot(120 - dx, y, 8, ice)}
        ${line(120, 36, 120 + dx, y, hot)}${dot(120 + dx, y, 11)}
        ${line(235, 145, 555, 145, ice, "6 4")}
        <polyline points="${graph}" stroke="${hot}" stroke-width="3" fill="none"/>
        ${text(390, 40, "摆角随时间变化")}
        ${[0, 1, 2, 3, 4].map((i) => text(235 + 80 * i, 267, i + " s")).join("")}
      `,
      ];
    },
  },
  koma: {
    title: "焦点移到哪里，哪里就清楚",
    label: "对焦距离",
    range: [2, 8, 0.1, 4],
    unit: " m",
    hint: "固定镜头与光圈，拖动焦点比较三个目标。这里用距离倒数之差近似离焦程度，模糊效果仅为示意。",
    source:
      "https://graphics.stanford.edu/courses/cs448a-10/optics2-12jan10-opt.pdf#page=7",
    draw(focus) {
      let near = 2;
      const shapes = [2, 4, 8].map((d, i) => {
        const blur = 28 * Math.abs(1 / d - 1 / focus);
        if (blur < 28 * Math.abs(1 / near - 1 / focus)) near = d;
        const x = 110 + 190 * i;
        const rings = [12, 24, 36, 48, 60]
          .map(
            (r) =>
              `<circle r="${r}" fill="none" stroke="${ice}" stroke-width="3"/>`,
          )
          .join("");
        return `<g transform="translate(${x} 135)" style="filter:blur(${blur}px)">
          ${rings}${line(-75, 0, 75, 0)}${line(0, -75, 0, 75)}${dot(0, 0, 7)}
          </g>${text(x, 254, d + " m", focus === d ? hot : pale)}`;
      });
      return [`清晰目标 ≈ ${near} m`, shapes.join("")];
    },
  },
  pearl: {
    title: "同一座楼，退远后有多大？",
    label: "相机到楼的距离",
    range: [200, 1000, 10, 400],
    unit: " m",
    hint: "针孔相机正对一座高 100 米的楼，焦距固定为 400 像素。把距离翻倍，投影高度就减半。",
    source:
      "https://vision.stanford.edu/teaching/cs131_fall1516/lectures/lecture8_camera_models_cs131.pdf#page=19",
    draw(distance) {
      const height = (400 * 100) / distance;
      const windows = Array.from({ length: 21 }, (_, i) =>
        line(-20, i * 10, 20, i * 10),
      ).join("");
      return [
        `投影 ${height.toFixed(1)} px`,
        `
        ${line(0, 250, 600, 250)}
        ${line(300, 24, 300, 250, pale, "4 6")}
        <g transform="translate(300 250) scale(${height / 200}) translate(0 -200)">
          <rect x="-25" width="50" height="200" fill="#154675" stroke="${ice}" stroke-width="2"/>
          ${windows}${line(-10, 0, -10, 200)}${line(10, 0, 10, 200)}
        </g>
        ${line(360, 250 - height, 360, 250, hot)}${line(350, 250 - height, 370, 250 - height, hot)}${line(350, 250, 370, 250, hot)}
        ${text(456, 256 - height / 2, height.toFixed(1) + " px", hot)}
        ${text(110, 63, "楼高 100 m")}
      `,
      ];
    },
  },
  airdraw: {
    title: "线条稳了，笔尖还跟得上吗？",
    label: "平滑强度",
    range: [0, 95, 1, 75],
    unit: "%",
    hint: "蓝线是模拟指尖位置，橙线是平滑结果。横轴为时间。保留上一帧结果的比例越高，线条越稳，但转弯也越迟。",
    source:
      "https://www.itl.nist.gov/div898/software/dataplot/refman2/auxillar/exposmoo.htm",
    draw(value) {
      let previous;
      const raw = [],
        smooth = [];
      for (let i = 0; i <= 132; i++) {
        const x = 36 + 4 * i,
          y =
            145 +
            68 * Math.sin(i * 0.095) +
            18 * Math.sin(i * 2.4) +
            9 * Math.sin(i * 1.3);
        previous = ((previous ?? y) * value) / 100 + y * (1 - value / 100);
        raw.push(x + "," + y);
        smooth.push(x + "," + previous);
      }
      return [
        `新样本权重 ${100 - value}%`,
        `
        <polyline fill="none" stroke="${ice}" stroke-width="2" points="${raw.join(" ")}"/>
        <polyline fill="none" stroke="${hot}" stroke-width="4" points="${smooth.join(" ")}"/>
        ${text(115, 39, "指尖位置", ice)}${text(480, 39, "平滑结果", hot)}
        ${text(300, 278, "时间 →")}
      `,
      ];
    },
  },
};

for (const box of document.querySelectorAll("[data-figure]")) {
  const lesson = lessons[box.dataset.figure];
  if (!lesson) continue;
  const [min, max, step, start] = lesson.range;
  box.innerHTML = `
    <div class="fig-title"><b>${lesson.title}</b><small>原理示意</small></div>
    <svg viewBox="0 0 600 300" role="img" aria-label="${lesson.title}"></svg>
    <label><span>${lesson.label} <output></output></span><strong></strong>
    <input aria-label="${lesson.label}" type="range" min="${min}" max="${max}" step="${step}" value="${start}"></label>
    <div class="fig-hint">${lesson.hint} <a href="${lesson.source}" target="_blank" rel="noopener">原理参考 ↗</a></div>`;
  const input = box.querySelector("input");
  let extra, extraValue, motion;
  if (lesson.extra) {
    const {
      label,
      range: [low, high, increment, initial],
    } = lesson.extra;
    const control = document.createElement("label");
    control.innerHTML = `<span>${label} <output></output></span>
      <input aria-label="${label}" type="range" min="${low}" max="${high}" step="${increment}" value="${initial}">`;
    box.querySelector(".fig-hint").before(control);
    extra = control.querySelector("input");
    extraValue = control.querySelector("output");
    extra.addEventListener("input", render);
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.style.cssText =
      "padding:6px 12px;color:#9adfff;background:#142e49;border-radius:6px";
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const setPlaying = (playing) => {
      box.dataset.playing = playing ? "yes" : "no";
      toggle.textContent = playing ? "暂停慢放" : "播放慢放";
    };
    setPlaying(!preference.matches);
    preference.onchange = () => {
      setPlaying(!preference.matches);
      render();
    };
    toggle.onclick = () => {
      if (box.dataset.playing === "yes") {
        motion?.pause();
        setPlaying(false);
      } else {
        setPlaying(true);
        if (motion) motion.play();
        else render();
      }
    };
    box.querySelector(".fig-title small").replaceWith(toggle);
  }
  function render() {
    const [result, image, animate] = lesson.draw(
      input.valueAsNumber,
      extra?.valueAsNumber,
    );
    if (extra) {
      extraValue.textContent = extra.value + lesson.extra.unit;
      extra.setAttribute(
        "aria-valuetext",
        extraValue.textContent +
          (extra.valueAsNumber < 74 ? "，抓到了" : "，扑空了"),
      );
    }
    const value = input.value + lesson.unit;
    box.querySelector("output").textContent = value;
    box.querySelector("strong").textContent = result;
    motion?.cancel();
    box.querySelector("svg").innerHTML = image;
    motion =
      animate && box.dataset.playing === "yes"
        ? animate(box.querySelector("[data-marker]"))
        : null;
    input.setAttribute("aria-valuetext", value + "，" + result);
  }
  input.addEventListener("input", render);
  render();
}
