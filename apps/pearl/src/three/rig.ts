import { Walker, type Start } from "./walk";
import * as THREE from "three";
import type { ViewMode } from "../data/floors";

const clamp = THREE.MathUtils.clamp;
const damp = (cur: number, goal: number, rate: number, dt: number) => goal + (cur - goal) * Math.exp(-rate * dt);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export interface ExteriorShot {
  /** 环绕中心 */
  target: THREE.Vector3;
  radius: number;
  /** 与竖直方向的夹角 */
  phi: number;
  minRadius: number;
  theta?: number;
  envelope?: { height: number; radius: number };
}

export interface InteriorShot {
  /** 站位到塔轴的距离 */
  radius: number;
  y: number;
  /** 站位绕塔轴的角度 */
  orbit: number;
  pitch: number;
  fov: number;
}

interface Pose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

const tmp = new THREE.Vector3();
const dir = new THREE.Vector3();

/**
 * 镜头：外观是绕塔环绕（拖动 / 滚轮 / 双指），观景支持自由行走或原地环顾。
 * 两种模式之间用一段飞行过渡，界面层只给出目标机位。
 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(42, 1, 1.5, 60000);
  mode: ViewMode = "exterior";
  /** 观景时绕塔转动的角速度（弧度/秒），旋转餐厅用 */
  spin = 0;
  reducedMotion = false;

  private readonly canvas: HTMLCanvasElement;
  private readonly target = new THREE.Vector3(0, 215, 0);
  private readonly gTarget = new THREE.Vector3(0, 215, 0);
  private theta = 4.29;
  private gTheta = 4.29;
  private phi = 1.36;
  private gPhi = 1.36;
  private radius = 980;
  private gRadius = 980;
  private minRadius = 260;
  private envelope: ExteriorShot["envelope"];

  walker: Walker | null = null;
  private eyeRadius = 20;
  private eyeY = 0;
  private orbit = Math.PI;
  private gOrbit = Math.PI;
  private yawOff = 0;
  private gYawOff = 0;
  private pitch = 0;
  private gPitch = 0;
  private fov = 42;
  private gFov = 42;

  private fly: { t: number; dur: number; from: Pose; to: Pose } | null = null;
  private idle = 10;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private readonly abort = new AbortController();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const opts = { signal: this.abort.signal };
    window.addEventListener("keydown", this.onKey, opts);
    window.addEventListener("keyup", this.onKey, opts);
    window.addEventListener("blur", () => this.walker?.stop(), opts);
    document.addEventListener("visibilitychange", () => this.walker?.stop(), opts);
    canvas.style.touchAction = "none";
    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", this.onDown, opts);
    canvas.addEventListener("pointermove", this.onMove, opts);
    canvas.addEventListener("pointerup", this.onUp, opts);
    canvas.addEventListener("pointercancel", this.onUp, opts);
    canvas.addEventListener("lostpointercapture", this.onUp, opts);
    canvas.addEventListener("wheel", this.onWheel, { signal: this.abort.signal, passive: false });
  }

  get flying(): boolean {
    return this.fly !== null;
  }

  /** 当前观景站位绕塔轴的角度 */
  get orbitAngle(): number {
    return this.orbit;
  }

  /** 外观模式下镜头到环绕中心的距离 */
  get distance(): number {
    return this.radius;
  }

  private exteriorPose(out: Pose): Pose {
    const sp = Math.sin(this.gPhi);
    out.pos.set(
      this.gTarget.x + this.gRadius * sp * Math.sin(this.gTheta),
      this.gTarget.y + this.gRadius * Math.cos(this.gPhi),
      this.gTarget.z + this.gRadius * sp * Math.cos(this.gTheta),
    );
    out.look.copy(this.gTarget);
    out.fov = 42;
    return out;
  }

  private interiorPose(out: Pose): Pose {
    const a = this.gOrbit;
    const yaw = Math.atan2(Math.cos(a), -Math.sin(a)) + this.gYawOff;
    const cp = Math.cos(this.gPitch);
    out.pos.set(Math.cos(a) * this.eyeRadius, this.eyeY, Math.sin(a) * this.eyeRadius);
    out.look.set(
      out.pos.x + Math.sin(yaw) * cp * 40,
      out.pos.y + Math.sin(this.gPitch) * 40,
      out.pos.z - Math.cos(yaw) * cp * 40,
    );
    out.fov = this.gFov;
    return out;
  }

  private currentPose(out: Pose): Pose {
    out.pos.copy(this.camera.position);
    this.camera.getWorldDirection(dir);
    out.look.copy(out.pos).addScaledVector(dir, this.mode === "exterior" ? this.radius : 40);
    out.fov = this.camera.fov;
    return out;
  }

  /** 外观：把环绕中心、距离和俯仰移到新机位（方位角保持不变） */
  focusExterior(shot: ExteriorShot, snap = false): void {
    this.walker = null;
    this.idle = 0;
    if (shot.theta !== undefined) this.gTheta = shot.theta;
    this.gTarget.copy(shot.target);
    this.gRadius = shot.radius;
    this.gPhi = shot.phi;
    this.minRadius = shot.minRadius;
    this.envelope = shot.envelope;
    if (snap) {
      this.theta = this.gTheta;
      this.target.copy(this.gTarget);
      this.radius = this.gRadius;
      this.phi = this.gPhi;
    }
  }

  /** 观景：设置站位与初始朝向 */
  setInterior(shot: InteriorShot, snap: boolean): void {
    this.walker = null;
    this.eyeRadius = shot.radius;
    this.eyeY = shot.y;
    this.gOrbit = shot.orbit;
    this.gPitch = shot.pitch;
    this.gFov = shot.fov;
    this.gYawOff = 0;
    if (snap) {
      this.orbit = this.gOrbit;
      this.pitch = this.gPitch;
      this.fov = this.gFov;
      this.yawOff = 0;
    }
  }

  inspect(height: number): void {
    this.idle = 0;
    this.gTarget.y = height;
    this.minRadius = 85;
    this.gRadius = Math.min(158, this.gRadius);
    this.gPhi = 1.41;
  }

  walk(walker: Walker, start: Start): void {
    this.fly = null;
    this.mode = "interior";
    this.walker = walker;
    this.gYawOff = start[2];
    this.gPitch = start[3];
    this.gFov = 76;
    this.snap();
  }

  private readonly onKey = (event: KeyboardEvent) => {
    if (!this.walker) return;
    const down = event.type === "keydown";
    if (down && (event.ctrlKey || event.metaKey || event.altKey || event.target instanceof HTMLInputElement))
      return;
    if (this.walker.key(event.code, down)) event.preventDefault();
  };

  enter(duration: number): void {
    this.mode = "interior";
    this.startFly(this.interiorPose({ pos: tmp.clone(), look: tmp.clone(), fov: 0 }), duration);
  }

  exit(duration: number): void {
    this.mode = "exterior";
    this.startFly(this.exteriorPose({ pos: tmp.clone(), look: tmp.clone(), fov: 0 }), duration);
  }

  private startFly(to: Pose, duration: number): void {
    if (duration <= 0) {
      this.fly = null;
      this.snap();
      return;
    }
    this.fly = {
      t: 0,
      dur: duration,
      from: this.currentPose({ pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0 }),
      to: { pos: to.pos.clone(), look: to.look.clone(), fov: to.fov },
    };
  }

  /** 当前值直接等于目标值 */
  snap(): void {
    this.fly = null;
    this.target.copy(this.gTarget);
    this.radius = this.gRadius;
    this.phi = this.gPhi;
    this.orbit = this.gOrbit;
    this.pitch = this.gPitch;
    this.fov = this.gFov;
    this.yawOff = this.gYawOff;
    this.update(0);
  }

  update(dt: number): void {
    const cam = this.camera;
    this.idle += dt;

    if (this.fly) {
      const f = this.fly;
      f.t = Math.min(1, f.t + dt / f.dur);
      const e = ease(f.t);
      cam.position.lerpVectors(f.from.pos, f.to.pos, e);
      tmp.lerpVectors(f.from.look, f.to.look, e);
      cam.fov = f.from.fov + (f.to.fov - f.from.fov) * e;
      cam.near = this.mode === "interior" ? 0.12 : 1.5;
      cam.updateProjectionMatrix();
      cam.lookAt(tmp);
      if (f.t >= 1) this.snap();
      return;
    }

    if (this.mode === "exterior") {
      if (this.idle > 6 && !this.reducedMotion) this.gTheta += 0.035 * dt;
      this.gRadius = clamp(this.gRadius, this.minRadius, 4500);
      // 不让镜头钻到地面以下
      const maxPhi = Math.acos(clamp((3 - this.gTarget.y) / this.gRadius, -1, 1));
      this.gPhi = clamp(this.gPhi, 0.035, maxPhi);
      this.target.lerp(this.gTarget, 1 - Math.exp(-4 * dt));
      this.theta = damp(this.theta, this.gTheta, 7, dt);
      this.phi = damp(this.phi, this.gPhi, 7, dt);
      this.radius = damp(this.radius, this.gRadius, 4, dt);
      this.fov = damp(this.fov, 42, 5, dt);
      // Keep the orbit outside the facade when looking up or down at close range.
      const y = Math.max(3, this.target.y + this.radius * Math.cos(this.phi));
      const clearance = this.envelope
        ? this.envelope.radius *
          (1 - THREE.MathUtils.smoothstep(y, this.envelope.height + 3, this.envelope.height + 55))
        : 0;
      const horizontal = Math.max(clearance, this.radius * Math.sin(this.phi));
      cam.position.set(
        this.target.x + horizontal * Math.sin(this.theta),
        y,
        this.target.z + horizontal * Math.cos(this.theta),
      );
      cam.near = 1.5;
      cam.lookAt(this.target);
    } else {
      if (this.spin !== 0 && this.idle > 1.5 && !this.reducedMotion) this.gOrbit += this.spin * dt;
      this.orbit = damp(this.orbit, this.gOrbit, 6, dt);
      if (this.walker) this.gYawOff += this.walker.turn(dt);
      this.yawOff = damp(this.yawOff, this.gYawOff, 9, dt);
      this.pitch = damp(this.pitch, this.gPitch, 9, dt);
      this.fov = damp(this.fov, this.gFov, 6, dt);
      this.walker?.step(dt, this.yawOff);
      const yaw = this.walker
        ? this.walker.place(cam.position, this.pitch)
        : Math.atan2(Math.cos(this.orbit), -Math.sin(this.orbit)) + this.yawOff;
      const cp = Math.cos(this.pitch);
      if (!this.walker)
        cam.position.set(Math.cos(this.orbit) * this.eyeRadius, this.eyeY, Math.sin(this.orbit) * this.eyeRadius);
      tmp.set(
        cam.position.x + Math.sin(yaw) * cp * 40,
        cam.position.y + Math.sin(this.pitch) * 40,
        cam.position.z - Math.cos(yaw) * cp * 40,
      );
      cam.near = 0.12;
      cam.lookAt(tmp);
    }
    cam.fov = this.fov;
    cam.updateProjectionMatrix();
  }

  private pinchDistance(): number {
    const pts = [...this.pointers.values()];
    const p = pts[0];
    const q = pts[1];
    return p && q ? Math.hypot(p.x - q.x, p.y - q.y) : 0;
  }

  private readonly onDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.idle = 0;
    this.pinch = this.pointers.size === 2 ? this.pinchDistance() : 0;
    this.canvas.style.cursor = "grabbing";
  };

  private readonly onMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    this.idle = 0;
    if (this.fly) return;
    if (this.pointers.size >= 2) {
      const d = this.pinchDistance();
      if (this.pinch > 0 && d > 0) {
        if (this.mode === "exterior") this.gRadius *= this.pinch / d;
        else this.gFov = clamp(this.gFov * (this.pinch / d), 32, 82);
      }
      this.pinch = d;
      return;
    }
    if (this.mode === "exterior") {
      this.gTheta -= dx * 0.0052;
      this.gPhi = clamp(this.gPhi - dy * 0.0052, 0.035, Math.PI - 0.035);
    } else {
      const k = 0.0034 * (this.fov / 70);
      this.gYawOff -= dx * k;
      this.gPitch = clamp(this.gPitch + dy * k, -1.55, 1.55);
    }
  };

  private readonly onUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    this.pinch = 0;
    if (this.pointers.size === 0) this.canvas.style.cursor = "grab";
  };

  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.idle = 0;
    if (this.fly) return;
    const d = clamp(e.deltaY, -240, 240);
    if (this.mode === "exterior") this.gRadius *= Math.exp(d * 0.0012);
    else this.gFov = clamp(this.gFov + d * 0.02, 32, 82);
  };

  dispose(): void {
    this.abort.abort();
  }
}
