import { readFile, writeFile, mkdir, cp } from "node:fs/promises";
import { buildCourse } from "./course.mjs";
import knowledge from "./knowledge.config.mjs";
import posts from "./content.config.mjs";
import works from "./works.config.mjs";
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const inline = (s) =>
  esc(s)
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>',
    )
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
function markdown(md) {
  return md
    .trim()
    .split(/(```[^\n]*\n[\s\S]*?\n```)/g)
    .flatMap((chunk, i) => (i % 2 ? [chunk] : chunk.trim().split(/\n\s*\n/)))
    .filter(Boolean)
    .map((block) => {
      if (block.startsWith("```"))
        return (
          "<pre><code>" +
          esc(block.slice(block.indexOf("\n") + 1, -4)) +
          "</code></pre>"
        );
      if (block.startsWith("## "))
        return "<h2>" + inline(block.slice(3)) + "</h2>";
      if (block.startsWith("- "))
        return (
          "<ul>" +
          block
            .split(/\n- /)
            .map((line) => "<li>" + inline(line.replace(/^- /, "")) + "</li>")
            .join("") +
          "</ul>"
        );
      return "<p>" + inline(block) + "</p>";
    });
}
import {
  navigation as sections,
  collections,
  featured,
} from "./site.config.mjs";
const svg = (d) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const arrow = svg("M5 19 19 5H6m13 0v13");
export function nav(active, root = "") {
  return `<script type="module" src="${root}js/identity.js"></script><div class="mast" id="top"><div class="bar wrap">
 <a class="logo" href="${root}./"><svg viewBox="0 0 36 36"><path d="M18 0v36M0 18h36M9 2.4l18 31.2M2.4 9l31.2 18M9 33.6 27 2.4M2.4 27 33.6 9" stroke-width="4.5"/></svg>kim</a>
 <nav aria-label="主导航">${sections.map(([title, url]) => `<a href="${esc(root + url)}" ${active === title ? 'aria-current="page"' : ""}>${esc(title)}</a>`).join("")}</nav>
 <div class="tools"><a href="${root}archive.html" aria-label="搜索全站" aria-haspopup="dialog" data-finder>${svg("M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0")}<kbd>⌘ K</kbd></a><a href="https://github.com/howieyi" target="_blank" rel="noopener">GitHub ${arrow}</a></div></div></div>`;
}
// Keep phrases together when a case-study headline wraps on narrow screens.
function headline({ title, wrapBefore = [] }) {
  if (!wrapBefore.length) return esc(title);
  const offsets = [0];
  for (const phrase of wrapBefore) {
    const at = title.indexOf(phrase, offsets.at(-1) + 1);
    if (at > 0) offsets.push(at);
  }
  return offsets
    .map(
      (start, i) =>
        `<span class="phrase">${esc(title.slice(start, offsets[i + 1]))}</span>`,
    )
    .join("");
}
function tile(item) {
  return `<a href="${item.href}" class="tile" ${item.draw ? `data-sequence="${item.number}" data-preview="${item.module}" data-unit-id="${item.slug}"` : ""} data-group="${esc(item.group)}" data-list="${esc(item.back?.slice(6) || "")}" data-keywords="${esc([item.group, item.href, ...(item.tags || [])].join(" "))}">
 <div class="paper"><div class="media">${item.image ? `<img src="${esc(item.image)}" alt="" loading="lazy">` : ""}</div>
 <div class="tile-copy"><span>${esc(item.category)}${item.topic && item.topic !== item.category ? "　/　" + esc(item.topic) : ""}</span><h3>${esc(item.title)} ${arrow}</h3><p>${esc(item.summary)}</p></div></div></a>`;
}
// 笔记列表包含作品缩略图、标题、摘要与阅读时长。
function entry(item) {
  const work = workOf(item);
  const paragraphs = item.paragraphs ?? [];
  const minutes = Math.max(
    1,
    Math.ceil((item.summary + paragraphs.join("")).length / 380),
  );
  return `<a href="${item.href}" class="entry" data-group="${esc(item.category)}" data-keywords="${esc(paragraphs.join(" "))}">
 ${item.image ? `<img class="thumb" src="${esc(item.image)}" alt="" loading="lazy">` : ""}
 <span class="body"><span class="meta"><b>${esc(item.category)} · </b>${work ? esc(work.title) + " · " : ""}约 ${minutes} 分钟</span><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p></span>
 <span class="go" aria-hidden="true">${arrow}</span></a>`;
}
const tabs = (groups) =>
  ["全部", ...new Set(groups)]
    .map((name, i) => `<button aria-pressed="${i === 0}">${esc(name)}</button>`)
    .join("");
const workOf = (d) => works.find((w) => w.slug === d.work);
export async function buildHub(root, dist) {
  const template = (name) =>
    readFile(root + "templates/" + name + ".html", "utf8");
  const base = await template("page"),
    postTpl = await template("post");
  async function page(
    path,
    title,
    active,
    body,
    description = "kim 的个人站，分享科学知识、创意编程、交互作品和开发笔记。",
    extra = "",
  ) {
    const prefix = "../".repeat(path.split("/").length - 1);
    const html = base
      .replaceAll("{{root}}", prefix)
      .replace("{{title}}", esc(title))
      .replace("{{description}}", esc(description))
      .replace("<!--NAV-->", nav(active, prefix))
      .replace("<!--EXTRA-->", extra)
      .replace("<!--BODY-->", body);
    await mkdir(dist + path.slice(0, path.lastIndexOf("/") + 1), {
      recursive: true,
    });
    await writeFile(dist + path, html);
  }
  const docs = [];
  for (const d of knowledge) {
    if (!/^[a-z0-9-]+$/.test(d.slug) || docs.some((doc) => doc.slug === d.slug))
      throw Error("无效知识路径 " + d.slug);
    const source = root + "knowledge/" + d.slug + ".md",
      md = await readFile(source, "utf8");
    const [heading, ...lines] = md.split("\n");
    if (!heading.startsWith("# ") || (d.work && !workOf(d)))
      throw Error("检查标题或作品关联 " + d.slug);
    docs.push({
      ...d,
      title: heading.slice(2),
      blocks: markdown(lines.join("\n")),
      image: d.image ?? workOf(d)?.poster,
      category: "应用案例",
      group: "案例",
      href: "knowledge/" + d.slug + "/",
    });
    await mkdir(dist + "knowledge/", { recursive: true });
    await cp(source, dist + "knowledge/" + d.slug + ".md");
  }
  const lessons = await buildCourse({ root, dist, page, docs, markdown, esc });
  await page(
    "agent-project.html",
    "客服 Agent 实战台",
    "知识库",
    await template("agent-project"),
    "逐步调试一笔退货申请，观察工具、审批与超时恢复。",
    '<link rel="stylesheet" href="css/agent-project.css"><script type="module" src="js/agent-project.js"></script>',
  );
  const notes = posts.map((p) => ({
    ...p,
    group: "笔记",
    topic: workOf(p)?.title || p.category,
    image: p.image ?? workOf(p)?.poster,
    href: "posts/" + p.slug + "/",
  }));
  const demos = works.map((w) => ({
    ...w,
    group: "作品",
    category: "交互作品",
    topic: w.en,
    image: w.poster || w.cover,
    href: "gallery.html#work-" + w.slug,
  }));
  const names = new Set([
    "knowledge",
    "gallery",
    "index",
    "notes",
    "about",
    "agent",
    "agent-project",
    "learn",
    "archive",
    "posts",
    "works",
    "live",
  ]);
  const extraCollections = collections.map(({ slug, title, label, items }) => {
    if (!/^[a-z0-9-]+$/.test(slug) || names.has(slug))
      throw Error("无效栏目路径 " + slug);
    names.add(slug);
    const ids = new Set();
    const articles = items.map((item) => {
      if (
        !/^[a-z0-9-]+$/.test(item.slug) ||
        ids.has(item.slug) ||
        (item.work && !workOf(item))
      )
        throw Error("检查栏目条目 " + item.slug);
      ids.add(item.slug);
      return {
        ...item,
        href: slug + "/" + item.slug + "/",
        group: title,
        category: item.category || title,
        topic: item.topic || item.category || title,
        image: item.image || workOf(item)?.poster,
        back: "../../" + slug + ".html",
        section: title,
      };
    });
    return [slug, title, label, articles];
  });
  const extraArticles = extraCollections.flatMap((c) => c[3]);
  for (const entry of [...docs, ...notes, ...extraArticles]) {
    const science = !!entry.blocks,
      w = workOf(entry);
    const links = [];
    if (w)
      links.push(
        `<a href="../../gallery.html#work-${w.slug}">观看演示 · ${esc(w.title)} ↗</a>`,
      );
    if (science)
      links.push(`<a download href="../${entry.slug}.md">下载 Markdown ↓</a>`);
    const related = (science ? notes : docs).find(
      (n) => w && n.work === w.slug,
    );
    if (related)
      links.push(
        `<a href="../../${related.href}">${esc(related.category)} · ${esc(related.title)} →</a>`,
      );
    const blocks = science
      ? entry.blocks
      : [
          `<p>${esc(entry.summary)}</p>`,
          entry.image ? `<img src="../../${esc(entry.image)}" alt="">` : "",
          ...entry.paragraphs.map((p) => `<p>${esc(p)}</p>`),
        ];
    if (entry.figure)
      blocks.splice(1, 0, `<div data-figure="${esc(entry.figure)}"></div>`);
    if (science) {
      const concepts = lessons.filter((u) => u.related.includes(entry));
      if (concepts.length)
        blocks.splice(
          1,
          0,
          `<div class="resources"><strong>相关知识点</strong>${concepts.map((u) => `<a href="../../${u.href}">${esc(u.title)}</a>`).join("")}</div>`,
        );
    }
    const headings = [];
    const text = blocks.join("\n").replace(/<h2>(.*?)<\/h2>/g, (_, label) => {
      const id = "part-" + (headings.length + 1);
      headings.push(`<a href="#${id}">${label.replace(/<[^>]*>/g, "")}</a>`);
      return `<h2 id="${id}">${label}</h2>`;
    });
    const minutes = Math.max(
      1,
      Math.ceil(text.replace(/<[^>]*>/g, "").length / 380),
    );
    const body = postTpl
      .replace(
        "<!--TOC-->",
        headings.length
          ? `<details class="outline" open><summary>本文目录</summary><nav aria-label="本文目录">${headings.join("")}</nav></details>`
          : "",
      )
      .replace("{{minutes}}", String(minutes))
      .replace("{{title}}", headline(entry))
      .replace("{{category}}", esc(entry.category))
      .replace(
        "{{back}}",
        entry.back ??
          (science ? "../../knowledge.html#cases" : "../../notes.html"),
      )
      .replace("{{topic}}", esc(entry.topic))
      .replace("<!--TEXT-->", text)
      .replace("<!--RELATED-->", links.join(""));
    await page(
      entry.href + "index.html",
      entry.title,
      entry.section ?? (science ? "知识库" : "创作笔记"),
      body,
      entry.summary,
      entry.figure
        ? '<link rel="stylesheet" href="../../css/figures.css"><script type="module" src="../../js/figures.js"></script>'
        : "",
    );
  }
  const all = [...lessons, ...demos, ...notes, ...extraArticles];
  const picks = featured
    .map((url) => all.find((d) => d.href === url))
    .filter(Boolean);
  const ranked = [...new Set([...picks, ...all])];
  const paths = [
    [
      "AI Agent 开发",
      "agent.html",
      lessons.filter((d) => d.group === "AI Agent").length + " 节",
      "M3 5h18v14H3zM7 9l3 3-3 3m5 0h5",
    ],
    [
      "科学与技术",
      "knowledge.html",
      lessons.filter((d) => d.group === "知识").length + " 节",
      "M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10",
    ],
    [
      "交互作品",
      "gallery.html",
      demos.length + " 件",
      "M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10",
    ],
    [
      "创作笔记",
      "notes.html",
      notes.length + " 篇",
      "M4 3h16v18H4zM8 8h8M8 12h8M8 16h5",
    ],
  ];
  const shortcuts = [
    ...paths.map(([title, href]) => ({ title, href })),
    { title: "客服 Agent 实战台", href: "agent-project.html" },
    { title: "关于我", href: "about.html" },
  ];
  await writeFile(
    dist + "search.json",
    JSON.stringify(
      [...shortcuts, ...ranked, ...docs].map(
        ({ title, href, group, topic, tags, summary }) => [
          title,
          href,
          group || "导航",
          [topic, summary, ...(tags || [])].join(" "),
        ],
      ),
    ),
  );
  const controls = '<script type="module" src="js/filter.js"></script>';
  const home = (await template("index"))
    .replace(
      "<!--PATHS-->",
      paths
        .map(
          ([title, href, count, d]) =>
            `<a href="${href}">${svg(d)}<strong>${title}</strong><small>${count}</small>${arrow}</a>`,
        )
        .join(""),
    )
    .replace("<!--TABS-->", tabs(all.map((t) => t.group)))
    .replace("<!--FEATURED-->", ranked.map(tile).join(""));
  await page(
    "index.html",
    "AI Agent 开发与交互实验",
    "首页",
    home,
    "kim 的个人主站，从零开发 AI Agent，探索科学图解、交互作品与创作笔记。",
    controls,
  );
  for (const [path, title, label, items] of [
    ["notes", "创作笔记", "FIELD NOTES", notes],
    ["archive", "内容索引", "ARCHIVE", [...all, ...docs]],
    ...extraCollections,
  ]) {
    const groups = items.map((d) =>
      path === "archive"
        ? d.group
        : path === "knowledge"
          ? d.topic
          : d.category,
    );
    const head = `<div class="overline">${esc(label)}</div><div class="section-head"><h1>${esc(title)}</h1><input type="search" aria-label="搜索${title}" placeholder="搜索标题、主题或技术"></div>`;
    const body =
      path === "notes"
        ? `<section class="collection library notes">${head}
 <p class="lede">记录创作过程中的观察、取舍与踩坑，每篇都可以回到对应的作品里再看一遍。</p>
 <div class="categories">${new Set(groups).size > 1 ? tabs(groups) : ""}</div>
 <p class="total" role="status"></p>
 <div class="entries">${items.map((d, i) => entry({ ...d, category: groups[i] })).join("")}</div><p class="empty" hidden>没有找到匹配内容。<button data-clear>清除筛选</button></p></section>`
        : `<section class="collection library">${head}
 <div class="categories">${new Set(groups).size > 1 ? tabs(groups) : ""}</div>
 <div class="index-tools"><span class="total" role="status"></span><button data-layout aria-pressed="false">列表视图</button></div>
 <div class="tiles">${items.map((d, i) => tile({ ...d, group: groups[i] })).join("")}</div><p class="empty" hidden>没有找到匹配内容。<button data-clear>清除筛选</button></p><button data-load hidden>加载更多 ↓</button></section>`;
    await page(path + ".html", title, title, body, undefined, controls);
  }
  await page(
    "about.html",
    "关于我",
    "关于我",
    await template("about"),
    "kim 的 AI Agent 开发方向、交互作品与可视化技术栈。",
    '<link rel="stylesheet" href="css/about.css">',
  );
}
