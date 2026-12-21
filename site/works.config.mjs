// 作品清单：新增作品只需在这里加一条，然后运行 node build.mjs
// demo 指向该作品独立部署的地址；作品页与卡片预览都从这里读取。
export default [
  {
    slug: "drinks",
    app: "drinks",
    tint: "#ff722a",
    title: "汽水铺",
    en: "Soda Shop · 实时水面",
    summary:
      "三维罐体泡在汽水里。抓起来摇一摇，水面和气泡跟着动；换口味时新罐会落进水里溅起水花。",
    points: [
      "旋转剖面建模的罐体，配实例化冷凝水珠与中文环绕标签",
      "水面从场景颜色缓冲采样，计算屏幕空间折射与波纹",
      "落水时外翻的水幕，边缘水舌随重力落回液面；气泡声实时合成",
    ],
    tags: ["React", "three.js", "GLSL", "屏幕空间折射"],
    poster: "img/gallery-drinks.jpg",
    cover: "img/drinks.jpg",
    demo: "https://frmsnetn0h22y.space.mcode.cn",
    repo: "https://github.com/howieyi/ai-effects/tree/main/apps/drinks",
    readme:
      "https://github.com/howieyi/ai-effects/blob/main/apps/drinks/README.md",
    path: "apps/drinks",
    needs: "需要 WebGL 2",
  },
  {
    slug: "koma",
    app: "koma",
    query: "?view=cast",
    tint: "#ba91ff",
    title: "KOMA 时装展示",
    en: "Character Couture · 3D Lookbook",
    summary:
      "首页列队 → THE CAST 转盘 → 单人 LOOKS 详情。模特是真实的 VRM 动漫模型，可拖拽旋转、可推镜聚焦单品。",
    points: [
      "按材质合并网格，把每位模特上百次绘制调用降到十几个",
      "真实景深虚化后排模特，转盘拖拽带惯性并自动吸附",
      "悬停模特身上的衣服或鞋履，镜头推近该部位并打出热点标注",
    ],
    tags: ["React", "three.js", "VRM", "景深后期"],
    poster: "img/gallery-koma.jpg",
    cover: "img/koma-cast.jpg",
    demo: "https://0bhvy7rhg2m6v.space.mcode.cn",
    repo: "https://github.com/howieyi/ai-effects/tree/main/apps/koma",
    readme:
      "https://github.com/howieyi/ai-effects/blob/main/apps/koma/README.md",
    path: "apps/koma",
    needs: "需要 WebGL 2，首次加载约 5MB 模型",
  },
  {
    slug: "swayline",
    app: "web",
    tint: "#d7bc8b",
    title: "Swayline 摆锤",
    en: "Pendulum Split-screen",
    summary:
      "一个悬在屏幕上的摆锤，绳子扫过时把左右两幅画面分开露出。摆角按正弦曲线变化，也可以用鼠标抓住拖动。",
    points: [
      "用正弦函数控制摆角，拖拽松手后相位对齐、切换不跳变",
      "用 CSS clip-path 实时算出左右两块多边形，分割线跟随绳子",
      "八个主题预设，自定义面板可调摆速、最大角度、绳长与投影",
    ],
    tags: ["React", "TypeScript", "SVG clip-path", "物理模拟"],
    poster: "img/gallery-swayline.jpg",
    cover: "img/web.jpg",
    demo: "https://fk61z44zf14eu.space.mcode.cn",
    repo: "https://github.com/howieyi/ai-effects/tree/main/apps/web",
    readme:
      "https://github.com/howieyi/ai-effects/blob/main/apps/web/README.md",
    path: "apps/web · packages/swayline-core · packages/swayline-react",
    needs: "任意现代浏览器",
  },
  {
    slug: "airdraw",
    app: "airdraw",
    tint: "#598aff",
    title: "AirDraw 空中画板",
    en: "Camera-tracked Air Drawing",
    summary:
      "用摄像头跟踪指尖，在空中画画；比个六就拍照。识别在浏览器本地完成，视频帧不上传、不录制。",
    points: [
      "右手食指定位、左手握拳落笔，四种落笔方式与三档防抖",
      "Web Worker 识别最新帧，快速移动丢帧时靠指尖纹理补点不断笔",
      "手势相机与本地照片墙：比六拍照、张手挥动翻页，照片存于 IndexedDB",
    ],
    tags: ["原生 TypeScript", "MediaPipe", "Canvas", "IndexedDB"],
    poster: "img/gallery-airdraw.jpg",
    cover: "img/airdraw.jpg",
    demo: "https://85fd89gizrwx7.space.mcode.cn",
    repo: "https://github.com/howieyi/ai-effects/tree/codex/lujiazui-towers/apps/airdraw",
    readme:
      "https://github.com/howieyi/ai-effects/blob/codex/lujiazui-towers/apps/airdraw/README.md",
    path: "apps/airdraw · 位于 codex/lujiazui-towers 分支",
    needs: "手势功能需要摄像头授权；鼠标和触屏可直接绘制",
  },
  {
    slug: "pearl",
    app: "pearl",
    query: "?tour=3&ui=0&time=dusk",
    tint: "#ff798a",
    title: "陆家嘴天际线",
    en: "Lujiazui Skyline · 3D 观景导览",
    summary:
      "在同一片城区环绕金茂、环球金融中心、上海中心和东方明珠，第一人称走进九层室内，或跟着自动观光走完 19 个站点。",
    points: [
      "楼体、立面、道路与树木全部程序生成，位置尺寸校准自 OpenStreetMap",
      "白天、黄昏、夜晚三档时刻，天色、灯光与窗灯连续过渡",
      "自动观光在步行路网上求最短路，到站自动进入观景视角",
    ],
    tags: ["React", "three.js", "程序化建模", "OpenStreetMap"],
    poster: "img/gallery-pearl.jpg",
    cover: "img/pearl-night.jpg",
    demo: "https://ayw58feuu6isj.space.mcode.cn",
    repo: "https://github.com/howieyi/ai-effects/tree/main/apps/pearl",
    readme:
      "https://github.com/howieyi/ai-effects/blob/main/apps/pearl/README.md",
    path: "apps/pearl",
    needs: "需要 WebGL 2",
  },
];
