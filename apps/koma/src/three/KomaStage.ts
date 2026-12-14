import * as THREE from "three";
import {
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
} from "postprocessing";
import {
  KOMA_CAST,
  type CharacterId,
  type GarmentFrame,
  type GarmentPiece,
  type KomaCharacter,
} from "../data/cast.js";
import { BG, DISC_R, FOV, RING_R, SPACING, STEP } from "./constants.js";
import { createDiscTexture } from "./proceduralTextures.js";
import { createBlobTexture, createHalftoneTextTexture } from "./textures.js";
import { loadVrm } from "./vrm/loadVrm.js";
import { VrmCharacter } from "./vrm/VrmCharacter.js";

export type KomaStageMode = "home" | "cast" | "look";

export interface KomaStageCallbacks {
  /** 转盘转到新模特 / 单人页换人完成 */
  onActive?: (index: number) => void;
  /** 点击模特（未拖拽） */
  onPick?: (index: number) => void;
  /** 首页横向拖拽超过阈值 */
  onHomeDrag?: (dir: number) => void;
  /** 单人页：鼠标悬停到模特身上的某个部位（单品 id），移开为 null */
  onHoverPart?: (productId: string | null) => void;
  /** 单人页：点击模特身上的某个部位（单品 id） */
  onPickPart?: (productId: string | null) => void;
}

export interface StageCharacter {
  readonly id: CharacterId;
  readonly index: number;
  readonly def: KomaCharacter;
  readonly character: VrmCharacter;
  readonly group: THREE.Group;
  readonly height: number;
  readonly blob: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
}

interface Rig {
  readonly pos: readonly [number, number, number];
  readonly target: readonly [number, number, number];
}

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const mod = (a: number, n: number) => ((a % n) + n) % n;
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();

/**
 * 3D 舞台：列队 → 转盘 → 单人展示的镜头、布局与后期。
 *
 * 舞台自己持有全部动画状态（镜头、雾、聚焦、转盘惯性），界面层只推进「目标值」，
 * 于是转场、推镜、聚焦都是连续插值的。
 */
export class KomaStage {
  readonly canvas: HTMLCanvasElement;
  /** 舞台上的模特，下标即角色序号 */
  readonly chars: StageCharacter[] = [];
  callbacks: KomaStageCallbacks;

  active = 0;
  hover = -1;
  dragging = false;
  swapping = false;
  swapTo: number | null = null;
  mode: KomaStageMode = "home";
  time = 0;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly camTarget = new THREE.Vector3(0, 0.8, 0);
  private readonly bgColor = new THREE.Color(BG);
  private readonly tint = new THREE.Color(BG);
  private readonly sun: THREE.DirectionalLight;
  private readonly floor: THREE.Mesh;
  private readonly disc: THREE.Group;
  private readonly discMaterials: THREE.Material[];
  private readonly discTexture: THREE.CanvasTexture;
  private readonly blobTexture: THREE.CanvasTexture;
  private readonly backdrop: THREE.Mesh;
  private readonly backdropMat: THREE.MeshBasicMaterial;
  private readonly textCache = new Map<string, THREE.CanvasTexture>();
  private backdropText = "KOMA";
  private backdropFade = 1;

  private mix = 0; // 0 首页列队 → 1 转盘
  private mixT = 0;
  private look = 0; // 0 → 1 单人展示
  private lookT = 0;
  private spin = 0;
  private spinT = 0;
  private spinVel = 0;
  private lookYaw = 0;
  private lookYawT = 0;
  private lookZoom = 1;
  private lookZoomT = 1;
  private focus = { y: 0.5, h: 1 };
  private focusT = { y: 0.5, h: 1 };

  private readonly pointer = new THREE.Vector2(0, 0);
  private readonly pointerSmooth = new THREE.Vector2(0, 0);
  /** 单人页当前悬停到的部位（单品 id） */
  private hoverPart: string | null = null;
  /** 当前聚焦的单品 id，用来在推近镜头后保持焦点不被相邻部位抢走 */
  private focusProductId: string | null = null;

  private width = 1;
  private heightPx = 1;
  private aspect = 1;
  private shadowTick = 0;
  private disposed = false;
  private readonly unbind: Array<() => void> = [];

  private readonly composer: EffectComposer;
  private readonly dof: DepthOfFieldEffect;

  // 截图用的离屏渲染
  private readonly snapRT = new THREE.WebGLRenderTarget(256, 256, { samples: 4 });
  private readonly snapCam = new THREE.PerspectiveCamera(18, 1, 0.1, 30);
  private readonly snapCanvas = document.createElement("canvas");

  constructor(canvas: HTMLCanvasElement, callbacks: KomaStageCallbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    const renderer = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    const scene = this.scene;
    scene.background = this.bgColor;
    scene.fog = new THREE.Fog(BG, 9.5, 20);

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);

    // 灯光：主光决定卡通明暗分界与地面投影方向
    const sun = (this.sun = new THREE.DirectionalLight(0xffffff, 1));
    sun.position.set(-2.4, 6.5, 4.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -6.5;
    sc.right = 6.5;
    sc.top = 6.5;
    sc.bottom = -6.5;
    sc.near = 1;
    sc.far = 24;
    sun.shadow.radius = 6;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    scene.add(new THREE.AmbientLight(0xffffff, 0.18));

    // 地面：只接收阴影，本身透明
    const floor = (this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.ShadowMaterial({ opacity: 0.22, depthWrite: false })
    ));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.004;
    floor.receiveShadow = true;
    floor.renderOrder = -1;
    scene.add(floor);

    // 转盘
    this.discTexture = createDiscTexture();
    this.blobTexture = createBlobTexture();
    const disc = (this.disc = new THREE.Group());
    const top = new THREE.MeshBasicMaterial({
      map: this.discTexture,
      transparent: true,
    });
    const side = new THREE.MeshBasicMaterial({
      color: "#e4e1db",
      transparent: true,
    });
    const bottom = new THREE.MeshBasicMaterial({
      color: "#e4e1db",
      transparent: true,
    });
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(DISC_R, DISC_R, 0.09, 128),
      [side, top, bottom]
    );
    cyl.position.y = -0.045;
    cyl.renderOrder = -2;
    disc.add(cyl);
    const lip = new THREE.Mesh(
      new THREE.RingGeometry(DISC_R + 0.005, DISC_R + 0.16, 128),
      new THREE.MeshBasicMaterial({ color: "#eceae5", transparent: true })
    );
    lip.rotation.x = -Math.PI / 2;
    lip.position.y = -0.03;
    lip.renderOrder = -2;
    disc.add(lip);
    this.discMaterials = [top, side, bottom, lip.material];
    disc.visible = false;
    scene.add(disc);

    // 背景大字
    this.backdropMat = new THREE.MeshBasicMaterial({
      map: createHalftoneTextTexture("KOMA"),
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(12.6, 3.15),
      this.backdropMat
    );
    this.backdrop.position.set(0, 1.62, -4);
    this.backdrop.renderOrder = -3;
    scene.add(this.backdrop);

    // 后期：只有景深，背景色与卡通着色保持原样
    this.composer = new EffectComposer(renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: 4,
    });
    this.composer.addPass(new RenderPass(scene, this.camera));
    this.dof = new DepthOfFieldEffect(this.camera, {
      focusDistance: 5.3,
      focusRange: 2.4,
      bokehScale: 0,
    });
    this.composer.addPass(new EffectPass(this.camera, this.dof));

    this.snapRT.texture.colorSpace = THREE.SRGBColorSpace;

    this.bindPointer();
    this.resize();
  }

  // ---------- 模特 ----------

  addCharacter(
    character: VrmCharacter,
    def: KomaCharacter,
    index: number
  ): StageCharacter {
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.62),
      new THREE.MeshBasicMaterial({
        map: this.blobTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.7,
      })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.006;
    blob.renderOrder = -1;
    character.group.add(blob);

    const entry: StageCharacter = {
      id: def.id,
      index,
      def,
      character,
      group: character.group,
      height: character.height,
      blob,
    };
    this.chars.push(entry);
    this.scene.add(character.group);
    this.layout(0);
    return entry;
  }

  /** 并行载入全部模特；onProgress 给出平均下载进度与已完成的模特数 */
  async loadCharacters(
    onProgress?: (ratio: number, done: number) => void
  ): Promise<StageCharacter[]> {
    const progress = new Array<number>(KOMA_CAST.length).fill(0);
    let done = 0;
    const report = () => {
      const ratio = progress.reduce((a, b) => a + b, 0) / KOMA_CAST.length;
      onProgress?.(ratio, done);
    };
    report();

    const loaded = await Promise.all(
      KOMA_CAST.map(async (def, index) => {
        const vrm = await loadVrm(def.model, (p) => {
          progress[index] = p;
          report();
        });
        done += 1;
        report();
        const character = new VrmCharacter(vrm, {
          height: def.height,
          index,
          pose: def.pose,
        });
        return { def, index, character };
      })
    );

    if (this.disposed) return this.chars;
    for (const { def, index, character } of loaded) {
      this.addCharacter(character, def, index);
    }
    return this.chars;
  }

  get count(): number {
    return this.chars.length;
  }

  // ---------- 视图切换 ----------

  setMode(mode: KomaStageMode, index = this.active): void {
    const prev = this.mode;
    this.mode = mode;
    this.active = index;
    this.spinVel = 0;
    if (mode === "home") {
      this.mixT = 0;
      this.lookT = 0;
      this.spinT = 0;
    } else if (mode === "cast") {
      this.mixT = 1;
      this.lookT = 0;
      this.lookYawT = 0;
      this.goTo(index, prev === "home");
    } else {
      this.mixT = 1;
      this.lookT = 1;
      this.lookYawT = 0;
      this.setFocus(null);
    }
  }

  /** 把某位模特转到正前方（走最短的那一侧） */
  goTo(index: number, instant = false): void {
    const target = -index * STEP;
    this.spinT =
      target +
      Math.PI * 2 * Math.round((this.spinT - target) / (Math.PI * 2));
    this.spinVel = 0;
    if (instant) this.spin = this.spinT;
  }

  step(dir: number): void {
    this.spinVel = 0;
    this.spinT = (Math.round(this.spinT / STEP) - dir) * STEP;
  }

  /**
   * 推镜到某个部位。
   * productId 用来在推近之后仍把焦点锁在这个部位——镜头推近后相邻部位的命中框
   * 会跟着变大，不锁定的话焦点会在两个部位之间来回跳。
   */
  setFocus(frame: GarmentFrame | null, productId: string | null = null): void {
    this.focusProductId = productId;
    if (frame) this.focusT = { y: frame.y ?? 0.5, h: frame.h };
    else this.focusT = { y: 0.5, h: 1 };
  }

  rotateLook(delta: number): void {
    this.lookYawT += delta;
  }

  zoomLook(factor: number): void {
    this.lookZoomT = clamp(this.lookZoomT * factor, 0.62, 1.25);
  }

  /** 单人页换角色：先退回转盘（镜头拉远），等转盘转到新角色后再推进去 */
  swapLook(index: number): void {
    this.swapTo = index;
    this.swapping = true;
    this.lookT = 0.24;
    this.goTo(index);
  }

  setBackdrop(text: string, opts?: { color?: string; dots?: boolean }): void {
    if (text === this.backdropText) return;
    this.backdropText = text;
    let texture = this.textCache.get(text);
    if (!texture) {
      texture = createHalftoneTextTexture(text, opts);
      this.textCache.set(text, texture);
    }
    this.backdropMat.map = texture;
    this.backdropMat.needsUpdate = true;
    this.backdropFade = 0; // 换字时淡入
  }

  setTint(color: string | null): void {
    this.tint.set(color || BG);
  }

  // ---------- 尺寸 ----------

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.width = w;
    this.heightPx = h;
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  private rig(): { home: Rig; cast: Rig; look: Rig } {
    const a = this.aspect;
    return {
      home: {
        pos: [0, 1.2, 7.25 * Math.min(2.1, Math.max(1, 1.66 / a))],
        target: [0, 0.74, 0],
      },
      cast: {
        pos: [0, 1.95, 7.6 * Math.min(1.7, Math.max(1, 1.5 / a))],
        target: [0, 0.62, 0.4],
      },
      look: {
        pos: [0, 0.98, 3.95 * Math.max(1, 1.2 / a)],
        target: [0, 0.86, 0],
      },
    };
  }

  // ---------- 交互 ----------

  private bindPointer(): void {
    const el = this.canvas;
    let down: {
      x: number;
      y: number;
      lastX: number;
      t: number;
      moved: number;
      id: number;
    } | null = null;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      down = {
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        t: performance.now(),
        moved: 0,
        id: e.pointerId,
      };
      el.setPointerCapture(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      this.pointer.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -(((e.clientY - rect.top) / rect.height) * 2 - 1)
      );

      let dx = 0;
      if (down) {
        dx = e.clientX - down.lastX;
        down.lastX = e.clientX;
        down.moved = Math.max(
          down.moved,
          Math.hypot(e.clientX - down.x, e.clientY - down.y)
        );
        if (down.moved > 6) this.dragging = true;
      }

      // 单人页：鼠标悬停到模特身上的部位就推镜过去
      // 命中新的部位才通知（没命中就保持现状，避免推近之后焦点在几个部位之间来回跳）
      if (this.mode === "look") {
        if (this.dragging) {
          this.setHoverPart(null);
        } else {
          const part = this.pickPart(e.clientX, e.clientY);
          if (part) this.setHoverPart(part);
        }
      }

      if (!down) return;
      if (!this.dragging) return;
      if (this.mode === "cast") {
        this.spinT -= dx * 0.0052;
        this.spinVel = clamp(
          (-dx * 0.0052) / Math.max(1 / 60, (performance.now() - down.t) / 1000),
          -6,
          6
        );
        down.t = performance.now();
      } else if (this.mode === "look") {
        this.lookYawT += dx * 0.008;
      } else if (this.mode === "home" && Math.abs(e.clientX - down.x) > 46) {
        const dir = e.clientX - down.x;
        down = null;
        this.dragging = false;
        this.callbacks.onHomeDrag?.(dir);
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!down) return;
      const wasClick = down.moved <= 6 && performance.now() - down.t < 500;
      down = null;
      this.dragging = false;
      if (!wasClick) return;
      if (this.mode === "look") {
        // 单人页：点击模特身上的部位 = 点击对应的商品
        this.callbacks.onPickPart?.(this.pickPart(e.clientX, e.clientY));
        return;
      }
      const hit = this.pick(e.clientX, e.clientY);
      if (hit >= 0) this.callbacks.onPick?.(hit);
    };

    const onCancel = () => {
      down = null;
      this.dragging = false;
    };

    const onLeave = () => {
      if (!down) this.pointer.set(0, 0);
      this.setHoverPart(null);
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onCancel);
    el.addEventListener("pointerleave", onLeave);
    this.unbind.push(() => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onCancel);
      el.removeEventListener("pointerleave", onLeave);
    });
  }

  /** 屏幕坐标 → 命中的模特序号（用身体中轴线近似，越靠前越优先），未命中返回 -1 */
  pick(clientX: number, clientY: number): number {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    let best = -1;
    let bestDist = Infinity;
    for (const c of this.chars) {
      if (!c.group.visible) continue;
      const dist = this.camera.position.distanceTo(c.group.position);
      const ppm = rect.height / (2 * dist * tanHalf);
      const feet = this.toScreen(
        tmpV.setFromMatrixPosition(c.group.matrixWorld),
        rect
      );
      const head = this.toScreen(
        tmpV2.set(0, c.height, 0).applyMatrix4(c.group.matrixWorld),
        rect
      );
      const vx = head.x - feet.x;
      const vy = head.y - feet.y;
      const len2 = vx * vx + vy * vy || 1;
      const u = clamp(((px - feet.x) * vx + (py - feet.y) * vy) / len2, 0, 1);
      const d = Math.hypot(px - (feet.x + vx * u), py - (feet.y + vy * u));
      if (d < ppm * 0.3 && dist < bestDist) {
        bestDist = dist;
        best = c.index;
      }
    }
    return best;
  }

  private toScreen(
    world: THREE.Vector3,
    rect: DOMRect
  ): { x: number; y: number } {
    tmpV2.copy(world).project(this.camera);
    return {
      x: (tmpV2.x * 0.5 + 0.5) * rect.width,
      y: (-tmpV2.y * 0.5 + 0.5) * rect.height,
    };
  }

  // ---------- 单人页：模特身上的部位命中 ----------

  /**
   * 部位取景框：头部取景按该模特实际头高换算，其余部位直接用配置值。
   */
  private resolvePartFrame(
    frame: GarmentFrame,
    character: VrmCharacter | undefined
  ): { x: number; y: number; h: number } {
    if (frame.head && character) {
      return { x: frame.x ?? 0, y: character.headRatio, h: frame.h };
    }
    return { x: frame.x ?? 0, y: frame.y ?? 0.5, h: frame.h };
  }

  /**
   * 单品部位在屏幕上的包围盒（含部位中心的屏幕坐标）。
   * 用单品自己的取景框（部位中心 + 取景高度）在模型局部空间里围一个矩形，
   * 跟着模特一起旋转，再投影到屏幕，得到这块"衣服/鞋子/发饰"在画面里的范围。
   */
  private partBox(
    entry: StageCharacter,
    product: GarmentPiece
  ): {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    cx: number;
    cy: number;
  } | null {
    const shot = this.resolvePartFrame(product.frame, entry.character);
    const halfH = (shot.h * entry.height) / 2;
    const halfW = Math.min(halfH * 0.85, 0.26);
    const cx = shot.x;
    const cy = shot.y * entry.height;
    const rect = this.renderer.domElement.getBoundingClientRect();

    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const world = new THREE.Vector3(
          cx + sx * halfW,
          cy + sy * halfH,
          0.16
        ).applyMatrix4(entry.group.matrixWorld);
        const p = this.toScreen(world, rect);
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        y0 = Math.min(y0, p.y);
        y1 = Math.max(y1, p.y);
      }
    }
    const center = this.toScreen(
      new THREE.Vector3(cx, cy, 0.16).applyMatrix4(entry.group.matrixWorld),
      rect
    );
    return { x0, y0, x1, y1, cx: center.x, cy: center.y };
  }

  /**
   * 单人页：屏幕坐标落在当前模特的哪个部位上（返回单品 id，没命中返回 null）。
   * 多个部位重叠时取离指针最近的那个部位中心——小饰品（胸针、发饰）不会
   * 把大件（衬衫、裙子）的命中抢走。
   */
  pickPart(clientX: number, clientY: number): string | null {
    if (this.mode !== "look") return null;
    const entry = this.chars[this.active];
    if (!entry) return null;

    const rect = this.renderer.domElement.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const pad = 6; // 边缘留一点余量，避免边界抖动

    let hitId: string | null = null;
    let hitDist = Infinity;
    let hitArea = Infinity;
    for (const product of entry.def.products) {
      const box = this.partBox(entry, product);
      if (!box) continue;
      if (
        px < box.x0 - pad ||
        px > box.x1 + pad ||
        py < box.y0 - pad ||
        py > box.y1 + pad
      ) {
        continue;
      }
      const dist = Math.hypot(px - box.cx, py - box.cy);
      const area = (box.x1 - box.x0) * (box.y1 - box.y0);
      if (dist < hitDist - 1 || (Math.abs(dist - hitDist) <= 1 && area < hitArea)) {
        hitDist = dist;
        hitArea = area;
        hitId = product.id;
      }
    }

    // 已经聚焦的部位优先，避免推近后焦点被相邻的大命中框抢走
    if (this.focusProductId && hitId !== this.focusProductId) {
      const focused = entry.def.products.find((p) => p.id === this.focusProductId);
      if (focused) {
        const box = this.partBox(entry, focused);
        if (
          box &&
          px >= box.x0 - pad &&
          px <= box.x1 + pad &&
          py >= box.y0 - pad &&
          py <= box.y1 + pad
        ) {
          return focused.id;
        }
      }
    }

    return hitId;
  }

  private setHoverPart(productId: string | null): void {
    if (productId === this.hoverPart) return;
    this.hoverPart = productId;
    this.callbacks.onHoverPart?.(productId);
  }

  /** 世界坐标 → 页面坐标（用于热点标签） */
  project(world: THREE.Vector3): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const p = this.toScreen(world, rect);
    return { x: p.x + rect.left, y: p.y + rect.top };
  }

  // ---------- 每帧 ----------

  private layout(dt: number): void {
    const t = this.time;
    const mix = smooth(clamp(this.mix, 0, 1));
    const look = smooth(clamp(this.look, 0, 1));
    const n = this.chars.length;
    const narrow = this.aspect < 0.9;
    // 窄屏列队更紧凑，避免镜头退到雾里
    const spacing = THREE.MathUtils.lerp(narrow ? 0.82 : SPACING, SPACING, mix);

    for (const c of this.chars) {
      const i = c.index;
      const a = i * STEP + this.spin;
      let x = THREE.MathUtils.lerp(
        (i - (n - 1) / 2) * spacing,
        Math.sin(a) * RING_R,
        mix
      );
      let z = THREE.MathUtils.lerp(0, Math.cos(a) * RING_R, mix);
      // 站上转盘后微微朝外侧身，但整体面向镜头
      let yaw = THREE.MathUtils.lerp(0, Math.sin(a) * 0.62, mix);
      const scale = 1;
      if (look > 0) {
        if (i === this.active) {
          x = THREE.MathUtils.lerp(x, 0, look);
          z = THREE.MathUtils.lerp(z, 0, look);
          yaw = THREE.MathUtils.lerp(yaw, this.lookYaw, look);
        } else {
          // 其他模特退到后方，被雾吃掉
          x *= 1 + look * 1.6;
          z -= look * 7;
        }
      }
      c.group.position.set(x, 0, z);
      c.group.rotation.y = yaw;
      c.group.scale.setScalar(scale);
      c.group.visible = i === this.active || look < 0.985;
      c.blob.material.opacity = 0.7 * (1 - look * 0.15);

      // 视线：靠近镜头时，头会轻微跟着指针转
      const facing = Math.cos(yaw);
      const px = c.group.position.x;
      const dx = this.pointerSmooth.x - clamp(px / 3.2, -1, 1);
      const strength = this.hover === i ? 0.55 : 0.26;
      const lookYawT =
        facing > 0.2 ? clamp(dx * strength * facing, -0.5, 0.5) : 0;
      const lookPitchT =
        facing > 0.2 ? clamp(-this.pointerSmooth.y * 0.1, -0.12, 0.12) : 0;
      c.character.setLookTarget(lookYawT, lookPitchT);
      c.character.update(t, dt);
    }

    // 转盘
    this.disc.visible = mix > 0.002;
    const discOpacity = clamp(mix * 1.6, 0, 1) * (1 - look); // 单人页收起转盘
    for (const m of this.discMaterials) m.opacity = discOpacity;
    this.disc.rotation.y = this.spin;
    this.disc.scale.setScalar(0.86 + 0.14 * mix);

    // 雾：首页几乎没有，转盘页把后排推远，单人页只留主角
    const fog = this.scene.fog as THREE.Fog;
    const fogNear = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(9.5, 6.0, mix),
      5.4,
      look
    );
    const fogFar = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(20, 10.6, mix),
      8.6,
      look
    );

    // 背景色
    this.bgColor.set(BG).lerp(this.tint, look);

    // 背景大字
    const bd = this.backdropMat;
    this.backdropFade = Math.min(1, this.backdropFade + dt * 2.4);
    bd.opacity =
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(1, 0.55, mix), 0.26, look) *
      smooth(this.backdropFade);

    // 镜头
    const rig = this.rig();
    const cam = this.camera;
    const f = this.focus;
    const k = Math.min(1, dt * 5);
    f.y += (this.focusT.y - f.y) * k;
    f.h += (this.focusT.h - f.h) * k;
    this.lookZoom += (this.lookZoomT - this.lookZoom) * k;
    const ch = this.chars[this.active];
    const H = ch ? ch.height : 1.66;
    // 单人取景：模特占画面约六成，脚底留出提示行；窄屏再收一点给商品条让位
    const lookFrame = narrow ? 0.44 : 0.62;
    // 极小的单品（领带、发饰）放宽取景，避免被推到贴脸距离
    const effH = Math.max(f.h, 0.22);
    const lookDist =
      ((effH * H) / lookFrame / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)))) *
      this.lookZoom;
    const lookY = f.y * H;
    const lx = rig.look.pos[0];
    const ly = lookY + 0.1;
    const lz = Math.max(lookDist, 0.9);

    const px = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(rig.home.pos[0], rig.cast.pos[0], mix),
      lx,
      look
    );
    const py = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(rig.home.pos[1], rig.cast.pos[1], mix),
      ly,
      look
    );
    const pz = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(rig.home.pos[2], rig.cast.pos[2], mix),
      lz,
      look
    );
    const tx = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(rig.home.target[0], rig.cast.target[0], mix),
      0,
      look
    );
    const ty = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(rig.home.target[1], rig.cast.target[1], mix),
      lookY,
      look
    );
    const tz = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(rig.home.target[2], rig.cast.target[2], mix),
      0,
      look
    );

    const par = this.pointerSmooth;
    const parallax = 1 - look * 0.6;
    cam.position.set(
      px + par.x * 0.16 * parallax,
      py + par.y * 0.05 * parallax,
      pz
    );
    this.camTarget.set(tx, ty, tz);
    cam.lookAt(this.camTarget);

    // 窄屏镜头退得远，雾要跟着放开，否则整排模特消失在雾里
    const fogScale = Math.max(1, (cam.position.length() - 6) / 6);
    fog.near = fogNear * fogScale;
    fog.far = fogFar * fogScale;
    fog.color.copy(this.bgColor);
  }

  tick(dt: number): void {
    this.time += dt;
    const e = (r: number) => 1 - Math.exp(-r * dt);
    this.mix += (this.mixT - this.mix) * e(4.2);
    this.look += (this.lookT - this.look) * e(4.8);
    if (Math.abs(this.mixT - this.mix) < 0.0008) this.mix = this.mixT;
    if (Math.abs(this.lookT - this.look) < 0.0008) this.look = this.lookT;
    this.pointerSmooth.lerp(this.pointer, Math.min(1, dt * 6));

    // 转盘旋转与惯性
    if (this.mode === "cast" && !this.dragging) {
      if (Math.abs(this.spinVel) > 0.03) {
        this.spinT += this.spinVel * dt;
        this.spinVel *= Math.exp(-3.2 * dt);
      } else if (this.spinVel !== 0) {
        this.spinVel = 0;
        this.spinT = Math.round(this.spinT / STEP) * STEP;
      }
    }
    this.spin += (this.spinT - this.spin) * e(this.dragging ? 24 : 6.5);
    this.lookYaw += (this.lookYawT - this.lookYaw) * e(9);

    // 单人页换角色：镜头已拉远且转盘停稳后，把新角色推到台前
    if (this.swapping && this.mode === "look") {
      const settled = Math.abs(this.spinT - this.spin) < 0.03;
      if (this.look < 0.3 && settled && this.swapTo !== null) {
        this.active = this.swapTo;
        this.callbacks.onActive?.(this.active);
        this.lookT = 1;
        this.swapTo = null;
        this.swapping = false;
      }
    }

    if (this.mode === "cast" && this.count) {
      const idx = mod(Math.round(-this.spinT / STEP), this.count);
      if (idx !== this.active) {
        this.active = idx;
        this.callbacks.onActive?.(idx);
      }
    }

    this.layout(dt);

    // 景深：只在转盘/单人页开启，焦点始终在主角身上
    const activeChar = this.chars[this.active];
    const focusDist = this.camera.position.distanceTo(
      activeChar ? activeChar.group.position : this.camTarget
    );
    const blur =
      smooth(clamp(this.mix, 0, 1)) * THREE.MathUtils.lerp(3.4, 4.2, this.look);
    this.dof.cocMaterial.focusDistance = focusDist;
    this.dof.cocMaterial.focusRange = THREE.MathUtils.lerp(2.3, 3.2, this.look);
    this.dof.bokehScale = blur;
    this.dof.blendMode.opacity.value = clamp(blur / 0.5, 0, 1); // 后期通道必须始终保留，否则没有画面输出到屏幕

    // 阴影贴图：舞台在动时每帧刷新，静止时降频
    const moving =
      Math.abs(this.spinT - this.spin) > 1e-3 ||
      Math.abs(this.mixT - this.mix) > 1e-3 ||
      Math.abs(this.lookT - this.look) > 1e-3;
    this.shadowTick = (this.shadowTick + 1) % 4;
    if (moving || this.shadowTick === 0) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.composer.render(dt);
  }

  // ---------- 截图：头像与单品缩略图 ----------

  /** 把模特身上某一块直接渲染成 PNG dataURL（frame.y 必须已经解析成实际比例）。 */
  snapshot(
    entry: StageCharacter,
    frame: GarmentFrame & { y: number },
    outW = 200,
    outH = 240
  ): string {
    const { renderer, scene, snapCam, snapRT, snapCanvas } = this;
    const group = entry.group;
    const saved = {
      pos: group.position.clone(),
      rot: group.rotation.y,
      vis: group.visible,
    };
    const fog = scene.fog;
    const bg = scene.background;
    const hidden: THREE.Group[] = [];
    for (const c of this.chars) {
      if (c !== entry && c.group.visible) {
        c.group.visible = false;
        hidden.push(c.group);
      }
    }
    group.visible = true;
    group.position.set(0, 0, 0);
    group.rotation.y = frame.yaw ?? 0.32;
    group.updateMatrixWorld(true);
    entry.blob.visible = false;
    scene.fog = null;
    scene.background = null;
    const env = [this.backdrop, this.disc, this.floor];
    const envVisible = env.map((o) => o.visible);
    env.forEach((o) => (o.visible = false)); // 缩略图只要模特本身

    snapRT.setSize(outW, outH);
    snapCam.aspect = outW / outH;
    snapCam.fov = 16;
    const frameH = frame.h * entry.height;
    const dist =
      frameH / (2 * Math.tan(THREE.MathUtils.degToRad(snapCam.fov / 2)));
    const cy = frame.y * entry.height;
    snapCam.position.set(frame.x ?? 0, cy + frameH * 0.04, dist);
    snapCam.lookAt(frame.x ?? 0, cy, 0);
    snapCam.updateProjectionMatrix();

    const prevTarget = renderer.getRenderTarget();
    const prevColor = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    renderer.setRenderTarget(snapRT);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, snapCam);
    const buf = new Uint8Array(outW * outH * 4);
    renderer.readRenderTargetPixels(snapRT, 0, 0, outW, outH, buf);
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevColor, prevAlpha);

    entry.blob.visible = true;
    group.position.copy(saved.pos);
    group.rotation.y = saved.rot;
    group.visible = saved.vis;
    hidden.forEach((g) => (g.visible = true));
    scene.fog = fog;
    scene.background = bg;
    env.forEach((o, i) => (o.visible = envVisible[i] ?? false));

    snapCanvas.width = outW;
    snapCanvas.height = outH;
    const g = snapCanvas.getContext("2d");
    if (!g) return "";
    const img = g.createImageData(outW, outH);
    for (let y = 0; y < outH; y++) {
      const src = (outH - 1 - y) * outW * 4;
      const dst = y * outW * 4;
      for (let x = 0; x < outW * 4; x += 4) {
        const a = buf[src + x + 3] ?? 0;
        if (a === 0) continue;
        const k = 255 / a;
        img.data[dst + x] = Math.min(255, (buf[src + x] ?? 0) * k);
        img.data[dst + x + 1] = Math.min(255, (buf[src + x + 1] ?? 0) * k);
        img.data[dst + x + 2] = Math.min(255, (buf[src + x + 2] ?? 0) * k);
        img.data[dst + x + 3] = a;
      }
    }
    g.putImageData(img, 0, 0);
    return snapCanvas.toDataURL("image/png");
  }

  dispose(): void {
    this.disposed = true;
    for (const off of this.unbind) off();
    this.unbind.length = 0;
    this.composer.dispose();
    this.renderer.dispose();
    this.discTexture.dispose();
    this.blobTexture.dispose();
    this.snapRT.dispose();
    for (const texture of this.textCache.values()) texture.dispose();
    this.textCache.clear();
  }
}
