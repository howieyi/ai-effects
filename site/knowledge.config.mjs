// Each slug resolves to a Markdown file in knowledge/. A linked work and interactive figure are optional.
export default [
  {
    slug: "coaster",
    work: "coaster",
    figure: "coaster",
    wrapBefore: ["为什么"],
    topic: "经典力学",
    summary:
      "从坡顶一路滑到湖面，看看落差、动力发射与阻力如何改变车速。",
  },
  {
    slug: "patch-lamb",
    work: "patch-lamb",
    figure: "patch-lamb",
    wrapBefore: ["蹄子"],
    topic: "运动与交互",
    summary:
      "把羊身和蹄子放在两个坐标系里，试着让落地的蹄子始终踩在同一点。",
  },
  {
    slug: "patch-cat",
    work: "patch-cat",
    figure: "patch-cat",
    wrapBefore: ["为什么"],
    topic: "运动与交互",
    summary:
      "把一次扑跳拆成水平移动和竖直起落，观察屏幕净空和指针位移怎样影响结果。",
  },
  {
    slug: "drinks",
    wrapBefore: ["折射、"],
    work: "drinks",
    figure: "drinks",
    topic: "光学",
    image: "img/refraction.svg",
    summary: "从水下错位的笔画，理解光的折射和屏幕空间采样。",
  },
  {
    slug: "airdraw",
    wrapBefore: ["电脑", "笔尖"],
    work: "airdraw",
    figure: "airdraw",
    topic: "计算机视觉",
    image: "img/landmarks.svg",
    summary: "跟随一只手的 21 个关键点，看看相机如何找到指尖、消除抖动。",
  },
  {
    slug: "swayline",
    wrapBefore: ["把屏幕"],
    work: "swayline",
    figure: "swayline",
    topic: "经典力学",
    summary: "把一根摆绳变成分界线，比较真实单摆与动画的节奏。",
  },
  {
    slug: "pearl",
    wrapBefore: ["怎样", "可以漫游"],
    work: "pearl",
    figure: "pearl",
    topic: "空间几何",
    summary: "从黄浦江边看向高楼，理解城市坐标与相机投影。",
  },
  {
    slug: "koma",
    wrapBefore: ["为什么", "越靠近"],
    work: "koma",
    figure: "koma",
    topic: "三维图形",
    summary: "前排清晰，后排模糊。看看虚拟相机怎样模拟真实镜头。",
  },
];
