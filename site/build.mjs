// 作品集外壳构建：读取 works.config.mjs，生成 dist/
// 用法：node build.mjs
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import works from "./works.config.mjs";

const ROOT = fileURLToPath(new URL("./", import.meta.url));
const DIST = `${ROOT}dist/`;
const STATIC_DIRS = ["css", "js", "img", "fonts", "vendor", "licenses"];

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const ARROW =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" stroke-linecap="round" stroke-linejoin="round" /></svg>';

function card(work, index) {
  const no = String(index + 1).padStart(2, "0");
  const points = work.points.map((p) => `            <li>${esc(p)}</li>`).join("\n");
  const tags = work.tags.map((t) => `            <li>${esc(t)}</li>`).join("\n");
  return `        <article class="work reveal" id="work-${esc(work.slug)}" data-demo="${esc(work.demo)}">
          <div class="work__media">
            <a class="work__frame" href="works/${esc(work.slug)}/" aria-label="进入 ${esc(work.title)}">
              <img class="work__cover" src="${esc(work.cover)}" alt="${esc(work.title)} 截图" width="1440" height="900" loading="lazy" />
              <span class="work__live">实时预览</span>
              <span class="work__enter">进入体验</span>
            </a>
            <p class="work__path">${esc(work.path)}</p>
          </div>
          <div class="work__body">
            <span class="work__index">${no}</span>
            <h3 class="work__title">${esc(work.title)}</h3>
            <p class="work__en">${esc(work.en)}</p>
            <p class="work__desc">${esc(work.summary)}</p>
            <ul class="work__points">
${points}
            </ul>
            <ul class="chips">
${tags}
            </ul>
            <p class="work__needs">${esc(work.needs)}</p>
            <div class="work__links">
              <a class="link link--solid" href="works/${esc(work.slug)}/">进入体验 ${ARROW}</a>
              <a class="link" href="${esc(work.repo)}" target="_blank" rel="noopener">源码 ${ARROW}</a>
              <a class="link" href="${esc(work.readme)}" target="_blank" rel="noopener">README ${ARROW}</a>
            </div>
          </div>
        </article>`;
}

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
for (const dir of STATIC_DIRS) {
  await cp(`${ROOT}${dir}`, `${DIST}${dir}`, { recursive: true });
}

// 首页
const threeCount = works.filter((w) => w.tags.some((t) => t === "three.js")).length;
const indexTpl = await readFile(`${ROOT}templates/index.html`, "utf8");
const indexHtml = indexTpl
  .replace("<!--WORKS-->", works.map(card).join("\n"))
  .replaceAll("{{WORKS_COUNT}}", String(works.length))
  .replaceAll("{{THREE_COUNT}}", String(threeCount));
await writeFile(`${DIST}index.html`, indexHtml);

// 作品页：全屏 iframe 外壳
const workTpl = await readFile(`${ROOT}templates/work.html`, "utf8");
for (const work of works) {
  const dir = `${DIST}works/${work.slug}/`;
  await mkdir(dir, { recursive: true });
  const html = workTpl
    .replaceAll("{{title}}", esc(work.title))
    .replaceAll("{{demo}}", esc(work.demo))
    .replaceAll("{{repo}}", esc(work.repo));
  await writeFile(`${dir}index.html`, html);
}

console.log(`built ${works.length} works → dist/`);
