# AI Effects

用 TypeScript 实现的五个交互特效示例。每个示例是一个独立的 pnpm workspace 包，可以单独启动，也共用同一套类型检查和构建流程。

| 示例 | 目录 | 端口 | 技术栈 | 玩法 |
| --- | --- | --- | --- | --- |
| [Swayline 摆锤](apps/web/README.md) | `apps/web` | 5173 | React + SVG clip-path | 摆锤扫过屏幕时左右两幅画面交替露出 |
| [KOMA 时装展示](apps/koma/README.md) | `apps/koma` | 5174 | React + three.js + VRM | 拖转盘选角色，进入单人视图聚焦服饰细节 |
| [汽水铺](apps/drinks/README.md) | `apps/drinks` | 5175 | React + three.js | 抓罐体、摇动、选口味，实时水面折射 |
| [陆家嘴天际线](apps/pearl/README.md) | `apps/pearl` | 5176 | React + three.js | 环绕四座地标、第一人称漫游、自动观光 |
| [AirDraw 空中画板](apps/airdraw/README.md) | `apps/airdraw` | 5177 | 原生 TS + MediaPipe | 摄像头跟踪指尖绘制，比六拍照 |

每个示例的 README 记录了它的玩法、实现要点和验证方法。

## 快速开始

需要 Node.js 20+ 和 pnpm 9+。在仓库根目录安装依赖，然后启动任意一个示例：

```sh
pnpm install --frozen-lockfile

pnpm dev         # Swayline  http://localhost:5173
pnpm dev:koma    # KOMA      http://localhost:5174
pnpm dev:drinks  # 汽水铺    http://localhost:5175
pnpm dev:pearl   # 陆家嘴    http://localhost:5176
pnpm dev:airdraw # 空中画板  http://localhost:5177
```

每个命令也可以单独运行，例如 `pnpm --filter @swayline/koma dev`。端口写死在各自的 `vite.config` 里，互相不冲突，可以同时开多个终端。

## 仓库结构

```
apps/
  web/        Swayline，React 宿主
  koma/       KOMA 3D 时装展示
  drinks/     汽水铺
  pearl/      陆家嘴天际线
  airdraw/    AirDraw 空中画板
packages/
  swayline-core/   摆锤运动与几何计算，无框架依赖
  swayline-react/  SwaylineStage 与摆锤挂件组件
```

`packages/` 下的两个包只服务 Swayline，其余示例各自独立。跨包依赖统一走 `workspace:*`。

## 常用命令

在仓库根目录：

```sh
pnpm build       # 按依赖顺序构建全部包和应用
pnpm typecheck   # 类型检查
pnpm test        # 跑所有带测试的应用（AirDraw、陆家嘴）
pnpm clean       # 清理 dist 和缓存
```

测试目前只有两个应用提供：AirDraw 用 Vitest 覆盖手势判定和画板逻辑，陆家嘴用 Node 脚本检查漫游碰撞和自动观光路线。其余应用靠类型检查和构建保证一致性。

## 许可与素材

项目源代码采用 [MIT 许可证](LICENSE)。第三方素材的授权各不相同，详见各示例 README：

- KOMA 的六个 VRoid 示例模型各自的 VRM 元数据标注为 CC0，字体为 OFL。
- 陆家嘴的城区数据来自 [OpenStreetMap](https://www.openstreetmap.org/copyright)，按 ODbL 使用。
- AirDraw 内置 [MediaPipe Hand Landmarker](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) 模型。

汽水铺、陆家嘴和 KOMA 中的品牌、城市、价格和文案都是演示占位内容，未经任何一方背书。
