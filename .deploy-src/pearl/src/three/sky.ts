import * as THREE from "three";
import { mulberry32 } from "./random";
import { createDotTexture } from "./textures";

interface Preset {
  top: string;
  horizon: string;
  /** 背向太阳一侧的地平线颜色（黄昏时是蓝紫色的「维纳斯带」） */
  away: string;
  bottom: string;
  sunDir: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  /** 日 / 月轮的颜色与光晕强度 */
  disc: string;
  glow: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fog: string;
  fogDensity: number;
  exposure: number;
  bloom: number;
  bloomThreshold: number;
  /** 0 白天 → 1 夜晚：窗灯、塔身灯光的强度 */
  night: number;
  stars: number;
}

/** 白天 / 黄昏 / 夜晚 */
const PRESETS: readonly [Preset, Preset, Preset] = [
  {
    top: "#3f7bc9",
    horizon: "#c3d6e6",
    away: "#c3d6e6",
    bottom: "#a9b9c4",
    sunDir: [0.45, 0.75, 0.35],
    sunColor: "#fff2de",
    sunIntensity: 2.8,
    disc: "#fff6dc",
    glow: 0.6,
    hemiSky: "#cfe2f7",
    hemiGround: "#9c988e",
    hemiIntensity: 0.3,
    fog: "#c1d2df",
    fogDensity: 0.00012,
    exposure: 0.92,
    bloom: 0.14,
    bloomThreshold: 1.15,
    night: 0,
    stars: 0,
  },
  {
    top: "#2f4a8c",
    horizon: "#e9a882",
    away: "#8f93b8",
    bottom: "#6f6074",
    sunDir: [-0.86, 0.12, 0.28],
    sunColor: "#ffb070",
    sunIntensity: 1.9,
    disc: "#ffb36b",
    glow: 1.6,
    hemiSky: "#a3abd6",
    hemiGround: "#66574f",
    hemiIntensity: 0.32,
    fog: "#b3a2a8",
    fogDensity: 0.0001,
    exposure: 1.0,
    bloom: 0.4,
    bloomThreshold: 0.95,
    night: 0.55,
    stars: 0.15,
  },
  {
    top: "#050a1c",
    horizon: "#1d2236",
    away: "#1d2236",
    bottom: "#0c0f1c",
    sunDir: [0.4, 0.6, -0.5],
    sunColor: "#9fb6ff",
    sunIntensity: 0.28,
    disc: "#cfd8ff",
    glow: 0.25,
    hemiSky: "#2c385f",
    hemiGround: "#15141a",
    hemiIntensity: 0.25,
    fog: "#181d2f",
    fogDensity: 0.00012,
    exposure: 1.15,
    bloom: 0.8,
    bloomThreshold: 0.8,
    night: 1,
    stars: 1,
  },
];

export interface EnvState {
  top: THREE.Color;
  horizon: THREE.Color;
  away: THREE.Color;
  bottom: THREE.Color;
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  disc: THREE.Color;
  glow: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fog: THREE.Color;
  fogDensity: number;
  exposure: number;
  bloom: number;
  bloomThreshold: number;
  night: number;
  stars: number;
}

function fromPreset(p: Preset): EnvState {
  return {
    top: new THREE.Color(p.top),
    horizon: new THREE.Color(p.horizon),
    away: new THREE.Color(p.away),
    bottom: new THREE.Color(p.bottom),
    sunDir: new THREE.Vector3(...p.sunDir).normalize(),
    sunColor: new THREE.Color(p.sunColor),
    sunIntensity: p.sunIntensity,
    disc: new THREE.Color(p.disc),
    glow: p.glow,
    hemiSky: new THREE.Color(p.hemiSky),
    hemiGround: new THREE.Color(p.hemiGround),
    hemiIntensity: p.hemiIntensity,
    fog: new THREE.Color(p.fog),
    fogDensity: p.fogDensity,
    exposure: p.exposure,
    bloom: p.bloom,
    bloomThreshold: p.bloomThreshold,
    night: p.night,
    stars: p.stars,
  };
}

const STATES = PRESETS.map(fromPreset);

/** t：0 白天，0.5 黄昏，1 夜晚 */
export function blendEnv(out: EnvState, t: number): EnvState {
  const f = THREE.MathUtils.clamp(t, 0, 1) * 2;
  const i = Math.min(1, Math.floor(f));
  const k = f - i;
  const a = STATES[i]!;
  const b = STATES[i + 1]!;
  out.top.lerpColors(a.top, b.top, k);
  out.horizon.lerpColors(a.horizon, b.horizon, k);
  out.away.lerpColors(a.away, b.away, k);
  out.bottom.lerpColors(a.bottom, b.bottom, k);
  out.sunDir.lerpVectors(a.sunDir, b.sunDir, k).normalize();
  out.sunColor.lerpColors(a.sunColor, b.sunColor, k);
  out.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, k);
  out.disc.lerpColors(a.disc, b.disc, k);
  out.glow = THREE.MathUtils.lerp(a.glow, b.glow, k);
  out.hemiSky.lerpColors(a.hemiSky, b.hemiSky, k);
  out.hemiGround.lerpColors(a.hemiGround, b.hemiGround, k);
  out.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, k);
  out.fog.lerpColors(a.fog, b.fog, k);
  out.fogDensity = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, k);
  out.exposure = THREE.MathUtils.lerp(a.exposure, b.exposure, k);
  out.bloom = THREE.MathUtils.lerp(a.bloom, b.bloom, k);
  out.bloomThreshold = THREE.MathUtils.lerp(a.bloomThreshold, b.bloomThreshold, k);
  out.night = THREE.MathUtils.lerp(a.night, b.night, k);
  out.stars = THREE.MathUtils.lerp(a.stars, b.stars, k);
  return out;
}

export function createEnvState(): EnvState {
  return blendEnv(fromPreset(PRESETS[0]), 0);
}

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w;
}`;

const FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uAway;
uniform vec3 uBottom;
uniform vec3 uSunDir;
uniform vec3 uDisc;
uniform float uGlow;
varying vec3 vDir;
float noise2D(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  vec4 n=dot(i,vec2(1.0,157.0))+vec4(0.0,1.0,157.0,158.0);
  vec4 v=fract(sin(n)*43758.5453);
  return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
}
void main() {
  vec3 d = normalize(vDir);
  // 晚霞只出现在太阳一侧，背光一侧是冷色的地平线
  float toward = dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5)) * 0.5 + 0.5;
  vec3 hor = mix(uAway, uHorizon, smoothstep(0.2, 0.85, toward));
  vec3 col = mix(hor, uTop, pow(clamp(d.y, 0.0, 1.0), 0.5));
  col = mix(uBottom, col, smoothstep(-0.3, 0.0, d.y));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += uDisc * (smoothstep(0.9994, 0.9998, s) * 10.0
    + pow(s, 24.0) * 0.35 * uGlow
    + pow(s, 4.0) * 0.12 * uGlow);
  if(d.y>0.014){
    vec2 p=d.xz / (d.y+0.025) * vec2(1.6,3.8);
    float cloud=0.0;
    float weight=0.5;
    for(int i=0;i<5;i++){
      cloud+=noise2D(p)*weight;
      p=mat2(1.7,1.1,-1.1,1.7)*p+15.2;
      weight*=0.51;
    }
    float veil=smoothstep(0.44,0.78,cloud)*smoothstep(0.014,0.23,d.y);
    col=mix(col, hor*(1.1+cloud*0.55)+uDisc*pow(s,6.0)*uGlow*0.32,veil*0.68);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeDomeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uAway: { value: new THREE.Color() },
      uBottom: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uDisc: { value: new THREE.Color() },
      uGlow: { value: 1 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
}

type DomeUniforms = ReturnType<typeof makeDomeMaterial>["uniforms"];

function setDome(u: DomeUniforms, env: EnvState): void {
  (u.uTop!.value as THREE.Color).copy(env.top);
  (u.uHorizon!.value as THREE.Color).copy(env.horizon);
  (u.uAway!.value as THREE.Color).copy(env.away);
  (u.uBottom!.value as THREE.Color).copy(env.bottom);
  (u.uSunDir!.value as THREE.Vector3).copy(env.sunDir);
  (u.uDisc!.value as THREE.Color).copy(env.disc);
  u.uGlow!.value = env.glow;
}

export interface Sky {
  /** 天穹与星空（跟随相机移动） */
  group: THREE.Group;
  /** 日光与天光（位置固定在场景里） */
  lights: THREE.Group;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  apply(env: EnvState): void;
  /** 与时刻 t 最接近的环境反射贴图 */
  envMap(t: number): THREE.Texture;
  /** 天穹和星空跟着相机走 */
  follow(camera: THREE.Object3D): void;
  dispose(): void;
}

export function createSky(renderer: THREE.WebGLRenderer): Sky {
  const group = new THREE.Group();
  const domeGeo = new THREE.SphereGeometry(1, 48, 24);
  const domeMat = makeDomeMaterial();
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.scale.setScalar(900);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  group.add(dome);

  // 星空
  const rnd = mulberry32(2024);
  const starPos: number[] = [];
  while (starPos.length < 1500 * 3) {
    const x = rnd() * 2 - 1;
    const y = rnd() * 2 - 1;
    const z = rnd() * 2 - 1;
    const len = Math.hypot(x, y, z);
    if (len > 1 || len < 0.2 || y / len < 0.03) continue;
    starPos.push((x / len) * 850, (y / len) * 850, (z / len) * 850);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const dot = createDotTexture();
  const starMat = new THREE.PointsMaterial({
    color: "#ffffff",
    map: dot,
    size: 2.4,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  group.add(stars);

  const sun = new THREE.DirectionalLight("#ffffff", 3);
  const hemi = new THREE.HemisphereLight("#ffffff", "#888888", 1);
  const lights = new THREE.Group();
  lights.add(sun, sun.target, hemi);

  // 三个时刻的环境反射贴图（给金属、玻璃、水面用）
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envMat = makeDomeMaterial();
  const envDome = new THREE.Mesh(domeGeo, envMat);
  envDome.scale.setScalar(500);
  envScene.add(envDome);
  const envTargets = STATES.map((state) => {
    setDome(envMat.uniforms, state);
    return pmrem.fromScene(envScene, 0, 1, 2000);
  });
  pmrem.dispose();
  envMat.dispose();

  return {
    group,
    lights,
    sun,
    hemi,
    apply(env) {
      setDome(domeMat.uniforms, env);
      sun.color.copy(env.sunColor);
      sun.intensity = env.sunIntensity;
      sun.position.copy(env.sunDir).multiplyScalar(2000).add(sun.target.position);
      hemi.color.copy(env.hemiSky);
      hemi.groundColor.copy(env.hemiGround);
      hemi.intensity = env.hemiIntensity;
      starMat.opacity = env.stars;
      stars.visible = env.stars > 0.01;
    },
    envMap(t) {
      return envTargets[t < 0.25 ? 0 : t < 0.75 ? 1 : 2]!.texture;
    },
    follow(camera) {
      group.position.copy(camera.position);
    },
    dispose() {
      domeGeo.dispose();
      domeMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      dot.dispose();
      for (const target of envTargets) target.dispose();
    },
  };
}
