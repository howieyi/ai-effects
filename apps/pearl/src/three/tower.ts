import * as THREE from "three";
import { createFacadeTextures, createPanelTexture, createPlazaTexture } from "./textures";

const DEG = Math.PI / 180;

/** 塔体关键尺寸（米）。标高与直径来自公开资料，球心标高与立柱间距为示意取值 */
export const TOWER = {
  height: 468,
  lower: { y: 93, r: 25 },
  upper: { y: 263, r: 22.5 },
  capsule: { y: 352, r: 8 },
  /** 五个小球（太空酒店） */
  small: [141, 163, 185, 207, 229],
  /** 三根立柱：环半径 13 m，直径 9 m */
  columnRing: 13,
  columnRadius: 4.5,
  columnAngles: [90 * DEG, 210 * DEG, 330 * DEG],
  /** 259 m 悬空观光廊：宽 2.15 m */
  skywalk: { y: 259, inner: 22.2, outer: 24.45 },
} as const;

export interface Tower {
  group: THREE.Group;
  update(elapsed: number): void;
  setNight(night: number): void;
}

/** 球面上 y0 ~ y1 之间的一圈窗带 */
function band(radius: number, center: number, y0: number, y1: number, seg = 72): THREE.SphereGeometry {
  const t0 = Math.acos(THREE.MathUtils.clamp((y1 - center) / radius, -1, 1));
  const t1 = Math.acos(THREE.MathUtils.clamp((y0 - center) / radius, -1, 1));
  return new THREE.SphereGeometry(radius, seg, 6, 0, Math.PI * 2, t0, t1 - t0);
}

function flat<T extends THREE.BufferGeometry>(geo: T, y: number): T {
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  return geo;
}

/** 球体幕墙：白天是带菱形分格的玫红色金属玻璃，夜晚是流动的灯带 */
function pearlMaterial(
  uniforms: { uTime: { value: number }; uNight: { value: number } },
  map: THREE.Texture,
): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: "#c23a6b",
    roughness: 0.3,
    metalness: 0.45,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
    map,
    emissive: "#ff2f8f",
    emissiveIntensity: 0,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uNight = uniforms.uNight;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPearlPos;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPearlPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vPearlPos;\nuniform float uTime;\nuniform float uNight;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float pearlBand = 0.55 + 0.45 * sin(vPearlPos.y * 0.42 - uTime * 1.6);
        float pearlSweep = 0.5 + 0.5 * sin(vPearlPos.y * 0.09 + uTime * 0.35);
        totalEmissiveRadiance *= mix(1.0, pearlBand * (0.55 + 0.9 * pearlSweep), uNight);`,
      );
  };
  return m;
}

export function createTower(): Tower {
  const group = new THREE.Group();
  const uniforms = { uTime: { value: 0 }, uNight: { value: 0 } };

  // ---------- 材质 ----------
  const facade = createFacadeTextures();
  const panel = createPanelTexture();
  panel.repeat.set(20, 10);
  const pearl = pearlMaterial(uniforms, panel);
  const concrete = new THREE.MeshStandardMaterial({
    color: "#cfd3d8",
    roughness: 0.82,
    metalness: 0.02,
    emissive: "#5b6cff",
    emissiveIntensity: 0,
  });
  const deckGlass = new THREE.MeshStandardMaterial({
    color: "#27445f",
    roughness: 0.08,
    metalness: 0.85,
    emissive: "#ffe2b0",
    emissiveIntensity: 0,
  });
  const steel = new THREE.MeshStandardMaterial({ color: "#3a3f47", roughness: 0.5, metalness: 0.8 });
  const clearGlass = new THREE.MeshStandardMaterial({
    color: "#cfe9ff",
    roughness: 0.05,
    metalness: 0.6,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const led = new THREE.MeshStandardMaterial({ color: "#111318", emissive: "#9fd0ff", emissiveIntensity: 0 });
  const lamp = new THREE.MeshStandardMaterial({ color: "#f4f1ea", emissive: "#ffd9a0", emissiveIntensity: 0 });

  const podMap = facade.map.clone();
  const podLit = facade.windows.clone();
  for (const t of [podMap, podLit]) {
    t.repeat.set(7, 0.25);
    t.needsUpdate = true;
  }
  const podium = new THREE.MeshStandardMaterial({
    color: "#c8ccd2",
    map: podMap,
    emissiveMap: podLit,
    emissive: "#ffffff",
    emissiveIntensity: 0,
    roughness: 0.6,
    metalness: 0.2,
  });
  const roof = new THREE.MeshStandardMaterial({ color: "#b9bdc3", roughness: 0.9 });

  // ---------- 塔座 ----------
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(56, 60, 13, 72), [podium, roof, roof]);
  tier1.position.y = 6.5;
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(40, 44, 9, 72), [podium, roof, roof]);
  tier2.position.y = 17.5;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(34, 1.2, 18), roof);
  canopy.position.set(0, 6.2, 66);
  group.add(tier1, tier2, canopy);

  // ---------- 三根立柱与三根斜撑 ----------
  const columnGeo = new THREE.CylinderGeometry(TOWER.columnRadius, TOWER.columnRadius, 276, 32);
  const up = new THREE.Vector3(0, 1, 0);
  for (const a of TOWER.columnAngles) {
    const column = new THREE.Mesh(columnGeo, concrete);
    column.position.set(Math.cos(a) * TOWER.columnRing, 138, Math.sin(a) * TOWER.columnRing);
    // 斜撑：直径 7 m，与地面成 60°，自塔座外缘斜向上插入下球体
    const foot = new THREE.Vector3(Math.cos(a) * 62, 0, Math.sin(a) * 62);
    const top = new THREE.Vector3(Math.cos(a) * TOWER.columnRing, 85, Math.sin(a) * TOWER.columnRing);
    const dir = top.clone().sub(foot);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, dir.length(), 24), concrete);
    strut.position.copy(foot).addScaledVector(dir, 0.5);
    strut.quaternion.setFromUnitVectors(up, dir.normalize());
    group.add(column, strut);
  }

  // ---------- 下球体 ----------
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 8, 18, 48), concrete);
  bowl.position.y = 67;
  const lower = new THREE.Mesh(new THREE.SphereGeometry(TOWER.lower.r, 72, 48), pearl);
  lower.position.y = TOWER.lower.y;
  const lowerBand = new THREE.Mesh(band(TOWER.lower.r + 0.08, TOWER.lower.y, 90.9, 93.1), deckGlass);
  lowerBand.position.y = TOWER.lower.y;
  group.add(bowl, lower, lowerBand);

  // ---------- 五个小球与中央筒 ----------
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 124, 20), concrete);
  tube.position.y = 179;
  group.add(tube);
  const smallGeo = new THREE.SphereGeometry(6, 40, 28);
  const smallBandGeo = band(6.06, 0, -1.4, 1.4, 40);
  for (const y of TOWER.small) {
    const ball = new THREE.Mesh(smallGeo, pearl);
    ball.position.y = y;
    const glass = new THREE.Mesh(smallBandGeo, deckGlass);
    glass.position.y = y;
    group.add(ball, glass);
  }

  // ---------- 上球体 ----------
  const upper = new THREE.Mesh(new THREE.SphereGeometry(TOWER.upper.r, 72, 48), pearl);
  upper.position.y = TOWER.upper.y;
  const upperBand = new THREE.Mesh(band(TOWER.upper.r + 0.08, TOWER.upper.y, 258.9, 270.2), deckGlass);
  upperBand.position.y = TOWER.upper.y;
  group.add(upper, upperBand);

  // ---------- 259 m 悬空观光廊 ----------
  const sw = TOWER.skywalk;
  const walkGlass = new THREE.MeshStandardMaterial({
    color: "#bfe6ff",
    roughness: 0.05,
    metalness: 0.5,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const walkFloor = new THREE.Mesh(flat(new THREE.RingGeometry(sw.inner, sw.outer, 120, 1), sw.y), walkGlass);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(sw.outer, sw.outer, 1.2, 120, 1, true), clearGlass);
  rail.position.y = sw.y + 0.6;
  const handrail = new THREE.Mesh(flat(new THREE.TorusGeometry(sw.outer, 0.07, 8, 120), sw.y + 1.2), steel);
  const edge = new THREE.Mesh(flat(new THREE.TorusGeometry(sw.outer, 0.12, 8, 120), sw.y), steel);
  const innerEdge = new THREE.Mesh(flat(new THREE.TorusGeometry(sw.inner + 0.05, 0.12, 8, 120), sw.y), steel);
  const strip = new THREE.Mesh(flat(new THREE.TorusGeometry(sw.outer + 0.06, 0.05, 6, 120), sw.y + 1.08), led);
  const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(sw.outer - sw.inner, 0.14, 0.16), steel, 48);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = (sw.inner + sw.outer) / 2;
    q.setFromAxisAngle(up, -a);
    m4.compose(new THREE.Vector3(Math.cos(a) * r, sw.y - 0.08, Math.sin(a) * r), q, one);
    beams.setMatrixAt(i, m4);
  }
  group.add(walkFloor, rail, handrail, edge, innerEdge, strip, beams);

  // ---------- 太空舱与桅杆 ----------
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 62, 32), concrete);
  shaft.position.y = 314;
  const capsule = new THREE.Mesh(new THREE.SphereGeometry(TOWER.capsule.r, 48, 32), pearl);
  capsule.position.y = TOWER.capsule.y;
  const capsuleBand = new THREE.Mesh(band(TOWER.capsule.r + 0.06, TOWER.capsule.y, 351.8, 354.0, 48), deckGlass);
  capsuleBand.position.y = TOWER.capsule.y;
  group.add(shaft, capsule, capsuleBand);

  const stripe = document.createElement("canvas");
  stripe.width = 8;
  stripe.height = 128;
  const sctx = stripe.getContext("2d");
  if (sctx) {
    for (let i = 0; i < 8; i++) {
      sctx.fillStyle = i % 2 === 0 ? "#f1f3f5" : "#d0463c";
      sctx.fillRect(0, (i * 128) / 8, 8, 16);
    }
  }
  const stripeTex = new THREE.CanvasTexture(stripe);
  stripeTex.colorSpace = THREE.SRGBColorSpace;
  const mastMat = new THREE.MeshStandardMaterial({
    map: stripeTex,
    roughness: 0.5,
    metalness: 0.4,
    emissive: "#8fb4ff",
    emissiveIntensity: 0,
  });
  const profile: [number, number][] = [
    [2.6, 357], [2.6, 366], [2.2, 368], [2.2, 398], [1.7, 400],
    [1.7, 438], [1.2, 440], [1.2, 456], [0.7, 458], [0.35, 468],
  ];
  const mast = new THREE.Mesh(
    new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 24),
    mastMat,
  );
  group.add(mast);
  for (const [r, y] of [[3.8, 398], [3.0, 438], [2.0, 456]] as const) {
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.5, 24), steel);
    deck.position.y = y;
    group.add(deck);
  }
  const beaconMat = new THREE.MeshStandardMaterial({ color: "#3a0d0a", emissive: "#ff2a1f", emissiveIntensity: 0 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), beaconMat);
  beacon.position.y = TOWER.height + 0.6;
  group.add(beacon);

  // ---------- 城市广场 ----------
  const paving = new THREE.Mesh(
    flat(new THREE.CircleGeometry(150, 96), 0.2),
    new THREE.MeshStandardMaterial({
      map: createPlazaTexture(),
      color: "#c4c4c4",
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const lawn = new THREE.Mesh(
    flat(new THREE.RingGeometry(150, 178, 96), 0.1),
    new THREE.MeshStandardMaterial({
      color: "#5f8a5a",
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  // 行道树：树干 + 两层树冠
  const crownMat = new THREE.MeshStandardMaterial({ color: "#3f7a45", roughness: 1 });
  const topMat = new THREE.MeshStandardMaterial({ color: "#4b8a4f", roughness: 1 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: "#5a4636", roughness: 1 });
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.45, 2.8, 6), trunkMat, 40);
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(3.6, 4.8, 9), crownMat, 40);
  const tops = new THREE.InstancedMesh(new THREE.ConeGeometry(2.5, 4.2, 9), topMat, 40);
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.24, 9, 8), steel, 16);
  const globes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.75, 12, 8), lamp, 16);
  const scale = new THREE.Vector3();
  const pos = new THREE.Vector3();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const s = 0.8 + ((i * 37) % 10) / 25;
    const x = Math.cos(a) * 164;
    const z = Math.sin(a) * 164;
    q.identity();
    scale.set(s, s, s);
    m4.compose(pos.set(x, 1.4 * s, z), q, scale);
    trunks.setMatrixAt(i, m4);
    m4.compose(pos.set(x, 5 * s, z), q, scale);
    crowns.setMatrixAt(i, m4);
    m4.compose(pos.set(x, 8 * s, z), q, scale);
    tops.setMatrixAt(i, m4);
  }
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    const x = Math.cos(a) * 128;
    const z = Math.sin(a) * 128;
    m4.compose(pos.set(x, 4.5, z), q.identity(), one);
    poles.setMatrixAt(i, m4);
    m4.compose(pos.set(x, 9.4, z), q.identity(), one);
    globes.setMatrixAt(i, m4);
  }
  group.add(paving, lawn, trunks, crowns, tops, poles, globes);

  return {
    group,
    update(elapsed) {
      uniforms.uTime.value = elapsed;
      pearl.emissive.setHSL(0.9 + 0.06 * Math.sin(elapsed * 0.15), 1, 0.55);
      beaconMat.emissiveIntensity = Math.sin(elapsed * 2.6) > 0.2 ? 5 : 0.4;
    },
    setNight(n) {
      uniforms.uNight.value = n;
      pearl.emissiveIntensity = n * 1.15;
      concrete.emissiveIntensity = n * 0.2;
      deckGlass.emissiveIntensity = n * 0.8;
      led.emissiveIntensity = n * 2.4;
      podium.emissiveIntensity = n * 1.3;
      lamp.emissiveIntensity = n * 3;
      mastMat.emissiveIntensity = n * 0.3;
    },
  };
}
