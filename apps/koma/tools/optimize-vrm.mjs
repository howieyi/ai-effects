// 把 VRoid 导出的原始 VRM（2048 贴图 PNG，单个 15~20MB）压成适合网页加载的版本。
// 只重编码图片 bufferView，保留全部网格、蒙皮、表情与 VRM 扩展数据（索引不变）。
//
// 用法: node tools/optimize-vrm.mjs <输入目录> <输出目录> [最大边长=1024]
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import sharp from 'sharp';

const [inDir, outDir, maxArg] = process.argv.slice(2);
if (!inDir || !outDir) {
  console.error('usage: node tools/optimize-vrm.mjs <inDir> <outDir> [maxSize=1024]');
  process.exit(1);
}
const MAX = Number(maxArg ?? 1024);
mkdirSync(outDir, { recursive: true });

function readGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const binLen = buf.readUInt32LE(20 + jsonLen);
  return { json, bin: buf.subarray(binStart, binStart + binLen) };
}

function writeGlb(json, bin) {
  let jsonStr = JSON.stringify(json);
  while (Buffer.byteLength(jsonStr) % 4 !== 0) jsonStr += ' ';
  const jsonBuf = Buffer.from(jsonStr, 'utf8');
  const binPad = (4 - (bin.length % 4)) % 4;
  const binBuf = binPad ? Buffer.concat([bin, Buffer.alloc(binPad)]) : bin;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binBuf.length, 8);
  const jsonHead = Buffer.alloc(8);
  jsonHead.writeUInt32LE(jsonBuf.length, 0);
  jsonHead.writeUInt32LE(0x4e4f534a, 4);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(binBuf.length, 0);
  binHead.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jsonHead, jsonBuf, binHead, binBuf]);
}

for (const name of readdirSync(inDir).filter((f) => f.toLowerCase().endsWith('.vrm'))) {
  const src = readFileSync(join(inDir, name));
  const { json, bin } = readGlb(src);
  const images = json.images ?? [];
  const replaced = new Map();

  await Promise.all(
    images.map(async (img, i) => {
      if (img.bufferView == null) return;
      const view = json.bufferViews[img.bufferView];
      const raw = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
      const meta = await sharp(raw).metadata();
      const hasAlpha = meta.hasAlpha && (await sharp(raw).stats()).channels[3]?.min < 250;
      let pipeline = sharp(raw);
      if (Math.max(meta.width, meta.height) > MAX) {
        pipeline = pipeline.resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true });
      }
      const out = await pipeline
        .webp({ quality: hasAlpha ? 90 : 86, alphaQuality: 92, effort: 5 })
        .toBuffer();
      replaced.set(i, out);
    }),
  );

  // 按原顺序重建 BIN：bufferView 索引保持不变，只改偏移与长度
  const chunks = [];
  let offset = 0;
  json.bufferViews.forEach((view, i) => {
    const isImage = images.some((img) => img.bufferView === i);
    let data = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    if (isImage) {
      const imgIndex = images.findIndex((img) => img.bufferView === i);
      if (replaced.has(imgIndex)) {
        data = replaced.get(imgIndex);
        images[imgIndex].mimeType = 'image/webp';
      }
    }
    const pad = (4 - (offset % 4)) % 4;
    if (pad) {
      chunks.push(Buffer.alloc(pad));
      offset += pad;
    }
    view.byteOffset = offset;
    view.byteLength = data.length;
    chunks.push(data);
    offset += data.length;
  });
  json.buffers[0].byteLength = offset;

  const outBuf = writeGlb(json, Buffer.concat(chunks));
  writeFileSync(join(outDir, basename(name)), outBuf);
  console.log(
    `${name}: ${(src.length / 1048576).toFixed(1)}MB -> ${(outBuf.length / 1048576).toFixed(1)}MB (${images.length} images)`,
  );
}
