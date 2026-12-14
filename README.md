# AI Effects

用 TypeScript 和 React 实现的两个交互特效示例。

- **Swayline** 使用摆锤运动控制画面切换。运动和几何计算位于 `packages/swayline-core`，React 组件位于 `packages/swayline-react`。
- **[KOMA](apps/koma/README.md)** 是一个 3D 时装展示页。拖动转盘选择角色，进入单人视图后可聚焦服饰细节。

## 本地运行

需要 Node.js 20+ 和 pnpm 9+。在仓库根目录安装依赖，然后选择一个示例启动。

```sh
pnpm install --frozen-lockfile
pnpm dev         # Swayline
pnpm dev:koma    # KOMA，另开终端可同时运行
```

运行 `pnpm typecheck` 检查类型，运行 `pnpm build` 构建所有包和应用。

## 许可

项目源代码采用 [MIT 许可证](LICENSE)。[KOMA 的六个 VRoid 示例模型](apps/koma/public/models) 各自的 VRM 元数据标注为 CC0。
