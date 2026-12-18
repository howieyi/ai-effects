# KOMA · 3D 时装展示

KOMA「Character Couture · S01」—— 3D 时尚 lookbook 页面。

**首页列队 → THE CAST 转盘 → 单人 LOOKS 详情 + 购物袋抽屉**，
模特是真实的 VRM 动漫模型（VRoid 官方 CC0 样例模型），可拖拽旋转、可推镜聚焦单品。

本实现与参考实现（纯 HTML/JS 版 lookbook）在**画面、交互、数值**上保持 1:1：
版式、字体、数据、镜头参数、转盘贴图、拖拽惯性、换人转场都逐项对齐。

## 快速开始

在仓库根目录执行 `pnpm install --frozen-lockfile` 和 `pnpm dev:koma`，打开 http://localhost:5174 。浏览器需要支持 WebGL 2。也可以单独运行 `pnpm --filter @swayline/koma dev`。

```bash
pnpm --filter @swayline/koma build
pnpm --filter @swayline/koma typecheck
```

## 代码结构

```
src/
  App.tsx                  界面状态机（home / cast / look）、购物袋、键盘、加载层、舞台启动
  style.css                版式样式（与参考实现的 style.css 一致）
  data/cast.ts             ★ 角色与商品数据（与参考实现的 data.js 一致）
  ui/types.ts              购物袋条目、截图集合、取景框等类型
  three/
    KomaStage.ts           3D 舞台：镜头 rig、灯光、转盘、雾、景深、快照、热点投影
    constants.ts           舞台几何常量（转盘半径、站位半径、间距、FOV）
    proceduralTextures.ts  转盘刻度贴图（径向渐变 + 同心环 + 站位虚线圈 + 外圈刻度）
    textures.ts            半调网点大字贴图、脚底投影贴图
    vrm/loadVrm.ts         VRM 载入 + 按材质合并网格
    vrm/VrmCharacter.ts    身高归一、站姿、待机动画、眨眼、头部定位
  components/
    HomeView.tsx           首页（CTA、文案、跑马灯、悬停名牌）
    CastView.tsx           转盘页（左上文案、头像栈、箭头、巨大名字、单品角标、动作按钮）
    LookView.tsx           单人页（角色信息、商品面板、轨道控件、合计胶囊、热点标注）
    BagDrawer.tsx          购物袋抽屉与遮罩
public/models/*.vrm        6 位模特的 VRM
tools/                     VRM 许可校验与贴图压缩脚本
```

## 实现要点

**网格合并**：VRoid 把头发拆成几十上百个小网格（每位模特 60~120 次绘制调用）。
`loadVrm.ts` 会把「同材质 + 同骨架 + 同父节点」且不带表情的网格合成一个，
绘制调用降到十几个。带表情的网格（脸、五官）保持独立，[本体, 描边] 材质数组的分组也会保留。

**姿态**：VRM 导出的是 T-pose，`VrmCharacter` 用程序化姿态摆成放松站姿，
再叠加呼吸、重心晃动、视线跟随与随机眨眼。
姿态定义在「角色空间」（+X 是角色左手边，+Z 是正面），
VRM0 模型本体朝 -Z，骨骼局部坐标差一个绕 Y 的 180°，代码里统一做了换算。

**镜头**：舞台自己持有动画状态（`mix` / `look` / 转盘 `spin` / 聚焦框 / 缩放），
React 只把目标值推进来，所以转场、推镜、聚焦都是连续插值的。

**转盘**：站位半径 2.3、圆盘半径 3.35、每 60° 一位；转盘贴图是径向渐变 + 三道同心环 +
模特站位虚线圈 + 每 2° 一根的外圈刻度 + 六段 Space Mono 刻度文字。
拖拽转盘带惯性，松手后滑行并自动吸附到最近的一位。

**背景与景深**：3D 场景自己带底色——首页与转盘是米色 `#f3f1ed`，
单人页换成该角色的 `tint`；背景是一块半调网点大字板（首页 KOMA / 转盘 THE CAST /
单人页角色名，单人页为无网点白字），靠真实景深虚化。
景深用 `postprocessing` 的 `DepthOfFieldEffect`，转盘页后排模特是真的被镜头虚化的。

**截图**：头像与单品缩略图都是运行时把模特渲染到离屏 RT 再读回像素，
所以商品卡里的图和模特身上穿的是同一件、同一角度。
`frame.head` 的取景在运行时按每位模特实际头高换算。

**部位命中**：每件单品的 `frame` 同时是它的"取景框"和"身上的位置"。
舞台用它围出这块区域（模型局部空间的矩形，跟随模特旋转），投影到屏幕后
就能判断鼠标落在哪件衣服上——所以在单人页直接悬停模特的衣服/鞋子/发饰，
镜头会推近那一块，热点标注和右侧商品卡也会跟着切过去。
重叠时取离指针最近的那个部位中心，小饰品不会抢走大件的命中；
推近之后焦点会锁在当前部位，避免相邻部位把镜头抢来抢去。

## 玩法

| 操作 | 行为 |
| --- | --- |
| 首页横向拖拽画布 | 进入 THE CAST 转盘 |
| 首页点击模特 | 直接进该模特的 LOOKS 页 |
| 转盘拖拽 / `←` `→` | 转盘换人（带惯性） |
| 点击转盘上的模特 | 当前模特进 LOOKS，其他模特转过去 |
| 单人页拖拽画布 / `↺` `↻` | 旋转模特；`＋ －` 缩放 |
| 单人页 `←` `→` | 换角色（先退回转盘再推进） |
| **单人页悬停模特身上的部位** | **镜头推近到那件单品、打热点标注、高亮右侧对应商品卡** |
| **单人页点击模特身上的部位** | **锁定这次推镜（再点一次同一处取消，回到全身）** |
| 点击商品卡 | 镜头推近该单品并打热点标注 |
| 商品卡 ADD / BUY | 加入购物袋；`Esc` 逐级返回 |
| `?view=cast\|look&i=N` | 直接进入某个视图 |

调试句柄：`window.__koma = { stage, app }`。

## 改内容

角色、单品、文案都在 `src/data/cast.ts`：

```ts
{
  id: 'fuji',
  name: 'FUJI',
  kana: 'フジ',
  model: '/models/Victoria_Rubin.vrm',
  height: 1.64,                          // 3D 里的实际身高（米）
  tint: '#e9c9dc',                       // 单人页 3D 背景色
  capsule: 'LOW TIDE CAPSULE',
  role: 'GUEST HERO',
  lead: 'Soft spoken. Never unheard.',
  chips: ['Frill', 'Layered', 'Satin'],
  specs: [['CAPSULE', 'Fuji 14 · soft-knit'], ['LOOK', 'Fuji 164 m'], ['FIT', 'fitted, layered']],
  pose: { armL: [0.16, -0.98, 0.08], elbowL: 0.3 },   // 站姿微调
  products: [{
    id: 'bottom',
    name: 'Layered Mini Skirt',
    cat: 'SKIRT',
    size: 'S',
    price: 188,
    frame: { y: 0.52, h: 0.3 },          // 取景框：y=部位中心占身高比例, h=取景高度占比
  }],
}
```

`frame` 决定缩略图截哪一块，也是点击单品后镜头推过去的位置。
`head: true` 表示按该模特实际头高取景（发饰、耳环这类）。

**换模特**：把 `.vrm` 放进 `public/models/`，改 `model` 路径，再压缩贴图：

```bash
node tools/inspect-vrm.mjs public/models/*.vrm      # 校验版本与许可
node tools/optimize-vrm.mjs <原始模型目录> public/models 1024
```

## 验证

`pnpm typecheck` 和 `pnpm build` 通过即可，这个示例没有单元测试。需要人眼确认的是转盘的惯性和吸附、镜头推近到单品时的热点标注，以及商品卡缩略图和模特身上穿的服装是否一致。

## 素材与许可

- 6 位模特来自 [VRoid 官方样例模型库](https://github.com/madjin/vrm-samples)，均为 **CC0**
  （`allowedUserName: Everyone`），可自由商用。服装是模型自带的，没有额外贴图授权问题。
- 字体用 `@fontsource/unbounded`、`@fontsource/space-mono`、`@fontsource/inter`（均为 OFL），
  版本与参考实现一致（5.3.1）。

## 已知限制

- `KOMA` 品牌名、角色名、文案、价格、尺码都是占位内容，需要自行替换。
- `RESERVE THE LOOK` 只做本地状态演示，没有后端下单。
- 画布是不透明的，3D 场景自带背景；界面上不再叠 CSS 渐变或水印，背景板由 3D 负责。
