# kim 个人站

在仓库根目录安装工作区依赖后，运行以下命令构建和预览。请通过 HTTP 访问，页面使用 ES 模块。

```sh
node site/build.mjs
python3 -m http.server 8315 --bind 127.0.0.1 --directory site/dist
```

部署时发布完整的 `site/dist`，包括 `live` 下的模型和脚本。构建会重建此目录。

## 云脊和棉花羊

- [云脊过山车](http://127.0.0.1:8315/works/coaster/)在展厅静音自动演示，进入作品后手动发车。按 1–4 切换场景。预览专用参数为 `?preview&scene=fuji`，完整体验保留控制栏和音效。配套[落差与速度案例](knowledge/coaster.md)。
- [棉花羊](http://127.0.0.1:8315/works/patch-lamb/)支持摸头、喂草、散步、打盹和拖动。动作图集由原生版导出，更新方式见 [main.swift](patch-lamb/main.swift)。配套[步态案例](knowledge/patch-lamb.md)。
- `local-works.mjs` 生成独立下载包。过山车包包含独立 TypeScript 配置，在解压目录安装依赖后运行 `pnpm dev`。棉花羊包包含桌面源码，解压后运行 `bash mac/build.sh`。站点不分发本机签名的应用。

## 补丁猫的两个入口

启动本站后，在[作品展厅](http://127.0.0.1:8315/gallery.html#work-patch-cat)选择补丁猫，进入[作品页](http://127.0.0.1:8315/works/patch-cat/)。网页体验可以摸头、拖动、散步、打盹和扑箭头，也可切换到早期四格分镜。要让猫在桌面上散步、追逐指针或跳到其他应用的窗沿，请按页面上的 macOS 说明下载源码包，在本机编译。仓库用户也可以直接运行 `pnpm dev:cat`，详见[桌面版指南](../apps/patch-cat/README.md)。

作品和[科学案例](knowledge/patch-cat.md)共用短路径 `patch-cat`。维护时可以打开[案例页](http://127.0.0.1:8315/knowledge/patch-cat/)，核对跳跃图解和返回展厅的链接。网页分镜源文件为 [index.html](../apps/patch-cat/index.html)，桌面版使用 [Leap.swift](../apps/patch-cat/mac/Leap.swift) 计算起跳和落地轨迹。

网页适配在 `site/patch-cat/`。构建脚本 `patch-cat.mjs` 生成 `live/patch-cat/` 与 `patch-cat.zip`，只打包项目源码、说明、素材和许可，不分发临时签名的应用。动作图集由原生绘制函数离线导出，普通站点构建不依赖 macOS。当原生造型变化后，可在 Mac 上从仓库根目录重新生成。

```sh
swiftc -swift-version 5 apps/patch-cat/mac/{CatArt,ProfileHead,Walk}.swift site/patch-cat/main.swift -o /tmp/patch-export
/tmp/patch-export site/patch-cat/poses.png
```

## 添加作品

在 `works.config.mjs` 复制一条记录，使用唯一的英文短路径作为 slug。第一条是默认展品。poster 是横版封面，cover 是详情截图，tint 控制背景线条与光晕。独立部署的网页作品通过 demo 指向线上体验地址。桌面作品可参考补丁猫，另提供站内网页演示和原生运行说明。

- 站内演示可设置 app，对应仓库的 apps 子目录。构建器用应用自己的 Vite 生成独立预览包，默认采用相对资源路径。若应用依赖专用构建配置或绝对路径，请检查 previews.mjs 的适配。
- query 可设置初始场景。需要自动操作时，在 js/choreography.js 增加对应逻辑。只在 css/live.css 调整演示构图，保留完整应用的控制界面。
- 省略 app 时直接嵌入 demo，目标页面需要允许嵌入且能自行演示。展厅预览禁用相机、麦克风，只有进入体验后才可以申请权限。

## 添加基础知识

[本地学习目录](knowledge/README.md) 按概念安排学习顺序。用下面的流程新增一节课，课程可以独立存在，无需关联作品。

1. 新建 `knowledge/lessons/<slug>.md`。一级标题使用知识点名，第一段从日常现象提出问题。支持二级标题、段落、短横线列表、行内代码、加粗与 HTTPS 链接。块之间留空行，附延伸阅读与简化条件。
2. 在 `js/labs/<章节模块>.js` 导出对应的对象。字段说明见 `js/labs/shared.js`，现成示例是 `math.js` 的 coordinates。draw(value,time) 接收参数和经过的秒数，返回读数与 SVG 内容。画布为 640 × 340，输出仅使用可信本地数据。播放速度、暂停、重置与移动端放大由 `js/learn.js` 管理。
3. 在 `curriculum.mjs` 把条目插入对应章节，填入 slug 和零个或多个应用案例 ID。foundations 可指定前置课，必须排在当前课程之前。若增加章节，还需添加 `img/subject-<章节模块>.svg`。同步维护本地阅读目录。
4. 执行 `node site/build.mjs` 和 `node --test site/*.test.mjs`。构建会生成 `learn/<slug>/`、单节下载、整套讲义、静态图解、知识索引与案例反向链接。课程进度由浏览器 localStorage 保存，仅在当前浏览器和同一站点生效。

## 添加应用案例与笔记

- 案例文档放在 `knowledge/<slug>.md`。向 knowledge.config.mjs 注册案例，work 可关联展厅作品，figure 对应 js/figures.js 的案例示意图。原有 `knowledge/<slug>/` 地址不变。案例不进入首页知识列表，可通过知识库底部、关联课或全站索引访问。
- 在 content.config.mjs 追加笔记。category 生成筛选项，paragraphs 为纯文本数组，work 可选，关联作品后可直接回到展厅。图片路径相对于 site。笔记列表是 notes.html，详情位于 posts/短路径/。列表每行显示缩略图、作品名、标题、摘要和阅读时间，整行可点；image 缺省时用关联作品的封面。
- 首页与站内搜索分别由 index.html 和 archive.html 提供。精选顺序在 site.config.mjs 的 featured 中调整。作品演示链接使用 gallery.html#work-短路径。旧首页作品锚点仍会跳转。全站搜索索引 search.json 在构建时生成，按 ⌘ K / Ctrl K 可快速跳转。

## 新增内容类型

在 site.config.mjs 的 collections 中加入如下结构。构建器将生成新栏目导航、列表、分类、详情页和全站索引条目。导航顺序在 navigation 中配置。修改配置后重新构建。

```js
{
  slug: "tools",
  title: "工具箱",
  label: "TOOLS",
  items: [{
    slug: "camera",
    category: "图形工具",
    title: "透视相机",
    summary: "调整相机距离并观察投影。",
    paragraphs: ["在焦距固定时，距离翻倍，正面投影的高度减半。"],
    work: "pearl",
  }]
}
```

为每个栏目和同栏文章选用唯一的英文小写字母、数字和连字符短路径。独立文章可用 image 指定图片。新增内容很多时，可以将 items 单独移入模块再导入。

## 扩展 AI Agent 开发课

[课程目录](knowledge/agent/README.md)与科学课共用页面和动画播放器，分别保存进度。入口为 `agent.html`，在 `agent-curriculum.mjs` 定义章节、目标和先修关系。新课需要唯一的 slug、`knowledge/agent/<slug>.md` 讲义和 `js/labs/agent-*.js` 中的同名实验。新章节还需 `img/subject-<模块名>.svg`。更新本地目录后重新构建，运行 `node --test site/*.test.mjs`。

`agent-project.html` 使用 `js/support-agent.mjs` 的内存模拟，普通浏览器访问不会调用模型。运行 `node site/js/support-agent.mjs --test` 可离线验证。可选的 `--live` 只读演示需要在本机设置 OPENAI_API_KEY 和 OPENAI_MODEL，会向 OpenAI 发送虚构问题并可能计费。请勿在站点中存储密钥。

### 每节配套的编程项目

从 [workshop/README.md](workshop/README.md) 开始。编号文件包含四行教学说明、可复用函数、分界行和单节示例。构建时 `workshop.mjs` 逐节拼接并执行本地代码，把参考输出、补写练习、单文件快照和整套讲义写入 dist。打包需要系统命令 zip。每道补写题在 `exercises.mjs` 指定唯一的代码片段、提示和另一组输入。调整课序时同步核对编号、依赖和题目。

网页编辑器在沙箱页面内用临时 Worker 执行，不发送代码给服务器。站点托管需允许同站 iframe 和 blob Worker。项目包使用 Node.js 20+，无需安装 npm 依赖。发布前可以用 `node --test site/*.test.mjs` 检查静态页面和可运行代码。

## 设计与排版

[界面审阅记录](UI-REVIEW.md)列出了各页面的布局决策、响应式检查点与维护入口。点击全站搜索或按 ⌘ K / Ctrl K 快速跳转，完整索引支持筛选和视图切换。
