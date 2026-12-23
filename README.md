# AI Effects

这里收录了五个 TypeScript 网页交互作品和一个 Swift 桌面应用。每个作品都有独立的 pnpm workspace 包，可以单独启动。`site/` 是把这些作品和原创内容组织起来的个人站。

| 示例 | 目录 | 端口 | 技术栈 | 玩法 |
| --- | --- | --- | --- | --- |
| [Swayline 摆锤](apps/web/README.md) | `apps/web` | 5173 | React + SVG clip-path | 摆锤扫过屏幕时左右两幅画面交替露出 |
| [KOMA 时装展示](apps/koma/README.md) | `apps/koma` | 5174 | React + three.js + VRM | 拖转盘选角色，进入单人视图聚焦服饰细节 |
| [汽水铺](apps/drinks/README.md) | `apps/drinks` | 5175 | React + three.js | 抓罐体、摇动、选口味，实时水面折射 |
| [陆家嘴天际线](apps/pearl/README.md) | `apps/pearl` | 5176 | React + three.js | 环绕四座地标、第一人称漫游、自动观光 |
| [AirDraw 空中画板](apps/airdraw/README.md) | `apps/airdraw` | 5177 | 原生 TS + MediaPipe | 摄像头跟踪指尖绘制，比六拍照 |
| [补丁猫 Patch Cat](apps/patch-cat/README.md) | `apps/patch-cat` | 桌面版无端口，分镜用 5178 | Swift + AppKit，HTML + SVG 分镜 | 摸摸三花猫，带它沿 Dock 散步，看它跳上窗沿打盹 |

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

各网页使用不同端口，可以同时开多个终端。

### 补丁猫

要让补丁趴在其他应用的窗口上，请在装有 Swift 命令行工具的 macOS 上运行 `pnpm dev:cat`。它会编译并打开 `apps/patch-cat/dist/PatchCat.app`。从菜单栏的爪印可以暂停活动或退出。补丁叼住的是绘制的玩具箭头，系统指针仍能正常使用。

构建并启动下方的个人站后，可以在[站内试玩补丁猫](http://127.0.0.1:8315/works/patch-cat/)。点击空白处让它起跳，落地前移开指针，试试能不能让它扑空。网页仅在页面内模拟动作。

只想看最早的故事设计，可以运行 `pnpm --filter @swayline/patch-cat dev:boards`，打开 <http://localhost:5178>，点选四格分镜或按左右方向键切换。分镜中的保存按钮只用于演示。更多操作见[补丁猫指南](apps/patch-cat/README.md)，跳跃轨迹的计算见[科学案例](site/knowledge/patch-cat.md)。

## 个人站

`site/` 是 kim 的个人站，包含作品展厅、科学知识库、AI Agent 开发课、创作笔记和全站搜索，线上地址 <https://vveq5znj4s8lj.space.mcode.cn>。它是静态站点，由 `site/build.mjs` 生成到 `site/dist`。

```sh
node site/build.mjs       # 生成 site/dist（含站内演示包 live/）
node --test site/*.test.mjs   # 课程、Agent 课与实战台测试

python3 -m http.server 8315 --bind 127.0.0.1 --directory site/dist
```

构建会用各应用自己的 Vite 把站内演示打包到 `site/dist/live/`，部署时发布整个 `site/dist`。新增作品、课程、案例和笔记的写法见 [site/README.md](site/README.md)，界面与排版约定见 [site/UI-REVIEW.md](site/UI-REVIEW.md)。

## 仓库结构

```
apps/
  web/        Swayline，React 宿主
  koma/       KOMA 3D 时装展示
  drinks/     汽水铺
  pearl/      陆家嘴天际线
  airdraw/    AirDraw 空中画板
  patch-cat/  补丁猫，mac/ 中是原生桌面应用，index.html 是概念分镜
packages/
  swayline-core/   摆锤运动与几何计算，无框架依赖
  swayline-react/  SwaylineStage 与摆锤挂件组件
site/              个人站源码与构建脚本，产物在 site/dist
.deploy-src/pearl/ 陆家嘴部署用的精简源码快照，不含依赖、构建产物和数据缓存
```

`packages/` 下的两个包只服务 Swayline，其余示例各自独立。跨包依赖统一走 `workspace:*`。

## 常用命令

在仓库根目录：

```sh
pnpm build       # 构建共享包和网页，补丁猫只构建分镜到 dist/web
pnpm typecheck   # 检查提供 typecheck 脚本的包
pnpm test        # 跑所有带测试的应用（AirDraw、陆家嘴）
pnpm clean       # 清理 dist 和缓存
```

AirDraw 用 Vitest 覆盖手势判定和画板逻辑，陆家嘴用 Node 脚本检查漫游碰撞和自动观光路线。补丁猫的原生构建与自检单独在 macOS 上执行。先从爪印菜单退出旧版本，再运行以下命令。

```sh
pnpm --filter @swayline/patch-cat build:mac
apps/patch-cat/dist/PatchCat.app/Contents/MacOS/PatchCat --check
```

## 许可与素材

项目源代码采用 [MIT 许可证](LICENSE)。第三方素材的授权各不相同，详见各示例 README：

- KOMA 的六个 VRoid 示例模型各自的 VRM 元数据标注为 CC0，字体为 OFL。
- 陆家嘴的城区数据来自 [OpenStreetMap](https://www.openstreetmap.org/copyright)，按 ODbL 使用。
- AirDraw 内置 [MediaPipe Hand Landmarker](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) 模型。
- 补丁猫使用 skymary 的 [Cat 录音包](https://freesound.org/people/skymary/packs/23183/)，采用 CC0 1.0。剪辑和来源见[补丁猫声音说明](apps/patch-cat/README.md#补丁的声音)。

汽水铺、陆家嘴和 KOMA 中的品牌、城市、价格和文案都是演示占位内容，未经任何一方背书。
