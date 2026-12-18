# Swayline 摆锤

一个悬在屏幕上的摆锤，绳子扫过时把左右两幅画面分开露出。摆锤由物理引擎驱动，也可以用鼠标抓住拖动。

## 快速开始

在仓库根目录执行 `pnpm install --frozen-lockfile` 和 `pnpm dev`，打开 http://localhost:5173 。也可以单独运行 `pnpm --filter @swayline/web dev`。

## 玩法

- **拖动摆锤**：按住摆锤上的物件拖动，松手后它按当前角度和方向继续摆动。
- **切换主题**：顶部胶囊导航里选一个预设，右侧文案在摆到左端时逐条轮换。
- **自定义**：右下角「Customise」打开面板，可调摆速、最大角度、绳长、是否分屏背景、是否投影，并覆盖左右两侧的标题。

## 实现

摆锤的运动是一个受迫简谐振动，角度按 `maxAngleDeg * sin(phase)` 计算，`phase` 以 `angularFrequency` 匀速推进。拖动时改为直接跟随指针角度，松手后重新把相位对齐到释放角度和方向，切换过程不会跳变。

画面分割靠 CSS `clip-path`：把绳子所在的直线换算成左右两块多边形，两层内容各用一块裁剪。这个计算和物理都在 `packages/swayline-core` 里，不依赖任何框架。

摆锤物件是八组手写 SVG，配色和绳长在 `packages/swayline-react` 中按主题定义。

```
packages/swayline-core/
  geometry.ts    绳子角度、支点、配重位置和左右 clip-path 多边形
  physics.ts     PendulumPhysics，驱动简谐振动与拖放
  types.ts       配置与几何的类型定义
packages/swayline-react/
  SwaylineStage.tsx  舞台组件：两层裁剪、绳子、摆锤物件
  PendulumBob.tsx    八组摆锤 SVG
apps/web/src/
  App.tsx        主题切换、自定义面板和左右文案
  themes.ts      八个主题的颜色、字体和文案
```

## 验证

`pnpm typecheck` 和 `pnpm build` 通过即可。摆锤物件和文案都是手写内容，替换 `themes.ts` 即可。

八个主题的品牌名、标语和域名都是演示占位内容，未经任何一方背书。
