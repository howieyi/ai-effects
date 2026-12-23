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

const tau = Math.PI * 2;
const { sin, cos, sqrt, exp, abs } = Math;
function curve(x, width, ordinate, color, weight = 3) {
  return path(
    Array.from({ length: 181 }, (_, i) => {
      const u = i / 180;
      return (
        (i ? "L" : "M") +
        (x + width * u).toFixed(1) +
        " " +
        ordinate(u).toFixed(2)
      );
    }).join(""),
    color,
    weight,
  );
}

export default {
  oscillation: {
    title: "周期与简谐运动",
    summary: "为什么匀速转动的轮子，影子却忽快忽慢？",
    concept: "一次完整往返叫一个周期。匀速圆周运动在直径上的投影，是简谐运动。",
    experiment:
      "把周期从 2 秒调到 4 秒。比较右图在同样 8 秒里有几个完整的波峰，注意最高点有没有改变。",
    question: "从最高点到最低点用了 1.5 秒，频率是多少？",
    answer:
      "这只是半次往返。完整周期是 3 秒，每秒做 1/3 次往返，频率约为 0.33 赫兹。",
    control: ["周期", 1, 4, 0.25, 2, "秒"],
    draw(period, time) {
      const phase = (tau * time) / period;
      const x = 128 + 89 * cos(phase),
        y = 166 - 89 * sin(phase);
      return [
        "频率 " + (1 / period).toFixed(2) + " Hz",
        [
          text(128, 35, "匀速转动", blue),
          text(430, 35, "投影高度随时间变化", orange),
          '<circle cx="128" cy="166" r="89" fill="none" stroke="#527195" stroke-width="2"/>',
          line(128, 77, 128, 255, muted, 1),
          line(39, 166, 606, 166, muted, 1),
          line(128, 166, x, y, blue, 3),
          line(x, y, 264, y, white, 1.6, "5 5"),
          line(264, 65, 264, 267, muted),
          dot(128, 166, 4, white),
          dot(x, y, 8, blue),
          curve(
            264,
            342,
            (u) => 166 - 89 * sin(phase + (8 * tau * u) / period),
            orange,
          ),
          dot(264, y, 8),
          text(264, 300, "此刻", white),
          text(435, 300, "4 秒后", muted),
          text(585, 300, "8 秒后", muted),
        ].join(""),
      ];
    },
  },
  pendulum: {
    title: "单摆与能量转换",
    summary: "秋千在两头几乎不动，为什么一到中间就最快？",
    concept:
      "摆动时，重力势能与动能来回转换。小角度下，摆长变为四倍，周期约变为两倍。",
    experiment:
      "先看哪一条能量条在最低点最长。再把摆长从 0.5 米改成 2 米，比较往返一次需要多久。",
    question: "换上质量加倍的摆球，摆长和松手角度不变，周期也会加倍吗？",
    answer:
      "不会。在理想单摆中，质量加倍，重力与惯性也同时加倍，摆角随时间的变化保持一致。",
    control: ["摆长", 0.5, 2, 0.05, 1, "米"],
    draw(length, time) {
      const period = tau * sqrt(length / 9.81);
      const angle = Math.PI / 15;
      const phase = (time * tau) / period;
      const radius = length * 101;
      const x = 154 + radius * sin(angle * cos(phase)),
        y = 62 + radius * cos(angle * cos(phase));
      const potential = cos(phase) ** 2;
      function meter(label, v, top, color) {
        return (
          text(323, top, label, color, 19, "start") +
          text(594, top, Math.round(100 * v) + "%", white, 19, "end") +
          line(323, top + 26, 594, top + 26, "#253b53", 14) +
          line(323, top + 26, 323 + 271 * v, top + 26, color, 14)
        );
      }
      return [
        "周期约 " + period.toFixed(2) + " 秒",
        [
          text(154, 33, "从 12° 静止释放"),
          line(102, 62, 206, 62, muted, 5),
          line(154, 62, 154, 273, muted, 1, "5 4"),
          curve(
            154 - radius * sin(angle),
            2 * radius * sin(angle),
            (u) =>
              62 + sqrt(radius ** 2 - (radius * sin(angle) * (2 * u - 1)) ** 2),
            muted,
            2,
          ),
          line(154, 62, x, y, white, 3),
          dot(154, 62, 6, blue),
          dot(x, y, 13),
          text(460, 51, "占总机械能的比例"),
          meter("重力势能", potential, 103, blue),
          meter("动能", 1 - potential, 198, orange),
          text(320, 314, "小角度近似 · 忽略阻力 · 最低点势能为零", muted, 17),
        ].join(""),
      ];
    },
  },
  damping: {
    title: "惯性与阻尼",
    summary: "弹簧为什么越摆越小，最后停在中间？",
    concept:
      "惯性让物体冲过平衡位置，阻尼让机械能逐渐减少。这里研究仍能来回振动的情形。",
    experiment:
      "把衰减率从 0 加到 0.5，比较两次曲线在第 4 秒时的外沿高度。每 8 秒重新释放一次。",
    question: "滑块刚经过平衡位置时，为什么不会立即停住？",
    answer:
      "此时弹簧的拉力为零，滑块却还有速度。阻力会使它减速，但无法让速度瞬间消失。",
    control: ["衰减率", 0, 1, 0.05, 0.35, "/秒"],
    draw(rate, time) {
      const t = time % 8;
      const w = sqrt(Math.PI ** 2 - rate ** 2);
      const offset = (u) =>
        exp(-rate * u) * (cos(w * u) + (rate / w) * sin(w * u));
      const x = 320 + 200 * offset(t);
      let spring = "M40 75";
      for (let i = 1; i < 25; i++)
        spring += "L" + (40 + ((x - 56) * i) / 25) + " " + (i % 2 ? 63 : 87);
      const guide = (t) => (Math.PI / w) * exp(-rate * t);
      return [
        "4 秒后振幅包络剩 " + (100 * exp(-4 * rate)).toFixed(1) + "%",
        [
          text(320, 30, "平衡位置", white),
          line(320, 42, 320, 104, muted, 2, "5 5"),
          line(40, 47, 40, 100, blue, 5),
          line(40, 96, 601, 96, muted),
          path(spring + "L" + (x - 16) + " 75", blue, 2),
          '<rect x="' +
            (x - 16) +
            '" y="55" width="32" height="40" rx="5" fill="' +
            orange +
            '"/>',
          text(39, 139, "位移", orange, 18, "start"),
          text(598, 139, "蓝线为振幅包络", blue, 17, "end"),
          line(40, 222, 600, 222, muted, 1),
          ...[-1, 1].map((sign) =>
            curve(40, 560, (u) => 222 + sign * 62 * guide(8 * u), blue, 1.6),
          ),
          curve(40, 560, (u) => 222 - 62 * offset(u * 8), orange),
          line(40 + 70 * t, 147, 40 + 70 * t, 294, white, 1, "3 4"),
          dot(40 + 70 * t, 222 - 62 * offset(t), 6),
          ...[0, 2, 4, 6, 8].map((s) =>
            text(40 + 70 * s, 320, s + " 秒", muted),
          ),
        ].join(""),
      ];
    },
  },
  waves: {
    title: "波的传播与叠加",
    summary: "两道波遇到一起，能让绳子看起来纹丝不动吗？",
    concept:
      "线性波相遇时，同一位置、同一时刻的位移带着正负号相加。相位差决定它们是加强还是抵消。",
    experiment:
      "先让两列波相差 0°，再调到 180°。盯住竖虚线处的三个点，比较下面的高度与上面两个高度之和。",
    question:
      "两列同向、同频且相差半个周期的波，振幅分别为 3 厘米和 2 厘米，合成振幅有多大？",
    answer:
      "波峰遇到波谷时，位移是 3 加上负 2，合成振幅为 1 厘米。只有振幅也相等才会完全抵消。",
    control: ["相位差", 0, 180, 5, 60, "°"],
    draw(degrees, time) {
      const shift = (degrees * tau) / 360;
      const a = (u) => sin(tau * (2 * u - time / 3));
      const b = (u) => sin(tau * (2 * u - time / 3) + shift);
      const row = (label, y, f, color) =>
        text(57, y + 6, label, color) +
        line(104, y, 610, y, muted, 1) +
        curve(104, 506, (u) => y - 26 * f(u), color) +
        dot(357, y - 26 * f(0.5), 6, color);
      return [
        "合成振幅 " + (2 * cos(shift / 2)).toFixed(2) + " 厘米",
        [
          text(357, 26, "同向传播 →　每列波的振幅均为 1 厘米", muted, 17),
          line(357, 41, 357, 325, white, 1, "4 5"),
          row("波 A", 80, a, blue),
          row("波 B", 164, b, mint),
          row("合成", 265, (u) => a(u) + b(u), orange),
        ].join(""),
      ];
    },
  },
};
