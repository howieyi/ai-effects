// 把 .osm/ 里的原始 OpenStreetMap 数据整理成 src/data/osm.json：
// 以东方明珠为原点投影到平面（+X 向东，+Z 向南，单位米），并给缺高度的楼估一个合理值。
// 用法：node scripts/build-osm.mjs   （先运行 scripts/fetch-osm.mjs）
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const DIR = fileURLToPath(new URL("../", import.meta.url));
const load = async (name) => JSON.parse(await readFile(`${DIR}.osm/${name}.json`, "utf8")).elements;

// ---------- 投影 ----------
const buildingsRaw = await load("buildings");
const pearlWay = buildingsRaw.find((e) => e.tags?.name === "东方明珠电视塔");
if (!pearlWay) throw new Error("找不到东方明珠的轮廓，无法确定原点");
const ORIGIN = centroidLatLon(pearlWay.geometry);
const phi = (ORIGIN.lat * Math.PI) / 180;
const M_LAT = 111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
const M_LON = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi) + 0.118 * Math.cos(5 * phi);
const project = (p) => [(p.lon - ORIGIN.lon) * M_LON, -(p.lat - ORIGIN.lat) * M_LAT];
const round = (v) => Math.round(v * 10) / 10;

function ringOf(geometry) {
  const pts = geometry.map(project);
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (pts.length > 1 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05) pts.pop();
  return pts;
}
/** 轮廓的面积质心（经纬度）。先在临时平面里算，再换回经纬度 */
function centroidLatLon(geometry) {
  const base = geometry[0];
  const pts = geometry.map((p) => [(p.lon - base.lon) * 95170, (p.lat - base.lat) * 110870]);
  let sum = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const cross = ax * by - bx * ay;
    sum += cross;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  }
  return { lat: base.lat + y / (3 * sum) / 110870, lon: base.lon + x / (3 * sum) / 95170 };
}

function area(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    sum += ax * by - bx * ay;
  }
  return sum / 2;
}
function center(pts) {
  let x = 0;
  let z = 0;
  for (const p of pts) {
    x += p[0];
    z += p[1];
  }
  return [x / pts.length, z / pts.length];
}
function inside(point, pts) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
/** Douglas–Peucker：开放折线保留两端点 */
function simplifyLine(pts, tol) {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let worst = 0;
    let index = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len;
      if (d > worst) {
        worst = d;
        index = i;
      }
    }
    if (worst > tol) {
      keep[index] = 1;
      stack.push([a, index], [index, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
/** 闭合环：从离首点最远的一点切成两条链分别化简 */
function simplify(pts, tol) {
  if (pts.length <= 4) return pts;
  let far = 1;
  let best = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]);
    if (d > best) {
      best = d;
      far = i;
    }
  }
  const a = simplifyLine(pts.slice(0, far + 1), tol);
  const b = simplifyLine([...pts.slice(far), pts[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}
function hash(id) {
  let h = (id ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------- 建筑 ----------
/** 知名高楼的高度（米）。OSM 里缺 height 标签的按公开资料补齐 */
const KNOWN_HEIGHT = {
  中银大厦: 226,
  未来资产大厦: 269,
  交银金融大厦: 265,
  上海银行大厦: 252,
  花旗集团大厦: 240,
  正大广场: 50,
  上海国际会议中心: 50,
  浦东香格里拉大酒店: 180,
  上海浦东香格里拉大酒店: 180,
  震旦国际大楼: 185,
  太平金融大厦: 238,
  国寿中心大厦: 238,
  工银大厦: 256,
  农银大厦: 216,
  建行大厦: 216,
  中国保险大厦: 196,
  招商局大厦: 168,
  汇丰银行大楼: 249.9,
  东亚银行金融大厦: 197.7,
  浦东发展银行大厦: 185,
  招商银行上海大厦: 230,
  金砖大厦: 200,
  "21世纪大厦": 210,
  世界广场: 199.9,
  上海证券交易所: 180,
  金光中心: 320,
  上海外滩W酒店: 172,
  外滩中心: 198.9,
  国金中心二期: 259.9,
  国金中心一期: 260,
  上海国金中心: 260,
  时代金融中心: 269,
  华夏银行大厦: 203,
  大华银行大厦: 203,
  上海浦东发展银行大厦: 185,
  中国人寿金融中心: 218,
  渣打银行大厦: 170,
  凯宾斯基大酒店: 140,
  上海浦东嘉里大酒店: 150,
  浦东嘉里中心: 200,
  上海中心大厦: 632,
  上海环球金融中心: 492,
  金茂大厦: 420.5,
  东方明珠电视塔: 468,
  // 外滩一线（屋顶特征见 CROWN）
  和平饭店: 53,
  中国银行大楼: 70,
  上海海关: 45,
  上海浦东发展银行: 45,
  上海大厦: 78,
};
/** 屋顶特征：1 绿色铜顶金字塔，2 钟楼，3 穹顶，4 层层退台，5 低矮的攒尖顶 */
const CROWN = { 和平饭店: 1, 上海海关: 2, 上海浦东发展银行: 3, 上海大厦: 4, 中国银行大楼: 5 };
/** 立面类型：0 玻璃幕墙办公楼，1 石材/混凝土办公楼，2 住宅，3 低层旧房，4 厂房仓库，5 商业裙楼，7 横向分格幕墙 */
const KIND = { glass: 0, stone: 1, residential: 2, lowrise: 3, industrial: 4, retail: 5, banded: 7 };

function classify(tags, footprint, height, id) {
  const type = tags.building;
  const levels = Number(tags["building:levels"]) || 0;
  if (type === "apartments" || type === "residential" || type === "house" || type === "dormitory") {
    return height < 12 ? KIND.lowrise : KIND.residential;
  }
  if (type === "industrial" || type === "warehouse" || type === "manufacture") return KIND.industrial;
  if (type === "retail" || type === "supermarket" || type === "mall" || type === "kiosk") return KIND.retail;
  if (type === "office" || type === "commercial") return height > 55 ? (hash(id) < 0.5 ? KIND.glass : KIND.banded) : KIND.stone;
  if (type === "school" || type === "hospital" || type === "kindergarten" || type === "college" || type === "civic" || type === "public" || type === "government" || type === "hotel") {
    return height > 70 ? (hash(id) < 0.5 ? KIND.glass : KIND.banded) : KIND.stone;
  }
  if (height < 11) return KIND.lowrise;
  if (height > 70) return hash(id) < 0.5 ? KIND.glass : KIND.banded;
  if (height > 32) return hash(id) < 0.5 ? KIND.residential : KIND.stone;
  if (footprint > 2500) return KIND.stone;
  return hash(id) < 0.62 ? KIND.residential : KIND.stone;
}

function heightOf(tags, footprint, id) {
  const tagged = parseFloat(tags.height);
  if (Number.isFinite(tagged) && tagged > 2) return tagged;
  const named = KNOWN_HEIGHT[tags.name];
  if (named) return named;
  const levels = parseFloat(tags["building:levels"]);
  if (Number.isFinite(levels) && levels > 0) {
    const roof = parseFloat(tags["roof:levels"]) || 0;
    return levels * 3.5 + roof * 3 + 1.5;
  }
  // 没有标签：按类型与占地面积估一个不高不低的值（上海住宅多为 6 层或 18–33 层）
  const r = hash(id);
  const type = tags.building;
  if (type === "apartments" || type === "residential" || type === "dormitory") {
    if (footprint > 900) return r < 0.3 ? 54 + r * 60 : 18 + r * 12;
    if (footprint > 320) return r < 0.25 ? 45 + r * 50 : 17 + r * 9;
    return 9 + r * 12;
  }
  if (type === "industrial" || type === "warehouse") return 8 + r * 8;
  if (type === "retail" || type === "supermarket" || type === "mall") return 12 + r * 14;
  if (type === "school" || type === "kindergarten" || type === "hospital" || type === "college") return 14 + r * 12;
  if (type === "office" || type === "commercial" || type === "hotel") return 40 + r * 70;
  if (type === "house") return 6 + r * 4;
  if (footprint < 90) return 4 + r * 5;
  if (footprint < 260) return 6 + r * 9;
  if (footprint < 900) return 12 + r * 22;
  if (footprint < 2600) return 18 + r * 30;
  return 20 + r * 34;
}

const landmarkAxes = [];
const out = { origin: { lat: round(ORIGIN.lat * 1e6) / 1e6, lon: round(ORIGIN.lon * 1e6) / 1e6 }, buildings: [], roads: [], green: [], water: [] };

/** 收集建筑轮廓：way 本身，以及 relation 的 outer 成员 */
function outlines(elements) {
  const list = [];
  for (const e of elements) {
    if (e.type === "way" && e.geometry?.length >= 4) {
      list.push({ id: e.id, tags: e.tags ?? {}, pts: ringOf(e.geometry) });
    } else if (e.type === "relation") {
      // outer 成员首尾相接成环
      const same = (a, b) => a.lat === b.lat && a.lon === b.lon;
      const pool = (e.members ?? []).filter((m) => m.role === "outer" && (m.geometry?.length ?? 0) >= 2).map((m) => m.geometry);
      while (pool.length) {
        let ring = pool.pop();
        for (let joined = true; joined; ) {
          joined = false;
          const end = ring[ring.length - 1];
          for (let i = 0; i < pool.length && !joined; i++) {
            const way = pool[i];
            if (same(end, way[0])) {
              ring = ring.concat(way.slice(1));
              joined = true;
            } else if (same(end, way[way.length - 1])) {
              ring = ring.concat(way.slice(0, -1).reverse());
              joined = true;
            }
            if (joined) pool.splice(i, 1);
          }
        }
        if (ring.length >= 4) list.push({ id: e.id, tags: e.tags ?? {}, pts: ringOf(ring) });
      }
    }
  }
  return list;
}

const buildingOutlines = outlines(await load("buildings"));
const relationOutlines = outlines(await load("buildingRelations"));
const allOutlines = [...buildingOutlines, ...relationOutlines];
/** 同名轮廓只给面积最大的那一块加屋顶特征 */
const largestNamed = new Map();
for (const o of allOutlines) {
  if (!o.tags.name) continue;
  const size = Math.abs(area(o.pts));
  if (size > (largestNamed.get(o.tags.name) ?? 0)) largestNamed.set(o.tags.name, size);
}

// 地标轴线：四座地标由手写模型表现，OSM 里的同名轮廓只用来定位
for (const name of ["东方明珠电视塔", "金茂大厦", "上海环球金融中心", "上海中心大厦"]) {
  const found = allOutlines.filter((o) => o.tags.name === name).sort((a, b) => Math.abs(area(b.pts)) - Math.abs(area(a.pts)))[0];
  if (!found) throw new Error(`找不到 ${name}`);
  const [x, z] = center(found.pts);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [px, pz] of found.pts) {
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minZ = Math.min(minZ, pz);
    maxZ = Math.max(maxZ, pz);
  }
  landmarkAxes.push({ name, x, z, w: maxX - minX, d: maxZ - minZ });
}
/** 轮廓的主方向（弧度，自 +X 向 +Z 量，模 90°）：各条边按长度的平方加权 */
function orientation(pts) {
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const angle = Math.atan2(by - ay, bx - ax);
    const weight = (bx - ax) ** 2 + (by - ay) ** 2;
    sx += Math.cos(4 * angle) * weight;
    sy += Math.sin(4 * angle) * weight;
  }
  return Math.atan2(sy, sx) / 4;
}
out.landmarks = Object.fromEntries(
  landmarkAxes.map((l) => {
    const found = allOutlines.filter((o) => o.tags.name === l.name).sort((a, b) => Math.abs(area(b.pts)) - Math.abs(area(a.pts)))[0];
    // 模型正面朝 +Z；绕 Y 轴旋转 θ 后，正面法向自 +X 向 +Z 量为 90° − θ
    const rotation = Math.PI / 2 - orientation(found.pts);
    return [l.name, { x: round(l.x), z: round(l.z), rotation: round(((rotation % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)), width: round(l.w), depth: round(l.d) }];
  }),
);
const landmarkClear = (x, z, margin) =>
  landmarkAxes.some((l) => Math.hypot(x - l.x, z - l.z) < (l.name === "东方明珠电视塔" ? 132 : 62) + margin);

// building:part：只保留带 height 的；被它覆盖的整栋轮廓不再单独画
const partOutlines = outlines(await load("parts")).filter((p) => parseFloat(p.tags.height) > 2);
const grid = new Map();
const cell = 200;
const cellKey = (x, z) => Math.floor(x / cell) * 4096 + Math.floor(z / cell);
for (const o of allOutlines) {
  const [cx, cz] = center(o.pts);
  const key = cellKey(cx, cz);
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(o);
}
const covered = new Set();
const partArea = new Map();
const parts = [];
for (const part of partOutlines) {
  const [px, pz] = center(part.pts);
  const host = (grid.get(cellKey(px, pz)) ?? []).find((o) => inside([px, pz], o.pts));
  // 只有部件基本铺满整栋轮廓时才丢掉整栋轮廓，否则保留它当裙楼
  if (host) {
    const sum = (partArea.get(host) ?? 0) + Math.abs(area(part.pts));
    partArea.set(host, sum);
    if (sum > 0.8 * Math.abs(area(host.pts))) covered.add(host);
  }
  parts.push(part);
}

const stats = { tagged: 0, levels: 0, known: 0, estimated: 0, dropped: 0, parts: 0 };
const pushBuilding = (o, isPart) => {
  const pts = simplify(o.pts, 0.5);
  const footprint = Math.abs(area(pts));
  if (pts.length < 3 || footprint < 16) return;
  const [cx, cz] = center(pts);
  if (landmarkClear(cx, cz, 0)) return;
  const height = heightOf(o.tags, footprint, o.id);
  if (!isPart) {
    if (parseFloat(o.tags.height) > 2) stats.tagged++;
    else if (KNOWN_HEIGHT[o.tags.name]) stats.known++;
    else if (parseFloat(o.tags["building:levels"]) > 0) stats.levels++;
    else stats.estimated++;
  } else stats.parts++;
  const min = parseFloat(o.tags.min_height) || 0;
  const crown = CROWN[o.tags.name];
  const entry = [classify(o.tags, footprint, height, o.id), round(height), round(min), pts.flatMap(([x, z]) => [round(x), round(z)])];
  if (crown && Math.abs(footprint) >= 0.985 * largestNamed.get(o.tags.name)) entry.push(crown);
  out.buildings.push(entry);
};
for (const o of allOutlines) {
  if (covered.has(o)) continue;
  pushBuilding(o, false);
}
for (const p of parts) pushBuilding(p, true);

// ---------- 道路 ----------
const ROAD = {
  motorway: [0, 24],
  trunk: [0, 22],
  primary: [1, 20],
  secondary: [2, 15],
  tertiary: [3, 11],
  unclassified: [4, 8],
  residential: [4, 7.5],
  living_street: [4, 6],
  service: [5, 4.5],
  pedestrian: [6, 6],
  footway: [7, 2.6],
  path: [7, 2.2],
  cycleway: [7, 2.4],
  steps: [7, 2.2],
};
for (const e of await load("highways")) {
  if (e.type !== "way" || !e.geometry || e.geometry.length < 2) continue;
  const cls = ROAD[e.tags.highway];
  if (!cls) continue;
  if (e.tags.tunnel === "yes" || e.tags.covered === "yes" || Number(e.tags.layer) < 0) continue;
  let pts = e.geometry.map(project);
  if (e.tags.area === "yes" && pts.length >= 4) {
    // 步行广场：当成铺装面（绿地类型 3）
    const ring = simplify(ringOf(e.geometry), 0.8);
    out.green.push([3, ring.flatMap(([x, z]) => [round(x), round(z)])]);
    continue;
  }
  pts = simplify(pts, 1.2);
  const lanes = Number(e.tags.lanes);
  const width = lanes > 0 && cls[0] <= 4 ? Math.min(34, lanes * 3.4 + 3) : cls[1];
  out.roads.push([cls[0], round(width), pts.flatMap(([x, z]) => [round(x), round(z)])]);
}

// ---------- 绿地 ----------
const GREEN = { park: 0, garden: 0, playground: 0, pitch: 1, grass: 1, meadow: 1, recreation_ground: 1, forest: 2, wood: 2, scrub: 2, grassland: 2, cemetery: 1 };
for (const e of await load("green")) {
  if (e.type !== "way" || !e.geometry || e.geometry.length < 4) continue;
  const kind = GREEN[e.tags.leisure ?? e.tags.landuse ?? e.tags.natural];
  if (kind === undefined) continue;
  const pts = simplify(ringOf(e.geometry), 1.5);
  if (Math.abs(area(pts)) < 60) continue;
  out.green.push([kind, pts.flatMap(([x, z]) => [round(x), round(z)])]);
}

// ---------- 水体 ----------
const waterOutlines = [...outlines(await load("water")), ...outlines(await load("waterRelations"))];
for (const o of waterOutlines) {
  const size = Math.abs(area(o.pts));
  if (size < 40) continue;
  // 0 河道（相邻河段共用边，不化简以免接缝错开），1 湖塘
  const river = o.tags.water === "river" || size > 150000;
  const pts = river ? o.pts : simplify(o.pts, 0.8);
  out.water.push([river ? 0 : 1, pts.flatMap(([x, z]) => [round(x), round(z)])]);
}

// 黄浦江中心线（waterway=river，自上游向下游）：只保留原点 6 km 以内的一段，供游船和沿江路灯使用
const rivers = (await load("waterway")).filter((e) => e.type === "way" && e.tags?.name === "黄浦江");
if (!rivers.length) throw new Error("找不到黄浦江中心线");
const riverLine = rivers.sort((a, b) => b.geometry.length - a.geometry.length)[0].geometry.map(project);
const near = riverLine
  .map((p, i) => [Math.hypot(p[0], p[1]), i])
  .filter(([d]) => d < 6000)
  .map(([, i]) => i);
if (!near.length) throw new Error("黄浦江中心线没有落在场景范围内");
out.riverLine = riverLine.slice(Math.min(...near), Math.max(...near) + 1).flatMap(([x, z]) => [round(x), round(z)]);

/** 到中心线的最近点：距离、沿程序号、位于左岸（浦西）还是右岸（浦东） */
function riverSide(x, z) {
  let best = Infinity;
  let index = 0;
  for (let i = 0; i < riverLine.length; i++) {
    const d = Math.hypot(riverLine[i][0] - x, riverLine[i][1] - z);
    if (d < best) {
      best = d;
      index = i;
    }
  }
  const a = riverLine[Math.max(0, index - 1)];
  const b = riverLine[Math.min(riverLine.length - 1, index + 1)];
  const cross = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
  return { distance: best, index, west: cross < 0 };
}

// 外滩：浦西沿江一线的历史建筑，夜里整面泛光
for (const b of out.buildings) {
  if (b[0] === 3 || b[0] === 4 || b[1] < 14) continue;
  const flat = b[3];
  const pts = [];
  for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
  const [x, z] = center(pts);
  const side = riverSide(x, z);
  if (side.west && side.distance > 150 && side.distance < 400) b[0] = 6;
}

await writeFile(`${DIR}src/data/osm.json`, JSON.stringify(out));
console.log(`原点 ${out.origin.lat}, ${out.origin.lon}`);
console.log(`地标轴线`, landmarkAxes.map((l) => `${l.name} (${l.x.toFixed(0)}, ${l.z.toFixed(0)}) ${l.w.toFixed(0)}×${l.d.toFixed(0)} m`).join("；"));
console.log("地标朝向", Object.entries(out.landmarks).map(([n, l]) => `${n} ${l.rotation.toFixed(3)}`).join("；"));
console.log(`建筑 ${out.buildings.length}（有高度 ${stats.tagged}，按层数 ${stats.levels}，按知名 ${stats.known}，估算 ${stats.estimated}，部件 ${stats.parts}，丢弃 ${stats.dropped}）`);
console.log(`道路 ${out.roads.length}，绿地 ${out.green.length}，水体 ${out.water.length}`);

// ---------- 调试图 ----------
const ext = 2300;
const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-ext} ${-ext} ${ext * 2} ${ext * 2}" width="1400" height="1400" style="background:#f4f1ea">`,
  ...out.water.map(([k, c]) => `<polygon points="${c.join(",")}" fill="${k ? "#9cc7e0" : "#6f9fc4"}"/>`),
  ...out.green.map(([k, c]) => `<polygon points="${c.join(",")}" fill="#a8cf9a"/>`),
  ...out.roads.map(([k, w, c]) => `<polyline points="${c.join(",")}" fill="none" stroke="${k >= 6 ? "#c9c2b4" : k >= 5 ? "#b9b4aa" : "#8d8a85"}" stroke-width="${Math.max(1.2, w * 0.5)}"/>`),
  ...out.buildings.map(([k, h, , c]) => `<polygon points="${c.join(",")}" fill="${["#5b7f96", "#b3a58c", "#d9cdb8", "#b98b78", "#9a9a9a", "#c9b9a0", "#e0c890", "#7fa0b4"][k] ?? "#000"}" stroke="#0003" stroke-width="0.4"/>`),
  ...landmarkAxes.map((l) => `<circle cx="${l.x}" cy="${l.z}" r="14" fill="none" stroke="#e11" stroke-width="4"/>`),
  ...landmarkAxes.map((l) => `<text x="${l.x + 18}" y="${l.z}" font-size="60" fill="#c00">${l.name}</text>`),
  `</svg>`,
].join("\n");
await writeFile(`${DIR}.osm/debug.svg`, svg);
