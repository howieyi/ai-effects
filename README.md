# AI Effects

用 TypeScript 实现的五个交互特效示例。

- **[AirDraw 空中画板](apps/airdraw)** 用摄像头跟踪指尖，伸食指绘制、比 V 抬笔，也可以比六拍照、翻看本地照片墙。
- **[汽水铺](apps/drinks)** 使用三维罐体和实时水面渲染，支持拖动、切换四款国产汽水概念包装和自选混装。
- **Swayline** 使用摆锤运动控制画面切换。运动和几何计算位于 `packages/swayline-core`，React 组件位于 `packages/swayline-react`。
- **[KOMA](apps/koma/README.md)** 是一个 3D 时装展示页。拖动转盘选择角色，进入单人视图后可聚焦服饰细节。
- **[陆家嘴天际线](apps/pearl/README.md)** 可以环绕金茂大厦、上海环球金融中心、上海中心大厦与东方明珠，近看幕墙、进入观景层，并切换白天、黄昏和夜晚。

## 本地运行

需要 Node.js 20+ 和 pnpm 9+。在仓库根目录安装依赖，然后选择一个示例启动。

```sh
pnpm install --frozen-lockfile
pnpm dev         # Swayline
pnpm dev:koma    # KOMA，另开终端可同时运行
pnpm dev:airdraw # 空中画板
pnpm dev:drinks  # 汽水铺
pnpm dev:pearl   # 陆家嘴天际线
```

运行 `pnpm typecheck` 检查类型，运行 `pnpm build` 构建所有包和应用。

## 许可

项目源代码采用 [MIT 许可证](LICENSE)。[KOMA 的六个 VRoid 示例模型](apps/koma/public/models) 各自的 VRM 元数据标注为 CC0。
