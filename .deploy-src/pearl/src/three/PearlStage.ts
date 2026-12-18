import {daylight} from "./daylight";
import {createWayfinding,type PickLandmark} from "./wayfinding";
import { createDistrict, focusDistrict } from "./district";
import type { Location, RoomSpec } from "./walk";
import { type Destination, type Shot } from "../data/towers";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { TexturePass } from "three/addons/postprocessing/TexturePass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { FLOORS, FLOOR_BY_ID, LANDMARKS, type FloorId, type FloorSpec, type ViewMode } from "../data/floors";
import { createCity, type City } from "./city";
import { createInteriors, type Interiors } from "./interiors";
import { createLandmarks, type Landmarks } from "./landmarks";
import { CameraRig } from "./rig";
import { blendEnv, createEnvState, createSky, type EnvState, type Sky } from "./sky";
import { createTower, type Tower } from "./tower";
import { createTour, type Tour, type TourState } from "./tour";

const DEG = Math.PI / 180;
/** 全塔总览的机位 */
const OVERVIEW = { y: 215, radius: 980, phi: 1.36, minRadius: 260 };
/** 宽屏时左侧面板宽度的一半：把画面中心右移，让塔不被面板挡住 */
const PANEL_SHIFT = 190;
/** 视窗宽度不小于该值时才算宽屏 */
const WIDE = 900;

export interface HudState {
  altitude: number;
  /** 朝向（度，0 北 / 90 东） */
  heading: number;
  landmark: string | null;
  note: string | null;
  distance: number | null;
}

export interface PearlCallbacks {
  /** 点击了塔上的楼层标签 */
  onPickFloor?: (id: FloorId) => void;
  onLandmark?: PickLandmark;
  onWalk?: (pos: Location) => void;
  onHud?: (hud: HudState | null) => void;
  /** 自动观光的状态；null 表示已退出 */
  onTour?: (state: TourState | null) => void;
}

/** 朝向（度）→ 站位绕塔轴的角度，使初始视线正对窗外 */
const orbitForYaw = (yaw: number) => Math.atan2(-Math.cos(yaw * DEG), Math.sin(yaw * DEG));

/** 把站位挪到两根竖梃正中间，避免窗框挡住初始视线 */
function midSpan(orbit: number, mullions: number | undefined): number {
  if (!mullions) return orbit;
  const step = (Math.PI * 2) / mullions;
  return (Math.round(orbit / step - 0.5) + 0.5) * step;
}

/** 楼层标签分布在塔的哪一侧（1 右 / -1 左），相邻楼层错开 */
const TAG_SIDE: Readonly<Record<FloorId, 1 | -1>> = {
  plaza: 1,
  lower: -1,
  skywalk: 1,
  main: -1,
  restaurant: 1,
  capsule: -1,
};
/** 同侧标签在屏幕上的最小间距（像素） */
const TAG_GAP = 32;

function disposeMaterial(m: THREE.Material): void {
  for (const value of Object.values(m)) {
    if (value instanceof THREE.Texture) value.dispose();
  }
  m.dispose();
}

/**
 * 3D 舞台：塔、城区、天色与镜头都在这里。
 * 界面层只推进「目标」——选中哪一层、哪种模式、什么时刻——其余由舞台连续插值。
 */
export class PearlStage {
  private readonly container: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly fadeEl: HTMLDivElement;
  private readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly rig: CameraRig;
  private readonly composer: EffectComposer;
  private readonly dissolve = new TexturePass();
  private readonly output = new OutputPass();
  private lastShot: number | null = null;
  private blendTime = 0;
  private readonly bloom: UnrealBloomPass;
  private readonly guides:ReturnType<typeof createWayfinding>;
  private readonly labels: CSS2DRenderer;
  private readonly sky: Sky;
  private readonly daylight:ReturnType<typeof daylight>;
  private readonly city: City;
  readonly landmarks: Landmarks;
  private readonly tour: Tour;
  private readonly district = createDistrict(this.scene);
  destination: Destination = "skyline";
  private immersive = false;
  private isolated = false;
  private readonly tower: Tower;
  private readonly interiors: Interiors;
  private readonly ring: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  private readonly tags: { spec: FloorSpec; obj: CSS2DObject; el: HTMLButtonElement; side: 1 | -1 }[] = [];
  private readonly marks: CSS2DObject[] = [];
  private readonly env: EnvState = createEnvState();
  private readonly observer: ResizeObserver;
  private readonly reduced: MediaQueryList;
  private readonly callbacks: PearlCallbacks;
  private readonly tmp = new THREE.Vector3();
  private readonly tmp2 = new THREE.Vector3();

  private floor: FloorId | null = null;
  private time = 0;
  private timeGoal = 0;
  private elapsed = 0;
  private last = performance.now() / 1000;
  private restaurantOrbit = Math.PI;
  private fadeTimer = 0;
  private hudAt = 0;
  private hudKey = "";
  private hudShown = false;
  private viewW = 1;
  private viewH = 1;
  private disposed = false;

  constructor(container: HTMLElement, labelLayer: HTMLElement, callbacks: PearlCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const canvas = document.createElement("canvas");
    canvas.className = "pearl-canvas";
    container.appendChild(canvas);
    this.canvas = canvas;
    const fade = document.createElement("div");
    fade.className = "pearl-fade";
    container.appendChild(fade);
    this.fadeEl = fade;

    const renderer = new THREE.WebGLRenderer({ canvas, logarithmicDepthBuffer: true, antialias: false, powerPreference: "high-performance" });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer = renderer;

    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.reduced.addEventListener("change", this.onMotion);
    this.rig = new CameraRig(canvas);
    this.rig.reducedMotion = this.reduced.matches;

    this.scene.fog = new THREE.FogExp2("#c1d2df", 0.00012);
    this.sky = createSky(renderer);
    this.city = createCity();
    this.tower = createTower();
    this.interiors = createInteriors();
    this.landmarks = createLandmarks();
    this.scene.add(this.sky.group, this.sky.lights, this.city.group, this.tower.group, this.interiors.group, this.landmarks.group);

    this.daylight=daylight(renderer,this.scene,this.sky,this.district,this.city.group,this.city.buildings,this.tower.group,this.landmarks.group);
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.016, 8, 128),
      new THREE.MeshBasicMaterial({
        color: "#ff5fa8",
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        fog: false,
      }),
    );
    this.ring.rotation.x = Math.PI / 2;
    this.ring.visible = false;
    this.scene.add(this.ring);
    this.buildLabels();

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.rig.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.55, 1);
    this.composer.addPass(this.bloom);
    // 泛光缓冲的 alpha 可能大于 1，叠化只取上一帧的 RGB。
    this.dissolve.material.fragmentShader = `
      uniform sampler2D tDiffuse;
      uniform float opacity;
      varying vec2 vUv;
      void main() { gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.0) * opacity; }
    `;
    this.dissolve.enabled = false;
    this.composer.addPass(this.dissolve);
    this.composer.addPass(this.output);

    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = "pearl-labels";
    labelLayer.appendChild(this.labels.domElement);

    this.guides=createWayfinding(labelLayer,(...args)=>callbacks.onLandmark?.(...args));
    this.tour = createTour(this, (state) => this.callbacks.onTour?.(state));
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(container);
    this.resize();
    this.applyEnv();
    this.visit("skyline", "overview");
    renderer.setAnimationLoop(this.frame);
  }

  /** snap = 直接切到目标机位；fly > 0 时从当前画面飞过去（自动观光用） */
  visit(id: Destination, shot: Shot, room?: RoomSpec, snap = true, fly = 0): void {
    window.clearTimeout(this.fadeTimer);
    this.fadeEl.style.opacity = "0";
    this.destination = id;
    this.district.select(id === "skyline" || id === "pearl" ? null : id, room);
    this.setIsolated(false);
    this.floor = null;
    this.hudKey = "";
    this.callbacks.onHud?.(null);
    if (id === "pearl") {
      this.rig.focusExterior({ ...OVERVIEW, target: new THREE.Vector3(0, OVERVIEW.y, 0), theta: 4.29 }, snap, fly);
      if (!fly) this.rig.exit(0);
    } else {
      focusDistrict(this.rig, id, shot, room, snap, fly);
    }
  }

  /** 收起楼层与地标聚焦，镜头交给自动观光 */
  release(): void {
    window.clearTimeout(this.fadeTimer);
    this.fadeEl.style.opacity = "0";
    this.destination = "skyline";
    this.district.select(null);
    this.setIsolated(false);
    this.floor = null;
    this.rig.spin = 0;
    this.hudKey = "";
    this.callbacks.onHud?.(null);
  }

  /** 切换观光层时同步更新机位与室内模型，不穿过塔壳。 */
  pearlFloor(id: FloorId): void {
    this.release();
    this.destination = "pearl";
    this.floor = id;
    const spec = FLOOR_BY_ID[id];
    // 透过玻璃地板俯瞰广场，让上下两道扶手留在视野上沿。
    this.applyInterior(id === "skywalk" ? { ...spec, eye: { ...spec.eye, pitch: -79, fov: 57, mullions: 48 } } : spec, true);
    this.rig.enter(0);
  }

  startTour(index = 0, hold = false): void {
    this.tour.start(index, hold);
  }

  stopTour(): void {
    this.tour.stop();
  }

  tourGoTo(index: number): void {
    this.tour.goTo(index);
  }

  tourNext(): void {
    this.tour.next();
  }

  tourPrev(): void {
    this.tour.prev();
  }

  tourPause(paused: boolean): void {
    this.tour.setPaused(paused);
  }

  tourSpeed(speed: number): void {
    this.tour.setSpeed(speed);
  }

  get tourActive(): boolean {
    return this.tour.active;
  }

  steer(side: number, forward: number): void {
    this.rig.walker?.steer(side, forward);
  }

  setIsolated(value: boolean): void {
    this.isolated = value;
    this.city.buildings.visible = !value;
    this.tower.group.visible = !value;
  }

  inspect(height: number): void {
    this.rig.inspect(height);
  }

  setImmersive(value: boolean): void {
    this.immersive = value;
    this.resize();
  }

  get mode(): ViewMode {
    return this.rig.mode;
  }

  /** 选中楼层（null = 全塔总览）；观景模式下切到该层的观景视角 */
  setFloor(id: FloorId | null, fly = 0): void {
    if (id === this.floor) return;
    this.floor = id;
    if (this.rig.mode === "interior") {
      if (id === null) {
        this.exit();
        return;
      }
      const spec = FLOOR_BY_ID[id];
      this.fadeThrough(() => this.applyInterior(spec, true));
    } else {
      this.applyExterior(id, fly);
    }
  }

  setMode(mode: ViewMode): void {
    if (mode === "interior") this.enter();
    else this.exit();
  }

  /** 0 白天，0.5 黄昏，1 夜晚；snap = 不做过渡，直接到位 */
  setTime(t: number, snap = false): void {
    this.timeGoal = THREE.MathUtils.clamp(t, 0, 1);
    if (!snap) return;
    this.time = this.timeGoal;
    blendEnv(this.env, this.time);
    this.applyEnv();
  }

  /** 直接指定外观机位（调试与截图用）：角度为弧度，坐标与半径为米 */
  debugShot(shot: {
    theta: number;
    phi: number;
    radius: number;
    x: number;
    y: number;
    z: number;
  }): void {
    this.destination = "skyline";
    this.district.select(null);
    this.floor = null;
    this.rig.focusExterior(
      {
        target: new THREE.Vector3(shot.x, shot.y, shot.z),
        radius: shot.radius,
        phi: shot.phi,
        minRadius: 60,
        theta: shot.theta,
      },
      true,
    );
    this.rig.exit(0);
  }

  private enter(): void {
    const spec = this.floor ? FLOOR_BY_ID[this.floor] : null;
    if (!spec || this.rig.mode === "interior") return;
    this.applyInterior(spec, false);
    this.rig.enter(this.reduced.matches ? 0 : 2.2);
  }

  private exit(): void {
    if (this.rig.mode === "exterior") return;
    this.applyExterior(this.floor);
    this.rig.exit(this.reduced.matches ? 0 : 1.9);
  }

  private applyInterior(spec: FloorSpec, snap: boolean): void {
    const base = orbitForYaw(spec.eye.yaw);
    // 旋转餐厅的站位跟着转台走，不必避开竖梃；其余楼层落在两根竖梃正中间
    const orbit = spec.id === "restaurant" ? base : midSpan(base, spec.eye.mullions);
    if (spec.id === "restaurant") this.restaurantOrbit = orbit;
    this.rig.spin = spec.spin ?? 0;
    this.rig.setInterior(
      {
        radius: spec.eye.radius,
        y: spec.height + spec.eye.height,
        orbit,
        pitch: spec.eye.pitch * DEG,
        fov: spec.eye.fov,
      },
      snap,
    );
  }

  private applyExterior(id: FloorId | null, fly = 0): void {
    if (id === null) {
      this.rig.focusExterior({
        target: new THREE.Vector3(0, OVERVIEW.y, 0),
        radius: OVERVIEW.radius,
        phi: OVERVIEW.phi,
        minRadius: OVERVIEW.minRadius,
      });
      return;
    }
    const f = FLOOR_BY_ID[id].focus;
    this.rig.focusExterior({
      target: new THREE.Vector3(0, f.y, 0),
      radius: f.distance,
      phi: 1.42,
      minRadius: f.radius + 26,
      theta: 4.29,
    }, false, fly);
  }

  /** 观景层之间切换：先淡出，换层后再淡入 */
  private fadeThrough(fn: () => void): void {
    window.clearTimeout(this.fadeTimer);
    if (this.reduced.matches) {
      fn();
      return;
    }
    this.fadeEl.style.opacity = "1";
    this.fadeTimer = window.setTimeout(() => {
      fn();
      this.fadeEl.style.opacity = "0";
    }, 260);
  }

  private buildLabels(): void {
    for (const spec of FLOORS) {
      const wrap = document.createElement("div");
      wrap.className = "floor-tag-wrap";
      const side = TAG_SIDE[spec.id];
      const line = document.createElement("i");
      line.className = "floor-tag-line";
      wrap.appendChild(line);
      const el = document.createElement("button");
      el.type = "button";
      el.className = "floor-tag";
      el.innerHTML = `<b>${spec.height} m</b><span>${spec.name}</span>`;
      el.addEventListener("click", () => {
        this.setFloor(spec.id);
        this.callbacks.onPickFloor?.(spec.id);
      });
      el.classList.toggle("is-left", side < 0);
      wrap.appendChild(el);
      const obj = new CSS2DObject(wrap);
      this.scene.add(obj);
      this.tags.push({ spec, obj, el, side });
    }
    for (const lm of LANDMARKS) {
      const el = document.createElement("div");
      el.className = "landmark";
      el.innerHTML = `<b>${lm.name}</b><span>${lm.note}</span>`;
      const obj = new CSS2DObject(el);
      obj.position.set(lm.x, lm.y, lm.z);
      this.scene.add(obj);
      this.marks.push(obj);
    }
  }

  private applyEnv(): void {
    const env = this.env;
    this.sky.apply(env);
    this.district.setNight(env.night);
    this.tower.setNight(env.night);
    this.city.setNight(env.night);
    this.interiors.setNight(env.night);
    this.landmarks.setNight(env.night);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(env.fog);
    fog.density = env.fogDensity;
    this.renderer.toneMappingExposure = env.exposure;
    this.bloom.strength = env.bloom * 0.7;
    this.bloom.threshold = env.bloomThreshold;
    this.scene.environment = this.sky.envMap(this.time);
  }

  private readonly onMotion = () => {
    this.rig.reducedMotion = this.reduced.matches;
  };

  private readonly resize = () => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
    this.lastShot = null;
    this.blendTime = 0;
    this.labels.setSize(w, h);
    this.viewW = w;
    this.viewH = h;
    const cam = this.rig.camera;
    cam.aspect = w / h;
    if (this.immersive) cam.clearViewOffset();
    else if (w >= WIDE) cam.setViewOffset(w, h, -PANEL_SHIFT, 0, w, h);
    else cam.setViewOffset(w, h * 0.56, 0, 0, w, h);
    cam.updateProjectionMatrix();
  };

  private readonly frame = () => {
    if (this.disposed) return;
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, Math.max(0, now - this.last));
    this.last = now;
    this.tick(dt);
    // OutputPass 输出到屏幕后会交换缓冲。短暂保留上一镜头，
    // 用已有的两个 HDR 缓冲叠化，避免穿墙、黑幕以及 CPU 回读。
    if (!this.tour.active || this.reduced.matches) this.blendTime = 0;
    else if (this.lastShot !== null && this.lastShot !== this.tour.shotId) this.blendTime = 0.38;
    this.lastShot = this.tour.shotId;
    this.blendTime = Math.max(0, this.blendTime - dt);
    this.dissolve.enabled = this.blendTime > 0;
    this.dissolve.map = this.composer.writeBuffer.texture;
    this.dissolve.opacity = THREE.MathUtils.smoothstep(this.blendTime, 0, 0.38);
    this.output.needsSwap = !this.dissolve.enabled;
    this.composer.render();
    this.labels.render(this.scene, this.rig.camera);
  };

  /** 调试：不渲染，直接把时间轴推进若干秒（无头截图用，结果与帧率无关） */
  advance(seconds: number): void {
    const step = 1 / 60;
    for (let t = 0; t < seconds; t += step) this.tick(step);
  }

  private tick(dt: number): void {
    this.elapsed += dt;

    const gap = this.timeGoal - this.time;
    if (gap !== 0) {
      this.time = Math.abs(gap) < 0.002 ? this.timeGoal : this.time + gap * (1 - Math.exp(-2.6 * dt));
      blendEnv(this.env, this.time);
      this.applyEnv();
    }

    this.tour.update(dt);
    this.rig.update(dt * this.tour.rate);
    if (this.rig.walker) this.callbacks.onWalk?.(this.rig.walker);
    const cam = this.rig.camera;
    cam.updateMatrixWorld();
    this.district.update(dt);
    this.tower.update(this.elapsed);
    this.city.update(dt, this.elapsed);
    this.landmarks.update(dt, this.elapsed);
    this.interiors.turntable.rotation.y = this.restaurantOrbit - this.rig.orbitAngle;
    const id = this.destination;
    this.district.show(
      id === "pearl" || id === "skyline" ? null : id,
      this.mode === "interior" && !this.rig.flying,
      cam,
      this.isolated,
    );
    this.daylight.update(this.time,this.timeGoal,this.mode==="interior"||this.rig.flying,this.isolated);
    this.sky.follow(cam);
    this.guides.update(cam,id,!this.immersive&&this.mode==="exterior"&&!this.tour.active,this.viewW,this.viewH);
    this.updateOverlay();
    if (!this.tour.active) this.updateHud(this.elapsed);
  }

  /** 楼层标签、聚焦环、室内的显隐 */
  private updateOverlay(): void {
    const exterior = this.rig.mode === "exterior";
    const flying = this.rig.flying;
    const spec = this.floor ? FLOOR_BY_ID[this.floor] : null;

    // 标签贴在塔的左右两侧（相对相机），同侧标签在屏幕上至少隔开 TAG_GAP
    const cam = this.rig.camera;
    // 标签落进面板范围（宽屏在左侧，窄屏在底部）就隐藏，免得压在面板上
    const underPanel = (obj: THREE.Object3D): boolean => {
      const v = this.tmp2.copy(obj.position).project(cam);
      if (v.z > 1) return false;
      const x = (v.x * 0.5 + 0.5) * this.viewW;
      const y = (0.5 - v.y * 0.5) * this.viewH;
      return this.viewW >= WIDE ? x < PANEL_SHIFT * 2 + 48 : y > this.viewH * 0.5 - 24;
    };
    const right = this.tmp.setFromMatrixColumn(cam.matrixWorld, 0);
    right.y = 0;
    right.normalize();
    const dist = Math.max(1, Math.hypot(cam.position.x, cam.position.z));
    const pxPerMeter = this.viewH / 2 / (Math.tan((cam.fov * DEG) / 2) * dist);
    const minGap = TAG_GAP / pxPerMeter;
    const lastY: Record<number, number> = {};
    for (const tag of [...this.tags].sort((a, b) => a.spec.focus.y - b.spec.focus.y)) {
      const r = tag.spec.focus.radius + 9;
      const y = tag.spec.focus.y;
      const prev = lastY[tag.side];
      const lift = prev !== undefined ? Math.max(0, prev + minGap - y) : 0;
      lastY[tag.side] = y + lift;
      tag.obj.position.set(right.x * r * tag.side, y, right.z * r * tag.side);
      tag.obj.visible =
        !this.tour.active && !this.immersive && this.destination === "pearl" && exterior && !flying && !underPanel(tag.obj);
      tag.el.classList.toggle("is-active", tag.spec.id === this.floor);
      const dx = tag.side * 24;
      const dy = -lift * pxPerMeter;
      const style = tag.obj.element.style;
      style.setProperty("--dx", dx.toFixed(1));
      style.setProperty("--dy", dy.toFixed(1));
      style.setProperty("--len", Math.hypot(dx, dy).toFixed(1));
      style.setProperty("--rot", Math.atan2(dy, dx).toFixed(3));
    }

    const showMarks = exterior ? this.rig.distance > 420 : true;
    this.marks.forEach((mark, i) => {
      mark.visible =
        !this.tour.active && !this.immersive &&
        this.destination === "pearl" &&
        LANDMARKS[i]?.id !== "pearl" &&
        showMarks &&
        !flying &&
        !underPanel(mark);
    });

    this.ring.visible = !this.tour.active && !this.immersive && exterior && spec !== null && !flying;
    if (spec) {
      this.ring.position.y = spec.focus.y;
      this.ring.scale.setScalar(spec.focus.radius + 5);
      this.ring.material.opacity = 0.55 + 0.3 * Math.sin(this.elapsed * 3);
    }

    for (const [id, room] of Object.entries(this.interiors.rooms)) {
      if (room) room.visible = id === this.floor && (!exterior || flying);
    }
  }

  private updateHud(now: number): void {
    if (now - this.hudAt < 0.12) return;
    this.hudAt = now;
    const spec = this.floor ? FLOOR_BY_ID[this.floor] : null;
    const id = this.destination;
    const deck = id === "pearl" || id === "skyline" ? spec?.height : this.rig.walker?.room.height;
    if (this.rig.mode !== "interior" || this.rig.flying || deck === undefined) {
      if (this.hudShown) {
        this.hudShown = false;
        this.hudKey = "";
        this.callbacks.onHud?.(null);
      }
      return;
    }
    const cam = this.rig.camera;
    const facing = cam.getWorldDirection(this.tmp);
    const heading = (Math.atan2(facing.x, -facing.z) / DEG + 360) % 360;
    const half = Math.atan(Math.tan((cam.fov * DEG) / 2) * cam.aspect) / DEG;
    let best: (typeof LANDMARKS)[number] | null = null;
    let bestDiff = half;
    let bestDist = 0;
    for (const lm of LANDMARKS) {
      if (lm.id === id) continue;
      const dx = lm.x - cam.position.x;
      const dz = lm.z - cam.position.z;
      const bearing = Math.atan2(dx, -dz) / DEG;
      const diff = Math.abs(((bearing - heading + 540) % 360) - 180);
      if (diff < bestDiff) {
        best = lm;
        bestDiff = diff;
        bestDist = Math.hypot(dx, dz);
      }
    }
    const key = `${id}|${deck}|${Math.round(heading / 2)}|${best?.id ?? ""}`;
    if (key === this.hudKey) return;
    this.hudKey = key;
    this.hudShown = true;
    this.callbacks.onHud?.({
      altitude: deck,
      heading,
      landmark: best?.name ?? null,
      note: best?.note ?? null,
      distance: best ? Math.round(bestDist) : null,
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.reduced.removeEventListener("change", this.onMotion);
    window.clearTimeout(this.fadeTimer);
    this.guides.dispose();
    this.tour.dispose();
    this.rig.dispose();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach(disposeMaterial);
      else if (mat) disposeMaterial(mat);
    });
    this.daylight.dispose();
    this.sky.dispose();
    this.bloom.dispose();
    this.dissolve.dispose();
    this.output.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.canvas.remove();
    this.fadeEl.remove();
    this.labels.domElement.remove();
  }
}
