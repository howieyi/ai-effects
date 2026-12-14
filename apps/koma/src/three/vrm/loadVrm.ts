import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));

const IDENTITY = new THREE.Matrix4();

const vertexCount = (geometry: THREE.BufferGeometry): number =>
  geometry.index ? geometry.index.count : (geometry.attributes.position?.count ?? 0);

/**
 * VRoid 会把头发拆成几十上百个共用同一材质的小网格（每位模特 60~120 次绘制调用）。
 * 这里把「同材质 + 同骨架 + 同父节点」且不带表情的网格合成一个，绘制调用降到十几个。
 *
 * 注意：three-vrm 给部分网格（皮肤等）用的是 [本体, 描边] 材质数组 + 两个全量分组，
 * 合并时要保留分组，否则描边层会盖掉本体。
 */
function mergeByMaterial(root: THREE.Object3D): number {
  const groups = new Map<string, THREE.SkinnedMesh[]>();
  root.traverse((obj) => {
    const mesh = obj as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.skeleton || !mesh.parent) return;

    const geometry = mesh.geometry;
    if (Object.keys(geometry.morphAttributes).length) return; // 脸、五官等带表情的网格保持独立
    if (!mesh.matrix.equals(IDENTITY) || !mesh.bindMatrix.equals(IDENTITY)) return;

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (materials.length > 1) {
      const count = vertexCount(geometry);
      const ok =
        geometry.groups.length === materials.length &&
        geometry.groups.every(
          (group, i) =>
            group.start === 0 && group.count === count && group.materialIndex === i
        );
      if (!ok) return;
    }

    const key = [
      materials.map((m) => m.uuid).join("+"),
      mesh.skeleton.uuid,
      mesh.parent.uuid,
      Object.keys(geometry.attributes).sort().join(","),
      geometry.index ? "i" : "n",
    ].join("|");
    const bucket = groups.get(key);
    if (bucket) bucket.push(mesh);
    else groups.set(key, [mesh]);
  });

  let merged = 0;
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const first = meshes[0];
    const parent = first?.parent;
    if (!first || !parent) continue;

    const materials = Array.isArray(first.material) ? first.material : [first.material];

    let geometry: THREE.BufferGeometry | null = null;
    try {
      geometry = mergeGeometries(
        meshes.map((m) => m.geometry),
        false
      );
    } catch {
      geometry = null;
    }
    if (!geometry) continue;

    if (materials.length > 1) {
      const count = vertexCount(geometry);
      materials.forEach((_, i) => geometry?.addGroup(0, count, i));
    }

    const mesh = new THREE.SkinnedMesh(geometry, first.material);
    mesh.name = first.name;
    mesh.bind(first.skeleton, first.bindMatrix);
    parent.add(mesh);

    for (const m of meshes) {
      m.parent?.remove(m);
      m.geometry.dispose();
    }
    merged += meshes.length - 1;
  }
  return merged;
}

/** 载入并预处理一个 VRM：去掉冗余顶点、合并同材质网格、统一 VRM0 朝向、开启阴影。 */
export async function loadVrm(url: string, onProgress?: (ratio: number) => void): Promise<VRM> {
  const gltf = await loader.loadAsync(url, (event) => {
    if (onProgress && event.total) onProgress(event.loaded / event.total);
  });

  const vrm = gltf.userData.vrm as VRM | undefined;
  if (!vrm) throw new Error(`Not a VRM: ${url}`);

  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  mergeByMaterial(gltf.scene);
  VRMUtils.rotateVRM0(vrm);

  vrm.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
  });

  return vrm;
}

export function disposeVrm(vrm: VRM): void {
  vrm.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((m: THREE.Material | null) => m?.dispose());
  });
}
