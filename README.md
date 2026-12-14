# AI Effects

用 TypeScript 和 React 实现的四个交互特效示例。

- **[汽水铺](apps/drinks)** 使用三维罐体和实时水面渲染，支持拖动、切换四款国产汽水概念包装和自选混装。
- **Swayline** 使用摆锤运动控制画面切换。运动和几何计算位于 `packages/swayline-core`，React 组件位于 `packages/swayline-react`。
- **[KOMA](apps/koma/README.md)** 是一个 3D 时装展示页。拖动转盘选择角色，进入单人视图后可聚焦服饰细节。
- **[东方明珠](apps/pearl/README.md)** 是东方明珠广播电视塔的 3D 模型。可以环绕塔体，逐层进入 0 米、90 米、259 米、263 米、267 米、351 米的观景视角，并切换白天、黄昏和夜晚。

## 本地运行

需要 Node.js 20+ 和 pnpm 9+。在仓库根目录安装依赖，然后选择一个示例启动。

```sh
pnpm install --frozen-lockfile
pnpm dev         # Swayline
pnpm dev:koma    # KOMA，另开终端可同时运行
pnpm dev:drinks  # 汽水铺
pnpm dev:pearl   # 东方明珠
```

运行 `pnpm typecheck` 检查类型，运行 `pnpm build` 构建所有包和应用。

## 许可

项目源代码采用 [MIT 许可证](LICENSE)。[KOMA 的六个 VRoid 示例模型](apps/koma/public/models) 各自的 VRM 元数据标注为 CC0。
