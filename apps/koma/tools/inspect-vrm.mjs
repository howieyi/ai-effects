// 读取 VRM 文件头里的 meta（作者、许可）以及基本统计，用于挑选素材与核对授权。
import { readFileSync } from 'node:fs';

const files = process.argv.slice(2);
for (const file of files) {
  const buf = readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const vrm1 = json.extensions?.VRMC_vrm;
  const vrm0 = json.extensions?.VRM;
  const meta = vrm1?.meta ?? vrm0?.meta ?? {};
  const images = json.images ?? [];
  const texBytes = images.reduce((sum, img) => sum + (img.bufferView != null ? json.bufferViews[img.bufferView].byteLength : 0), 0);
  console.log(
    JSON.stringify({
      file: file.split('/').pop(),
      spec: vrm1 ? 'VRM1' : vrm0 ? 'VRM0' : 'unknown',
      title: meta.name,
      authors: meta.authors ?? meta.author,
      license: meta.licenseUrl ?? meta.licenseName,
      commercial: meta.commercialUsage ?? meta.allowedUserName,
      meshes: (json.meshes ?? []).length,
      materials: (json.materials ?? []).length,
      textures: (json.textures ?? []).length,
      texMB: +(texBytes / 1048576).toFixed(1),
      sizeMB: +(buf.length / 1048576).toFixed(1),
    }),
  );
}
