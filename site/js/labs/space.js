import {
  blue,
  orange,
  white,
  muted,
  mint,
  text,
  line,
  dot,
  path,
} from "./shared.js";

function node(x, y, name, color) {
  return (
    dot(x, y, 20, "#0d192e") +
    dot(x, y, 17, color) +
    text(x, y + 6, name, "#061422", 19)
  );
}

function compareRoutes(wait, t) {
  const north = 5 + wait,
    south = 8;
  const mark =
    north === south
      ? "两条路同时到达"
      : north < south
        ? "北路先到"
        : "南路先到";
  const elapsed = (t * 1.6) % (Math.max(north, south) + 1.5);
  const point = (mid, part) => {
    const stop = Math.round(part * 2) / 2;
    if (Math.abs(part - stop) < 0.045) {
      const x = 72 + 496 * stop;
      const y = stop === 0.5 ? mid : 163;
      return `<circle cx="${x}" cy="${y}" r="22" fill="none" stroke="${white}" stroke-width="3"/>`;
    }
    return dot(
      72 + 496 * part,
      163 + (mid - 163) * (1 - Math.abs(2 * part - 1)),
      7,
      white,
    );
  };
  const top =
    elapsed < 2
      ? elapsed / 4
      : elapsed < 2 + wait
        ? 0.5
        : Math.min(1, 0.5 + (elapsed - 2 - wait) / 6);
  return [
    mark,
    text(320, 28, "出发后 " + elapsed.toFixed(1) + " 分钟", white, 20) +
      path("M72 163L320 86L568 163", orange, 4) +
      path("M72 163L320 240L568 163", blue, 4) +
      text(320, 55, "等候 " + wait + " 分钟", orange) +
      text(196, 105, "2 分钟", orange) +
      text(444, 105, "3 分钟", orange) +
      text(196, 236, "4 分钟", blue) +
      text(444, 236, "4 分钟", blue) +
      node(72, 163, "家", mint) +
      node(568, 163, "校", mint) +
      node(320, 86, "灯", orange) +
      node(320, 240, "桥", blue) +
      text(320, 154, "北路合计 " + north + " 分钟", orange) +
      text(320, 185, "南路合计 8 分钟", blue) +
      text(320, 306, "白点代表两名同时出发的行人", muted) +
      point(86, top) +
      point(240, Math.min(1, elapsed / 8)),
  ];
}

// Capture a snapshot after each vertex is finalized. Edges are undirected.
function routeSteps(cost, t) {
  const pos = [
    [72, 160],
    [320, 91],
    [320, 234],
    [568, 160],
  ];
  const edges = [
    [0, 1, 2],
    [0, 2, 6],
    [1, 2, cost],
    [1, 3, 8],
    [2, 3, 2],
  ];
  const d = [0, Infinity, Infinity, Infinity],
    prev = [],
    done = new Set();
  const stage = Math.floor((t % 10) / 2);
  let current = 0;
  for (let n = 0; n <= Math.min(3, stage); n++) {
    current = d.reduce(
      (best, v, i) => (!done.has(i) && (best < 0 || v < d[best]) ? i : best),
      -1,
    );
    done.add(current);
    for (const [a, b, w] of edges) {
      if (a !== current && b !== current) continue;
      const next = a === current ? b : a;
      if (d[current] + w < d[next]) {
        d[next] = d[current] + w;
        prev[next] = current;
      }
    }
  }
  const names = "ABCD",
    route = [3];
  while (prev[route[0]] !== undefined) route.unshift(prev[route[0]]);
  const final = stage >= 3;
  const readout = final
    ? "最短用时 " + d[3] + " 分钟"
    : "第 " + (stage + 1) + " 步，确认 " + names[current];
  let svg = text(
    320,
    27,
    final
      ? route.map((i) => names[i]).join(" → ") + "　共 " + d[3] + " 分钟"
      : "确认 " + names[current] + "，更新相邻点的用时",
    white,
    20,
  );
  for (const [i, j, w] of edges) {
    const selected =
      final && route.includes(i) && route[route.indexOf(i) + 1] === j;
    const [x, y] = pos[i],
      [u, v] = pos[j];
    svg += line(x, y, u, v, selected ? orange : muted, selected ? 5 : 2);
    svg += text(
      (x + u) / 2 + (x === u ? -24 : 0),
      (y + v) / 2 + (x === u ? 6 : y + v > 320 ? 26 : -12),
      w,
      selected ? orange : white,
      20,
    );
  }
  pos.forEach(([x, y], i) => {
    const color = done.has(i) ? mint : blue;
    svg +=
      node(x, y, names[i], color) +
      text(
        x,
        y + (i === 1 ? -34 : 46),
        Number.isFinite(d[i]) ? d[i] + " 分" : "未知",
        color,
      );
  });
  const [x, y] = pos[current];
  svg +=
    '<circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    (23 + 3 * Math.sin(t * Math.PI)) +
    '" fill="none" stroke="' +
    orange +
    '" stroke-width="2"/>';
  return [
    readout,
    svg + text(320, 320, "绿点已确认　蓝点待确认　边上数字为分钟", muted, 17),
  ];
}

export default {
  geography: {
    title: "经纬度与局部坐标",
    summary: "经度同样相差一度，为什么越往北极走，距离就越短？",
    concept:
      "经纬度记录角度。选一个附近的原点，再按当地的比例换算，就能用米表示相对位置。",
    question: "沿北纬 60° 向东走 0.002°，和沿赤道向东走 0.001°，哪段更长？",
    answer:
      "在球形模型里一样长。北纬 60° 的纬线周长是赤道的一半，沿纬线走两倍的角度，恰好抵消这个差别。",
    experiment:
      "从赤道滑到北纬 60°，比较两个横条。左边的亮点用同样的时间绕一圈，注意它绕行的半径。",
    control: ["北纬", 0, 85, 1, 30, "°"],
    draw(lat, t) {
      const angle = (lat * Math.PI) / 180,
        k = Math.cos(angle),
        r = 112 * k,
        y = 167 - 112 * Math.sin(angle);
      let s = dot(160, 167, 112, "#0e3351");
      for (const rx of [42, 80, 112])
        s +=
          '<ellipse cx="160" cy="167" rx="' +
          rx +
          '" ry="112" fill="none" stroke="' +
          blue +
          '" opacity=".55"/>';
      s +=
        line(48, 167, 272, 167, blue, 3) +
        line(160 - r, y, 160 + r, y, orange, 3);
      s +=
        dot(160 + r * Math.sin(t * 1.4), y, 6, white) +
        text(160, 315, "纬线正视图", muted);
      s += text(455, 63, "向东跨过 0.001°", white, 20);
      for (const [j, v, c, name] of [
        [121, 1, blue, "赤道"],
        [215, k, orange, "北纬 " + lat + "°"],
      ]) {
        s +=
          text(334, j, name, c, 18, "start") +
          text(584, j, (111.2 * v).toFixed(1) + " 米", c, 18, "end") +
          line(334, j + 23, 584, j + 23, "#22374a", 11) +
          line(334, j + 23, 334 + 250 * v, j + 23, c, 11);
      }
      return [
        "向东约 " + (111.2 * k).toFixed(1) + " 米",
        s + text(455, 289, "球形地球近似", muted),
      ];
    },
  },
  modeling: {
    title: "轮廓与程序化建模",
    summary: "只有一张平面图，怎样让房子立起来？",
    concept:
      "沿固定方向把底面拉出一段高度，就能得到一个立体。程序可以重复这条规则，批量生成几何形状。",
    question: "保持底面不变，把每层的高度从 3 米改成 4 米，六层楼会多高？",
    answer:
      "六层共 24 米，比原来多 6 米。底面四个角的平面位置不变，变的是每层向上移动的距离。",
    experiment:
      "调整层数，看看同一个矩形如何被逐层拉高。虚线标出目标高度，动画循环演示生成过程。",
    control: ["层数", 1, 12, 1, 6, " 层"],
    draw(n, t) {
      const levels = n * Math.min(1, (t % 5) / 3.7),
        h = levels * 14;
      let s =
        text(142, 55, "俯视图", blue, 20) +
        path("M47 126H237V226H47Z", blue, 3, "#164368") +
        text(142, 111, "12 米", blue) +
        text(142, 182, "6 米") +
        text(142, 286, "底面积 72 平方米", muted);
      s += path("M266 170H303L291 161M303 170L291 179", muted, 3);
      const roof = (v) => "M326 " + (248 - v) + "l80 -38 123 40 -80 38Z";
      s += path(roof(0), blue, 2, "#124058");
      s += path(
        "M326 248l123 40 80 -38v-" + h + "l-80 38 -123 -40Z",
        blue,
        2,
        "#154473",
      );
      for (let i = 1; i < levels; i++)
        s += path("M326 " + (248 - 14 * i) + "l123 40 80 -38", blue, 1);
      s +=
        line(449, 288, 449, 288 - h, blue, 2) +
        path(roof(h), mint, 2, "#306778");
      s +=
        line(529, 250 - n * 14, 603, 250 - n * 14, orange, 2, "5 4") +
        line(551, 250, 551, 250 - n * 14, orange, 2);
      return [
        "目标高度 " + n * 3 + " 米",
        s +
          text(580, 250 - n * 14 - 12, n * 3 + " 米", orange) +
          text(438, 320, "每层 3 米", muted),
      ];
    },
  },
  graph: {
    title: "图与边权",
    summary: "为什么绕远走，有时反而更快到学校？",
    concept:
      "节点表示地点，边表示能通行的连接，边权记录走这一步的代价。选择不同的代价，就在回答不同的问题。",
    question:
      "如果北路等灯 4 分钟，为什么地图上看起来一样长的两条线，走起来会差 1 分钟？",
    answer:
      "图上的线只表示连接。北路要 2 + 4 + 3 = 9 分钟，南路只要 4 + 4 = 8 分钟。计时要看边权和额外等待。",
    experiment:
      "把等灯时间从 1 分钟调到 5 分钟。注意北路白点在哪里停下，找出两人同时到校的条件。",
    control: ["北路等候", 0, 8, 1, 2, " 分钟"],
    draw: compareRoutes,
  },
  shortest: {
    title: "最短路径算法",
    summary: "怎样确定没有别的路线能更早到达？",
    concept:
      "边权都不为负时，每轮确认累计代价最小的待选点，再通过它更新邻居。确认终点时，就知道了最小总代价。",
    question: "把 B 到 C 的用时设为 4 分钟，经过 B 一定更快吗？",
    answer:
      "两条路并列。A → C → D 用 6 + 2 = 8 分钟，A → B → C → D 用 2 + 4 + 2 = 8 分钟。示意图在相等时保留先发现的路线。",
    experiment:
      "从 A 到 D，先让 B 到 C 只要 1 分钟，再改成 6 分钟。看 C 的数字何时被改写，以及最后亮起的路线。",
    control: ["B 到 C", 1, 8, 1, 1, " 分钟"],
    draw: routeSteps,
  },
};
