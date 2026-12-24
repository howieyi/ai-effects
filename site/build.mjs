// 作品集外壳构建：读取 works.config.mjs，生成 dist/
// 用法：node build.mjs
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { localWork } from "./local-works.mjs";
import { buildPatchCat } from "./patch-cat.mjs";
import { buildPreview } from "./previews.mjs";
import { buildHub, nav } from "./hub.mjs";
import knowledge from "./knowledge.config.mjs";
import posts from "./content.config.mjs";
import works from "./works.config.mjs";

const ROOT = fileURLToPath(new URL("./", import.meta.url));
const DIST = `${ROOT}dist/`;
const STATIC_DIRS = ["css", "js", "img", "fonts", "licenses"];

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

const ARROW =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" stroke-linecap="round" stroke-linejoin="round" /></svg>';

const number = (i) => String(i + 1).padStart(2, "0");
function card(work, index) {
  const article = knowledge.find((doc) => doc.work === work.slug);
  const tags = work.tags.map(esc).join("　/　");
  const source = work.app ? `live/${work.slug}/${work.query ?? ""}` : work.demo;
  return `<article data-source="${esc(source)}" data-tint="${esc(work.tint || "#ff763c")}" data-slug="${esc(work.slug)}">
    <a class="poster" draggable="false" href="works/${esc(work.slug)}/" aria-label="进入体验 · ${esc(work.title)}">
      <img draggable="false" loading="lazy" src="${esc(work.poster || work.cover)}" alt="" ${index === 0 ? 'fetchpriority="high"' : ""}/>

    </a>
    <div class="caption">
      <h2><a href="works/${esc(work.slug)}/">${esc(work.title)} ${ARROW}</a></h2>
      <button class="info" aria-label="${esc(work.title)} 作品详情">${tags} <i>i</i></button>
      <a class="enter" href="works/${esc(work.slug)}/">进入体验 ${ARROW}</a>
    </div>
    <template>
      <div class="preview" data-demo="${esc(work.downloadSource ? source : work.demo)}">
        <img src="${esc(work.cover)}" alt="${esc(work.title)} 截图">
        <button>实时预览</button>
      </div>
      <div class="copy">
        <small>${esc(work.en)}</small>
        <h2>${esc(work.title)}</h2>
        <p>${esc(work.summary)}</p>
        <ul>${work.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
        <p>${esc(work.needs)}</p>
        <small>${esc(work.path)}</small>
        <nav>
          <a href="works/${esc(work.slug)}/">进入体验 ${ARROW}</a>
          ${article ? `<a href="knowledge/${article.slug}/">科学原理 ${ARROW}</a>` : ""}
          <a href="${esc(work.repo)}" ${work.downloadSource ? "download" : 'target="_blank" rel="noopener"'}>${work.downloadSource ? "下载源码 ↓" : "源码 " + ARROW}</a>
          <a href="${esc(work.readme)}" target="_blank" rel="noopener">${esc(work.guideLabel ?? (work.downloadSource ? "Mac 运行指南" : "README"))} ${ARROW}</a>
        </nav>
      </div>
    </template>
  </article>`;
}

function thumb(work, index) {
  return `<button aria-label="${number(index)} ${esc(work.title)}"><img loading="lazy" src="${esc(work.poster || work.cover)}" alt=""></button>`;
}

for (const entries of [works, posts]) {
  const slugs = new Set();
  for (const { slug } of entries) {
    if (!/^[a-z0-9-]+$/.test(slug) || slugs.has(slug))
      throw new Error("重复或无效的 slug " + slug);
    slugs.add(slug);
  }
}
if (!works.length) throw new Error("请至少配置一个作品");
for (const post of posts)
  if (post.work && !works.some((w) => w.slug === post.work))
    throw new Error("笔记关联的作品不存在 " + post.work);

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
for (const dir of STATIC_DIRS) {
  await cp(`${ROOT}${dir}`, `${DIST}${dir}`, { recursive: true });
}

await buildHub(ROOT, DIST);
const indexTpl = await readFile(ROOT + "templates/gallery.html", "utf8");
const indexHtml = indexTpl
  .replace("<!--NAV-->", nav("作品展厅"))
  .replace("<!--WORKS-->", works.map(card).join("\n"))
  .replace("<!--THUMBS-->", works.map(thumb).join("\n"))
  .replaceAll("{{WORKS_COUNT}}", number(works.length - 1));
await writeFile(`${DIST}gallery.html`, indexHtml);

// 作品页：全屏 iframe 外壳
const workTpl = await readFile(`${ROOT}templates/work.html`, "utf8");
for (const work of works) {
  if (work.app === "patch-cat") await buildPatchCat(ROOT, DIST);
  else if (work.app && work.app !== "patch-lamb") await buildPreview(work, ROOT, DIST);
  if (["coaster","patch-lamb"].includes(work.app)) await localWork(ROOT,DIST,work.slug);
  const fromWork = (path) =>
    /^https?:\/\//.test(path) ? path : "../../" + path;
  const dir = `${DIST}works/${work.slug}/`;
  await mkdir(dir, { recursive: true });
  const html = workTpl
    .replaceAll("{{title}}", esc(work.title))
    .replaceAll("{{slug}}", esc(work.slug))
    .replaceAll("{{demo}}", esc(fromWork(work.demo)))
    .replaceAll("{{sourceLabel}}", work.downloadSource ? "下载源码" : "GitHub")
    .replaceAll(
      "{{sourceAttr}}",
      work.downloadSource ? "download" : 'target="_blank" rel="noopener"',
    )
    .replaceAll("{{repo}}", esc(fromWork(work.repo)));
  await writeFile(`${dir}index.html`, html);
}

console.log(`built ${works.length} works → dist/`);
