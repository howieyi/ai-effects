// 从 OpenStreetMap（Overpass API）下载陆家嘴周边的原始数据，存到 .osm/。
// 数据版权归 OpenStreetMap 贡献者所有，按 ODbL 1.0 授权。
// 用法：node scripts/fetch-osm.mjs   （在 apps/pearl 下运行）
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL("../.osm/", import.meta.url));
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
/** 陆家嘴及浦西老城一带：约 5.1 km × 4.2 km，以东方明珠为原点 */
const BBOX = "31.2200,121.4700,31.2580,121.5240";

const QUERIES = {
  buildings: `way["building"](${BBOX});out geom qt;`,
  buildingRelations: `relation["building"](${BBOX});out geom qt;`,
  parts: `way["building:part"](${BBOX});out geom qt;`,
  highways:
    `way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian|footway|path|cycleway|steps)$"](${BBOX});out geom qt;`,
  green:
    `way["leisure"~"^(park|garden|playground|pitch)$"](${BBOX});` +
    `way["landuse"~"^(grass|forest|meadow|recreation_ground|cemetery)$"](${BBOX});` +
    `way["natural"~"^(wood|scrub|grassland)$"](${BBOX});out geom qt;`,
  // 水体拆成三次查询：way 与 relation 写在同一条 out 语句里时，Overpass 只返回了 relation
  water: `way["natural"="water"](${BBOX});out geom qt;`,
  waterRelations: `relation["natural"="water"](${BBOX});out geom qt;`,
  waterway: `way["waterway"="river"](${BBOX});out geom qt;`,
  railways: `way["railway"~"^(subway|rail|light_rail)$"](${BBOX});out geom qt;`,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function run(name, body) {
  const query = `[out:json][timeout:180];${body}`;
  let lastError = "";
  for (let attempt = 0; attempt < 12; attempt++) {
    const endpoint = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "swayline-pearl/0.1 (local dev; one-off map data fetch)",
          Accept: "application/json",
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(200_000),
      });
      const text = await response.text();
      if (!response.ok || !text.trimStart().startsWith("{")) {
        lastError = `${response.status} ${text.slice(0, 80).replace(/\s+/g, " ")}`;
      } else {
        const json = JSON.parse(text);
        if (!Array.isArray(json.elements)) throw new Error("no elements");
        await writeFile(`${OUT}${name}.json`, JSON.stringify(json));
        console.log(`${name}: ${json.elements.length} 个要素`);
        return json.elements.length;
      }
    } catch (error) {
      lastError = String(error instanceof Error ? error.message : error);
    }
    const wait = Math.min(60_000, 4_000 * 2 ** Math.min(attempt, 4));
    console.log(`${name}: 第 ${attempt + 1} 次失败（${lastError}），${wait / 1000}s 后重试`);
    await sleep(wait);
  }
  throw new Error(`${name}: 全部失败：${lastError}`);
}

await mkdir(OUT, { recursive: true });
const only = process.argv.slice(2);
for (const [name, body] of Object.entries(QUERIES)) {
  if (only.length && !only.includes(name)) continue;
  await run(name, body);
}
