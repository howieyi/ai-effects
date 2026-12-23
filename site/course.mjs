import { buildWorkshop } from "./workshop.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import * as agent from "./agent-curriculum.mjs";
import * as science from "./curriculum.mjs";
const no = (n) => String(n).padStart(2, "0");
const assets = (base) =>
  `<link rel="stylesheet" href="${base}css/course.css"><script type="module" src="${base}js/learn.js"></script>`;
const progress = (total) =>
  `<div class="tracker"><span>学习进度 <b data-progress>0 / ${total}</b></span><progress aria-label="本路线学习进度" value="0" max="${total}"></progress></div>`;
function lab(unit, esc) {
  const [label, min, max, step, start, unitName] = unit.control;
  const [readout, picture] = unit.draw(start, 0);
  return `<section class="lab" data-lab="${unit.slug}" data-module="${unit.module}">
 <div class="lab-head"><strong>${unit.group === "AI Agent" ? "本地模拟" : "互动实验"}</strong><span data-measure>${esc(readout)}</span></div>
 <div class="viewport"><svg viewBox="0 0 640 340" role="img" aria-label="${esc(unit.title)}动态图解">${picture}</svg></div>
 <div class="lab-tools">
 <label>${esc(label)} <output></output><input aria-label="${esc(label)}" type="range" data-suffix="${esc(unitName)}" min="${min}" max="${max}" step="${step}" value="${start}"></label>
 <div><button data-play>播放</button><button data-advance title="暂停并前进半秒" aria-label="暂停并前进半秒">+0.5s</button><select aria-label="播放速度" data-speed><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select><button data-zoom aria-pressed="false">放大</button><button data-reset>重置</button></div>
 </div><div class="tip"><b>试一试</b> ${esc(unit.experiment)}</div></section>`;
}
export async function buildCourse(ctx) {
  const slugs = new Set();
  for (const track of [science, agent])
    for (const [, , , entries] of track.chapters)
      for (const [slug] of entries) {
        if (slugs.has(slug)) throw Error("重复课程路径 " + slug);
        slugs.add(slug);
      }
  return [
    ...(await buildTrack(ctx, science)),
    ...(await buildTrack(ctx, agent)),
  ];
}
async function buildTrack({ root, dist, page, docs, markdown, esc }, track) {
  const { chapters, foundations } = track,
    ai = track === agent;
  const homeFile = ai ? "agent.html" : "knowledge.html",
    book = ai ? "agent-handbook.md" : "handbook.md";
  const courseName = ai ? "AI Agent 开发" : "科学与技术";

  const practice = ai ? await buildWorkshop(root, dist, esc) : null;
  const setup = ai ? await readFile(root + "templates/setup.html", "utf8") : "";
  const content = [],
    catalog = [],
    byId = new Map();
  const handbook = [
    "# 从零学" + courseName,
    "每章按顺序阅读。先猜一猜，再打开知识库里的同名实验验证。纸面阅读时，可先遮住思考题后的解答。",
  ];
  await mkdir(dist + "learn", { recursive: true });
  for (const [module, title, description, entries, goal] of chapters) {
    const { default: experiments } = await import(
      "./js/labs/" + module + ".js"
    );
    const chapter = {
      module,
      title,
      description,
      goal,
      number: no(catalog.length + 1),
      units: [],
    };
    catalog.push(chapter);
    handbook.push("## 第 " + chapter.number + " 章　" + title);
    if (goal) handbook.push("本章目标　" + goal);
    for (const [slug, ...caseKeys] of entries) {
      const lesson = experiments[slug];
      if (!lesson || byId.has(slug) || !/^[a-z0-9-]+$/.test(slug))
        throw Error("检查课程 " + slug);
      const md = await readFile(
        root + (ai ? "knowledge/agent/" : "knowledge/lessons/") + slug + ".md",
        "utf8",
      );
      const [heading, ...lines] = md.trim().split("\n");
      if (!heading.startsWith("# ")) throw Error("缺少标题 " + slug);
      const body = lines.join("\n").trim();
      const blocks = markdown(body);
      const related = caseKeys.map((key) => {
        const item = docs.find((d) => d.slug === key);
        if (!item) throw Error("找不到案例 " + key);
        return item;
      });
      const unit = {
        ...lesson,
        blocks,
        related,
        slug,
        module,
        number: no(content.length + 1),
        topic: title,
        category: ai ? courseName : "基础知识",
        group: ai ? "AI Agent" : "知识",
        href: "learn/" + slug + "/",
        image: "learn/" + slug + "/diagram.svg",
        tags: [title, lesson.concept, ...related.map((d) => d.title)],
      };
      if (ai) unit.practice = practice(unit.number, unit.title);
      byId.set(slug, unit);
      chapter.units.push(unit);
      content.push(unit);
      const handout = [
        heading,
        body,
        "## 动手验证",
        lesson.experiment,
        ...(unit.practice?.handout || []),
        "## 一句话记住",
        lesson.concept,
        "## 想一想",
        lesson.question,
        "**解答**　" + lesson.answer,
      ].join("\n\n");
      handbook.push(handout.replace(/^#/gm, "###"));
      await writeFile(dist + "learn/" + slug + ".md", handout + "\n");
      await mkdir(dist + unit.href, { recursive: true });
      if (ai)
        await writeFile(
          dist + unit.href + unit.practice.filename,
          unit.practice.source,
        );
      const snapshot = lesson.draw(lesson.control[4], 1.45)[1];
      await writeFile(
        dist + unit.href + "diagram.svg",
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 340" fill="none" font-family="sans-serif"><defs><pattern id="paper" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" stroke="#203045"/></pattern></defs><rect width="640" height="340" fill="#091624"/><rect width="640" height="340" fill="url(#paper)"/><g transform="translate(32 20) scale(.90)">${snapshot}</g></svg>`,
      );
    }
  }
  await writeFile(dist + "knowledge/" + book, handbook.join("\n\n") + "\n");
  const row = (u, active) =>
    `<a data-unit="${u.slug}" href="${active ? "../" : "learn/"}${u.slug}/" ${active === u.slug ? 'aria-current="page"' : ""} ${active ? "" : 'data-keywords="' + esc(u.summary + u.concept + u.blocks.join("").replace(/<[^>]*>/g, "")) + '"'}><b>${u.number}</b><span>${esc(u.title)}</span><i aria-hidden="true"></i></a>`;
  const listings = catalog
    .map(
      (
        ch,
      ) => `<section class="chapter" id="chapter-${ch.module}"><div class="paper">
 <div class="ch-title"><div><small>CHAPTER ${ch.number} <span data-chapter-progress></span></small><h3>${ch.title}</h3></div><img src="img/subject-${ch.module}.svg" alt=""></div>
 <p>${ch.goal || ch.description}</p><div class="units">${ch.units.map((u) => row(u)).join("")}</div></div></section>`,
    )
    .join("");
  const home = `<div class="course" data-course="${ai ? "agent" : "science"}">
 <nav class="tracks" aria-label="学习路线"><a href="knowledge.html" ${ai ? "" : 'aria-current="page"'}>科学与技术</a><a href="agent.html" ${ai ? 'aria-current="page"' : ""}>AI Agent 开发</a><a href="agent-project.html">客服实战台 ↗</a></nav>
 <section class="welcome"><div><div class="overline">${ai ? "AI AGENT · 交互课程" : "INTERACTIVE SCIENCE"}</div>
 ${ai ? `<h1>从零开发 AI Agent</h1><p>模型能读懂“帮我退货”，谁来查订单、核对政策、创建工单？跟着一笔退货申请，从第一次调用学到系统上线。</p>` : `<h1>科学与技术知识库</h1><p>从一个点的位置开始，理解运动、光和数字世界。<br>每节一个问题，用实验找到答案。</p>`}
 <div class="start"><a data-start href="${content[0].href}">从第一节开始 →</a>${progress(content.length)}</div>
 <div class="quickjump"><a href="#syllabus">查看全部章节 ↓</a>${ai ? '<a href="#setup">项目入门与下载 ↓</a>' : ""}</div>
 </div>${
   ai
     ? `<div class="orbit" data-lab="agent-loop" data-module="agent-loop">
 <div><strong>已有资料越多，查询越少吗？</strong><button data-play>播放</button></div>
 <svg viewBox="0 0 640 340" role="img" aria-label="模型请求与工具返回"></svg>
 <label>已有证据<input type="range" min="0" max="2" step="1" value="0" data-suffix=" 条" aria-label="已有证据"><output></output></label>
 </div>`
     : `<div class="orbit" data-lab="orbit">
 <div><strong>圆周运动怎样画出波形？</strong><button data-play>播放</button></div>
 <svg viewBox="0 0 640 254" role="img" aria-label="匀速转动点与高度变化"></svg>
 <label>转一圈用时 <input type="range" min="1" max="6" step=".5" value="3" data-suffix=" 秒" aria-label="旋转周期"><output></output></label>
 </div>`
 }</section>
 ${setup}
 <div class="lessons-heading" id="syllabus"><h2>学习路线 <small data-match-count aria-live="polite">${catalog.length} 章 · ${content.length} 节</small></h2>
 <div><a href="knowledge/${book}" download>下载讲义 ↓</a><input data-search aria-label="搜索知识点" type="search" placeholder="搜索知识点"></div></div>
 <div class="chapters">${listings}</div>
 <p data-empty hidden role="status">没有匹配的知识点。试试${ai ? "「模型」「工具」或「审批」" : "「速度」「折射」或「像素」"}。<button data-clear-search>清空搜索</button></p>
 <section class="examples" id="cases"><h2>${ai ? "综合实践" : "应用案例"}</h2><div>${ai ? '<a href="agent-project.html">调试客服 Agent ↗</a><a href="js/support-agent.mjs" download>下载独立工具调用示例 ↓</a>' : docs.map((d) => `<a href="${d.href}">${esc(d.title)} ↗</a>`).join("")}</div></section>
 </div>`;
  await page(
    homeFile,
    ai ? courseName : "知识库",
    "知识库",
    home,
    ai
      ? "从模型调用到客服 Agent，" + content.length + " 节交互实验。"
      : undefined,
    assets(""),
  );
  for (const [index, u] of content.entries()) {
    const nav = catalog
      .map(
        (ch) =>
          `<details ${ch.module === u.module ? "open" : ""}><summary>${ch.number}　${ch.title}</summary><div class="units">${ch.units.map((n) => row(n, u.slug)).join("")}</div></details>`,
      )
      .join("");
    const prev = content[index - 1],
      next = content[index + 1];
    const intro = (foundations[u.slug] || [])
      .map((id) => {
        const prerequisite = byId.get(id);
        if (!prerequisite || Number(prerequisite.number) >= index + 1)
          throw Error("检查前置知识 " + id);
        return `<a href="../${id}/">${esc(prerequisite.title)}</a>`;
      })
      .join("");
    const body = `<div data-course="${ai ? "agent" : "science"}" data-lesson="${u.slug}" class="lesson">
     <aside><a href="../../${homeFile}">← ${courseName}</a>${progress(content.length)}<button data-menu aria-controls="lesson-menu" aria-expanded="false" hidden>目录</button><nav id="lesson-menu" aria-label="课程目录">${nav}</nav></aside>
     <div class="reader">
     <div class="crumb"><a href="../../${homeFile}#chapter-${u.module}">${u.topic}</a>　/　第 ${u.number} 节</div>
     <h1>${esc(u.title)}</h1>
     ${intro ? `<div class="requires">先了解 ${intro}</div>` : ""}
     ${ai ? '<a class="jumpcode" href="#code">动手写代码 ↓</a>' : ""}
     ${u.blocks[0]}${lab(u, esc)}
     ${u.blocks.slice(1).join("\n")}
     ${u.practice?.html || ""}
     <div class="takeaway"><strong>记住这一点</strong>${esc(u.concept)}</div>
     <div class="think"><h2>想一想</h2><p>${esc(u.question)}</p><details><summary>查看解答</summary><p>${esc(u.answer)}</p></details></div>
     ${u.related.length ? `<div class="use"><h2>在实际案例中看应用</h2>${u.related.map((d) => `<a href="../../${d.href}"><img loading="lazy" src="../../${esc(d.image)}" alt=""><span>${esc(d.title)}</span>↗</a>`).join("")}</div>` : ""}
     ${ai ? `<p><a href="../../agent-project.html">去实战台观察客服 Agent 执行过程 ↗</a></p>` : ""}
     <div class="mark"><button data-complete>标记为已学完</button><a href="../${u.slug}.md" download>下载本节 ↓</a></div>
     <nav class="steps" aria-label="前后课程"><a rel="prev" href="${prev ? "../" + prev.slug + "/" : "../../" + homeFile}">← ${prev ? esc(prev.title) : courseName}</a><a rel="next" href="${next ? "../" + next.slug + "/" : ai ? "../../agent-project.html" : "../../" + homeFile}">${next ? esc(next.title) : ai ? "进入客服实战台" : "返回学习路线"} →</a></nav>
     </div></div>`;
    await page(
      u.href + "index.html",
      u.title,
      "知识库",
      body,
      u.summary,
      assets("../../") +
        (ai
          ? '<script type="module" src="../../js/practice.js"></script>'
          : ""),
    );
  }
  return content;
}
