# 陆家嘴天际线 · 3D 观景导览

在同一片城区观看金茂大厦、上海环球金融中心、上海中心大厦和东方明珠。选楼后可切换入口、整栋、塔冠，也可以拖动「沿立面近看」选择高度。右上角「只看单楼」隐藏其他建筑，「全景观看」收起面板。

![陆家嘴实机画面](previews/skyline.jpg)

```sh
pnpm dev:pearl   # 在仓库根目录运行，默认端口 5176
```

## 第一人称漫游

选中地标，再点楼层即可进入。各层的可走区域由窗、墙、栏杆、展台、柱子和家具划定。右上角小地图的亮色区域表示可走地面，箭头显示当前位置和朝向。

| 建筑 | 代表性楼层 |
| --- | --- |
| 金茂大厦 · 420.5 m | [56F 中庭酒廊](previews/jin-56.jpg)仰望螺旋回廊，87F 九重天酒廊绕吧台看夜景，[88F 观光厅](previews/atrium.jpg)俯瞰中庭 |
| 上海环球金融中心 · 492 m | [94F 观光大厅](previews/sw-94.jpg)参观建筑模型，97F 观光天桥看玻璃天窗，[100F 观光天阁](previews/skywalk.jpg)从玻璃地面俯看下方天桥 |
| 上海中心大厦 · 632 m | [52F 朵云书院](previews/bookstore.jpg)穿行书架和阅读区，118F 观光厅环窗看城市，[126F 上海慧眼](previews/eye.jpg)绕行阻尼器上方的展廊 |

- **桌面** 用 WASD 或方向键前后左右移动，Shift 加速，Q / E 转向。拖动画面环顾，滚轮缩放。
- **手机** 拖动左侧摇杆行走，另一只手滑动画面转向，双指缩放。收起导览后仍可行走。
- **换层和复位** 点击另一楼层直接切换，再点当前楼层回到起点。Esc 先退出全景观看，再退出室内。
- **验证** 在仓库根目录运行 `pnpm --filter @swayline/pearl test`，检查九层起点、方向、对角移动速度、碰撞与沿墙滑动。

每栋楼重建三个代表性室内空间，楼层间通过菜单切换。细部、灯光、广场、室内尺寸及陈设按公开资料近似建模，金茂 56F、87F 的标高为估算值。环球金融中心按历史观光空间表现。场景不代表实际开放状态或实地导航路线。室内隐藏本楼外壳，单楼环绕时暂时隐藏遮挡主体的邻塔。

楼层参考包括[上海金茂君悦大酒店](https://www.hyatt.com/grand-hyatt/en-US/shagh-grand-hyatt-shanghai/dining)、[环球金融中心项目手册第 6 页](https://swfc-shanghai.com/pdf/swfc_project_brochure_cn.pdf#page=6)、[上海中心空中大堂](https://www.shanghaitower.com/skylobby.html)及[人民网对上海慧眼的介绍](https://sh.people.com.cn/n2/2022/0105/c134768-35082581.html)。

建模参考包括 [SOM 金茂大厦](https://www.som.com/projects/jin-mao-tower/)、[环球金融中心项目手册](https://swfc-shanghai.com/pdf/swfc_project_brochure_cn.pdf)、[Gensler 上海中心](https://www.gensler.com/projects/shanghai-tower)及[幕墙设计说明](https://www.gensler.com/uploads/document/242/file/Shanghai_Tower_Facade_Design_Process_11_10_2011.pdf)。

## 东方明珠导览

- **外观**：拖动环绕塔体，滚轮或双指缩放；闲置时镜头缓慢自转。
- **聚焦楼层**：点左侧列表，或点塔上的楼层标签（`263 m 主观光层` 这样的胶囊），镜头会环绕到该层并出现一圈聚焦环。
- **进入观景**：点「进入观景视角」，镜头飞入该层；在观景层里拖动环顾，滚轮缩放视野。
- **换层**：观景时点其他楼层，会经一次淡出淡入切过去；`↑` / `↓` 键也可以逐层切换，`Esc` 返回塔外。
- **时间**：白天 / 黄昏 / 夜晚三档，天色、灯光和窗灯连续过渡。

## 六层分别看什么

| 标高 | 楼层 | 观赏效果 |
| --- | --- | --- |
| 0 m | 城市广场 | 站在塔底平视黄浦江与外滩；拖动回头，仰望立柱、斜撑和下球体 |
| 90 m | 下球体观光层 | 从下球体向外平视江面、游船和陆家嘴楼群 |
| 259 m | 悬空观光廊 | 全透明玻璃地板，垂直俯瞰塔底和黄浦江 |
| 263 m | 主观光层 | 360° 环视，地面有罗盘；外滩与陆家嘴同框 |
| 267 m | 旋转餐厅 | 站位在餐桌旁，随转台缓慢绕塔旋转，窗景依次扫过两岸 |
| 351 m | 太空舱 | 全塔最高的观光层，视野越过周边高楼 |

## 模型依据

按公开资料中的尺寸建模（1 单位 = 1 米）：

- 总高 468 m，主体结构 350 m，天线桅杆 118.7 m。
- 3 根直径 9 m 的立柱，3 根直径 7 m、与地面成 60° 的斜撑。
- 下球体直径 50 m，上球体直径 45 m，太空舱直径 16 m，中间 5 个小球。
- 259 m 悬空观光廊宽 2.15 m、环长约 150 m；263 m 主观光层；267 m 旋转餐厅；351 m 太空舱；90 m 下球体观光层。

以下为示意取值，不是测绘数据：各球体的球心标高、立柱间距、桅杆分段。

尺寸数据核对自百度百科「东方明珠广播电视塔」条目（<https://baike.baidu.com/item/东方明珠广播电视塔/318179>）与上海广播电视台的景点介绍（<https://www.smg.cn/review/201603/0164124.html>）。

## 城区数据

周边城区的建筑轮廓、道路、绿地、水体和黄浦江中心线来自 [OpenStreetMap](https://www.openstreetmap.org/copyright)，© OpenStreetMap 贡献者，按 [ODbL](https://www.openstreetmap.org/copyright) 授权使用。数据只用作位置与尺寸的校准：楼体、立面贴图、道路和树木仍全部由程序生成，没有引入外部模型或贴图文件。

- 原点是 OSM 里东方明珠轮廓的质心（31.241894, 121.495262），+X 向东、+Z 向南，1 单位 = 1 米。
- 建筑按轮廓拉伸；高度优先取 OSM 的 `height`，其次是 `building:levels`，再按公开资料补齐知名高楼，其余按类型和占地面积估算。
- 四座地标的位置和朝向取自 OSM 轮廓，造型仍是手写模型；和平饭店、江海关大楼、汇丰银行大楼旧址、中国银行大楼和上海大厦按公开资料加了屋顶特征。
- 轮廓范围以外用程序生成的楼群补远景。

更新数据（原始文件写入 `.osm/`，整理结果写入 `src/data/osm.json`）：

```sh
node scripts/fetch-osm.mjs    # 从 Overpass API 下载，公共实例繁忙时会自动重试
node scripts/build-osm.mjs    # 投影、分类、估算高度，并输出调试图 .osm/debug.svg
```

## 截图机位

地址栏参数可以直达指定机位，方便核对渲染效果：`?view=skyline|pearl|jinmao|swfc|shanghai&shot=overview|base|crown&time=day|dusk|night&ui=0`，`&cam=theta,phi,radius,x,y,z` 直接指定外观机位（角度为弧度，其余为米）。`node scripts/shots.mjs 名称=查询串` 用无头 Chrome 把这些机位拍到 `.shots/`。

## 代码结构

```
src/
  data/floors.ts        楼层与地标数据
  data/towers.ts        三座地标的坐标、高度与观景层参数
  data/osm.json         由 scripts/build-osm.mjs 生成的城区数据
  three/
    district.ts         楼体切换、取景和室内场景缓存
    rooms.ts            观景层入口、起点和特色机位
    walk.ts             第一人称移动、局部坐标和碰撞
    jinRooms.ts         金茂中庭与九重天酒廊
    swRooms.ts          环球金融中心观光大厅与观光天桥
    shRooms.ts          朵云书院与上海慧眼
    jinmao.ts           金茂大厦与酒店中庭
    swfc.ts             上海环球金融中心与观光天阁
    shanghai.ts         上海中心双层幕墙与上海之巅
    plazas.ts           楼下广场、绿化、车道与路灯
    tower.ts            塔体外观：塔座、立柱、斜撑、球体、悬空廊、桅杆、广场
    interiors.ts        各层室内：观景厅、旋转餐厅、太空舱
    city.ts             城区：真实轮廓的楼体、道路、绿地、水面、行道树与游船
    facades.ts          程序生成的立面贴图（白天固有色、窗灯、粗糙度 / 金属度、法线）
    footprints.ts       轮廓拉伸、屋顶设备
    flat.ts             贴地多边形与带状道路的拼装
    sky.ts              天穹、星空、日光与三个时刻的环境
    rig.ts              镜头：外观环绕、观景环顾、飞行过渡
    PearlStage.ts       舞台：渲染、后期、标签、楼层与时刻的编排
  App.tsx               界面：楼层列表、详情、时刻切换、读数
scripts/
  fetch-osm.mjs         下载 OpenStreetMap 原始数据
  build-osm.mjs         整理成 src/data/osm.json
  shots.mjs             无头 Chrome 截图
```

塔体、室内和城区全部由程序生成，没有外部模型或贴图文件；城区的位置与尺寸数据来自 OpenStreetMap。
