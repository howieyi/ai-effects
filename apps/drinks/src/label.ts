// 原创概念包装。画布中央是罐身正面，左右边界在背面拼接。
const inks = [
  ["山海关", "荔枝汽水", "#8e0c36", "#e93259", "#ffadb3", "#520828"],
  ["北冰洋", "橘子汽水", "#c34404", "#ff8a0a", "#ffe080", "#5d2403"],
  ["汉口二厂", "蓝莓汽水", "#181975", "#343cb8", "#9cafff", "#10134f"],
  ["冰峰", "青柠汽水", "#00704c", "#35ac61", "#d0ee75", "#064530"],
] as const;

export function label(index: number): HTMLCanvasElement {
  const [name, soda, dark, color, light, ink] = inks[index]!;
  const paper = "#ffefd0";
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1000;
  const c = canvas.getContext("2d")!;
  const turn = Math.PI * 2;
  let seed = 1241;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function paint(fill: string | CanvasGradient, outline = "", width = 1) {
    c.fillStyle = fill;
    c.fill();
    if (outline) {
      c.strokeStyle = outline;
      c.lineWidth = width;
      c.stroke();
    }
  }

  function dot(
    x: number,
    y: number,
    r: number,
    fill: string | CanvasGradient,
    stroke = "",
    width = 1,
  ) {
    c.beginPath();
    c.arc(x, y, r, 0, turn);
    paint(fill, stroke, width);
  }

  function print(
    text: string,
    y: number,
    size: number,
    fill: string,
    stroke = "",
    width = 1,
  ) {
    c.font = "900 " + size + 'px "Songti SC", "STSong", "Noto Serif SC", serif';
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.strokeText(text, 0, y);
    }
    c.fillStyle = fill;
    c.fillText(text, 0, y);
  }

  function leaf(x: number, y: number, scale: number, angle: number) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(scale, scale);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-102, -60, -18, -134, 0, -205);
    c.bezierCurveTo(54, -143, 76, -61, 0, 0);
    const green = c.createLinearGradient(-43, 0, 53, 0);
    green.addColorStop(0, "#649237");
    green.addColorStop(0.43, "#274929");
    green.addColorStop(0.45, "#779735");
    green.addColorStop(1, "#124334");
    paint(green, "#203e27", 4);
    c.clip();
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -205);
    for (let j = 0; j < 18; j++) {
      const a = -j * 10;
      for (const side of [1, -1]) {
        c.moveTo(0, a);
        c.quadraticCurveTo(side * 34, a - 11, side * 55, a - 60);
      }
    }
    c.lineWidth = 1.8;
    c.strokeStyle = "#f2e97a99";
    c.stroke();
    c.restore();
  }

  function citrus() {
    dot(0, 0, 100, color, ink, 2);
    dot(0, 0, 95, light);
    dot(0, 0, 90, paper);
    const flesh = index === 1 ? "#ff9c09" : "#b7d834";
    for (let j = 0; j < 10; j++) {
      c.rotate(turn / 10);
      c.beginPath();
      c.moveTo(6, 0);
      c.arc(0, 0, 84, -0.29, 0.29);
      c.closePath();
      paint(flesh);
      for (let k = 0; k < 115; k++) {
        c.save();
        c.rotate((random() - 0.5) * 0.54);
        c.beginPath();
        c.ellipse(
          15 + random() * 60,
          0,
          3 + random() * 6,
          0.5 + random(),
          0,
          0,
          turn,
        );
        paint(random() < 0.46 ? dark + "49" : "#ffffba8f");
        c.restore();
      }
    }
    dot(0, 0, 7, paper);
  }

  function fruit(x: number, y: number, r: number, cut = false) {
    c.save();
    c.translate(x, y);
    c.scale(r / 100, r / 100);
    c.rotate(random() - 0.5);
    const berry = index === 2;
    const lychee = index === 0;
    const green = index === 3;
    const shade = c.createRadialGradient(-36, -51, 1, -10, -16, 113);
    shade.addColorStop(0, light);
    shade.addColorStop(0.5, green ? "#84b324" : color);
    shade.addColorStop(0.9, dark);
    shade.addColorStop(1, ink);
    dot(0, 0, 100, shade, ink, 2);
    if (cut && !lychee && !berry) {
      citrus();
    } else {
      for (let k = 0; k < 1300; k++) {
        const a = random() * turn;
        const d = Math.sqrt(random()) * 97;
        const xx = d * Math.cos(a),
          yy = d * Math.sin(a);
        if (lychee) {
          dot(xx, yy, 5, "#7200244a");
          dot(xx - 1, yy - 2, 3, "#ffc99580");
        } else {
          dot(
            xx,
            yy,
            random() * 1.3,
            random() < 0.5 ? "#ffe7c042" : "#2f002a33",
          );
        }
      }
      if (berry) {
        c.translate(18, -35);
        dot(0, 0, 33, "#101746", "#7483df", 3);
        c.beginPath();
        for (let i = 0; i < 12; i++) {
          const len = i % 2 ? 18 : 39;
          c.lineTo(
            len * Math.cos((turn * i) / 12),
            len * Math.sin((turn * i) / 12),
          );
        }
        c.closePath();
        paint("#30367a", "#0e153e", 3);
        dot(0, 0, 11, "#121837");
      } else if (cut) {
        const pulp = c.createRadialGradient(-37, -53, 3, -13, -25, 87);
        pulp.addColorStop(0, "#ffffed");
        pulp.addColorStop(0.68, "#f8eacb");
        pulp.addColorStop(1, "#d0ac91");
        dot(-13, -24, 83, pulp, "#ffe7cf", 6);
        for (let j = 0; j < 68; j++) {
          const a = (j * turn) / 68;
          c.beginPath();
          c.arc(-13, -24, 48 + random() * 32, a, a + 0.35);
          c.strokeStyle = "#ffffff60";
          c.lineWidth = 2;
          c.stroke();
        }
      }
    }
    c.restore();
  }

  c.translate(800, 0);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  const ground = c.createLinearGradient(0, 0, 0, 1000);
  ground.addColorStop(0, dark);
  ground.addColorStop(0.38, color);
  ground.addColorStop(0.82, dark);
  ground.addColorStop(1, color);
  c.fillStyle = ground;
  c.fillRect(-800, 0, 1600, 1000);
  c.save();
  c.translate(0, 430);
  for (let i = 0; i < 64; i++) {
    c.rotate(turn / 64);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-22, -1050);
    c.lineTo(22, -1050);
    paint("#ffedb321");
  }
  c.restore();
  for (let i = 0; i < 320; i++) {
    dot(
      random() * 1600 - 800,
      random() * 1000,
      random() * 8,
      "#fff6de33",
      "#fff6de66",
      1,
    );
  }
  for (const y of [67, 933]) {
    for (const dy of [-24, -16, 16, 24]) {
      c.fillStyle = paper;
      c.fillRect(-800, y + dy, 1600, Math.abs(dy) === 24 ? 5 : 2);
    }
    for (let x = -800; x < 800; x += 40) {
      dot(x, y, 6, paper);
      dot(x + 20, y, 2, paper);
    }
  }

  for (const side of [-1, 1]) {
    c.save();
    c.translate(554 * side, 506);
    dot(0, 0, 161, dark, paper, 3);
    dot(0, 0, 150, dark, paper, 1);
    print(name, -36, 58, paper);
    print(soda, 42, 39, paper);
    c.restore();
  }

  c.save();
  c.translate(0, 421);
  c.scale(1, 1.05);
  dot(0, 0, 287, dark, paper, 4);
  dot(0, 0, 276, paper);
  dot(0, 0, 264, paper, dark, 3);
  dot(0, 0, 258, paper, dark, 1);
  c.restore();
  c.save();
  c.translate(0, -28);
  leaf(-26, 388, 1.4, -0.62);
  leaf(-35, 437, 1.23, -1.18);
  leaf(4, 381, 1.33, 0.31);
  leaf(58, 390, 1.08, 0.88);
  leaf(89, 438, 0.86, 1.26);
  leaf(-60, 468, 0.91, -1.86);
  leaf(76, 499, 0.94, 1.76);
  if (index === 2) {
    fruit(-14, 320, 88);
    fruit(103, 376, 84);
    fruit(-126, 421, 83);
    fruit(77, 504, 76);
    fruit(-26, 467, 102);
  } else {
    fruit(-76, 396, 131);
    if (index === 0) fruit(74, 354, 104);
    fruit(69, 452, 130, true);
  }
  c.save();
  c.translate(0, 614);
  c.rotate(-0.06);
  c.scale(1, 1.08);
  const size = Math.min(142, 480 / name.length);
  print(name, 6, size, ink, ink, 20);
  print(name, 0, size, ink, paper, 17);
  print(name, 0, size, ink, ink, 3);
  c.restore();
  c.restore();
  print(soda.split("").join(" "), 813, 65, paper, paper, 1.5);

  // 一次性印刷颗粒，随纹理缓存，不在动画帧中生成。
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const grain = (seed >> 24) * 0.1;
    data[i] = data[i]! + grain;
    data[i + 1] = data[i + 1]! + grain;
    data[i + 2] = data[i + 2]! + grain;
  }
  c.putImageData(pixels, 0, 0);
  return canvas;
}
