import * as THREE from "three";
import osmJson from "../data/osm.json";
import { TOUR_STOPS, type TourStop } from "../data/tour";
import type { FloorId } from "../data/floors";
import type { Destination, Shot } from "../data/towers";
import type { Landmarks } from "./landmarks";
import type { CameraRig } from "./rig";
import { ROOMS } from "./rooms";
import type { RoomSpec } from "./walk";

/**
 * 自动观光：沿 OpenStreetMap 步行路网上的路线俯视跟拍，到站后自动进入观景
 * （东方明珠的观景层、三座高楼的室内漫游、桥面与轮渡上的站姿），并按行程推进时刻。
 */

/** 桥面标高（米）：桥下净高不小于 5.7 m */
export const DECK = 6.6;
/** 沿路线跟拍的速度（米/秒，1 倍速） */
const PACE = 46;
/** 乘轮渡横渡江面所需秒数（1 倍速） */
const CROSSING = 30;

interface TourData {
  tour: { legs: Record<string, number[]> };
  ferry: number[];
}
const osm = osmJson as unknown as TourData;

interface Path {
  pts: THREE.Vector3[];
  /** 累计长度 */
  cum: number[];
  length: number;
}

export interface TourState {
  index: number;
  total: number;
  phase: "travel" | "visit" | "done";
  paused: boolean;
  speed: number;
  /** 当前阶段的进度 0–1 */
  progress: number;
  stop: TourStop;
}

/** 自动观光用到的舞台能力 */
export interface TourHost {
  readonly rig: CameraRig;
  readonly scene: THREE.Scene;
  readonly landmarks: Landmarks;
  setTime(t: number, snap?: boolean): void;
  visit(id: Destination, shot: Shot, room?: RoomSpec): void;
  pearlFloor(id: FloorId): void;
  /** 收起楼层与地标聚焦，镜头交给自动观光 */
  release(): void;
}

export interface Tour {
  readonly active: boolean;
  readonly rate: number;
  readonly shotId: number;
  start(index?: number, hold?: boolean): void;
  stop(): void;
  goTo(index: number): void;
  next(): void;
  prev(): void;
  setPaused(paused: boolean): void;
  setSpeed(speed: number): void;
  update(dt: number): void;
  dispose(): void;
}

/** 把折线的转角切掉一小段，镜头跟拍时不会在路口突然甩头 */
function roundCorners(pts: THREE.Vector3[], radius: number): THREE.Vector3[] {
  if (pts.length < 3) return pts.map((p) => p.clone());
  const out = [pts[0]!.clone()];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const c = pts[i + 1]!;
    const d1 = Math.min(radius, a.distanceTo(b) * 0.4);
    const d2 = Math.min(radius, b.distanceTo(c) * 0.4);
    out.push(b.clone().add(a.clone().sub(b).setLength(d1)), b.clone().add(c.clone().sub(b).setLength(d2)));
  }
  out.push(pts[pts.length - 1]!.clone());
  return out;
}

function measure(pts: THREE.Vector3[]): Path {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + pts[i - 1]!.distanceTo(pts[i]!));
  return { pts, cum, length: cum[cum.length - 1]! };
}

/** 路线上距起点 s 米处的点 */
function pointAt(path: Path, s: number, out: THREE.Vector3): THREE.Vector3 {
  const { pts, cum } = path;
  if (s <= 0) return out.copy(pts[0]!);
  if (s >= path.length) return out.copy(pts[pts.length - 1]!);
  let i = 1;
  while (i < cum.length - 1 && cum[i]! < s) i++;
  const span = cum[i]! - cum[i - 1]! || 1;
  return out.lerpVectors(pts[i - 1]!, pts[i]!, (s - cum[i - 1]!) / span);
}

/** s 米处落在第几段（从 0 数） */
function segmentAt(path: Path, s: number): number {
  let i = 0;
  while (i < path.cum.length - 2 && path.cum[i + 1]! < s) i++;
  return i;
}

/** 沿路线铺一条等宽带；每段 6 个顶点，方便按进度裁剪 */
function ribbon(path: Path, width: number, lift: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const half = width / 2;
  for (let i = 0; i + 1 < path.pts.length; i++) {
    const a = path.pts[i]!;
    const b = path.pts[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * half;
    const nz = (dx / len) * half;
    pos.push(
      a.x + nx, a.y + lift, a.z + nz,
      a.x - nx, a.y + lift, a.z - nz,
      b.x - nx, b.y + lift, b.z - nz,
      a.x + nx, a.y + lift, a.z + nz,
      b.x - nx, b.y + lift, b.z - nz,
      b.x + nx, b.y + lift, b.z + nz,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return geometry;
}

export function createTour(host: TourHost, emit: (state: TourState | null) => void): Tour {
  const group = new THREE.Group();
  group.visible = false;
  host.scene.add(group);

  // ---------- 路线 ----------
  const flatToPath = (flat: number[], elevated: boolean): Path => {
    const raw: THREE.Vector3[] = [];
    for (let i = 0; i < flat.length; i += elevated ? 3 : 2) {
      const p = elevated
        ? new THREE.Vector3(flat[i]!, flat[i + 2]! * DECK, flat[i + 1]!)
        : new THREE.Vector3(flat[i]!, 0, flat[i + 1]!);
      if (!raw.length || raw[raw.length - 1]!.distanceTo(p) > 0.3) raw.push(p);
    }
    return measure(roundCorners(raw, 7));
  };
  const basic = (hex: string, opacity: number) =>
    new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
  const activeMat = basic("#ff7ab5", 0.75);
  const trailMat = basic("#9cbed6", 0.68);
  interface Leg {
    offset: THREE.Vector3;
    path: Path;
    ferry: boolean;
    lastSegment: number;
    base: THREE.Mesh;
    trail: THREE.Mesh;
  }
  const legs: (Leg | null)[] = [];
  for (let i = 0; i + 1 < TOUR_STOPS.length; i++) {
    const a = TOUR_STOPS[i]!;
    const b = TOUR_STOPS[i + 1]!;
    let path: Path | null = null;
    let ferry = false;
    if (b.view.kind === "ferry") {
      path = flatToPath(osm.ferry, false);
      ferry = true;
    } else if (b.anchor) {
      // 从明珠各层下塔后，继续走广场到明珠环的步道。
      const origin = a.view.kind === "pearl" ? "pearl" : a.anchor;
      const key = `${origin}>${b.anchor}`;
      const flat = osm.tour.legs[key];
      if (flat) path = flatToPath(flat, true);
    }
    if (!path) {
      legs.push(null);
      continue;
    }
    // 每段固定拍摄方向，避免路口甩头。陆家嘴核心区从塔顶上方俯瞰，
    // 外滩从江面侧看，过江时跟随船体而非路线折线。
    const downtown = ["jinmao", "swfc", "shanghai", "ferryE"].includes(b.anchor ?? "");
    const offset = ferry ? new THREE.Vector3(58, 25, 34)
      : downtown ? new THREE.Vector3(50, 700, 70)
      : b.anchor === "ifc" ? new THREE.Vector3(10, 320, 65)
      : a.anchor === "ferryW" || b.anchor === "monument" || b.anchor === "bridge"
        ? new THREE.Vector3(105, 125, 45)
        : new THREE.Vector3(-38, 155, 55);
    const width = downtown ? 7 : 3;
    const base = new THREE.Mesh(ribbon(path, width, 0.45), activeMat);
    const trail = new THREE.Mesh(ribbon(path, width, 0.6), trailMat);
    base.renderOrder = 6;
    trail.renderOrder = 7;
    group.add(base, trail);
    legs.push({ offset, path, ferry, base, trail, lastSegment: -1 });
  }

  // ---------- 状态 ----------
  let shotId = 0;
  let active = false;
  let paused = false;
  let hold = false;
  let speed = 1;
  let index = 0;
  let phase: TourState["phase"] = "visit";
  let leg: Leg | null = null;
  let s = 0;
  let timer = 0;
  let yaw = 0;
  let emitted = 0;
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const baseLook = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const behind = new THREE.Vector3();

  const state = (): TourState => {
    const stop = TOUR_STOPS[index]!;
    let progress = 1;
    if (phase === "travel" && leg) progress = s / leg.path.length;
    else if (phase === "visit") progress = Math.min(1, timer / Math.max(1, stop.dwell));
    return { index, total: TOUR_STOPS.length, phase, paused, speed, progress, stop };
  };

  const sync = () => {
    group.visible = active && phase === "travel" && !leg?.ferry;
    for (const l of legs) {
      if (l) l.base.visible = l.trail.visible = l === leg;
    }
    emit(active ? state() : null);
  };

  const aimOnPath = (l: Leg, at: number, reset: boolean) => {
    const path = l.path;
    if (l.ferry) {
      host.landmarks.setFerry(at / path.length, look);
      eye.copy(look).add(l.offset);
      look.y += 9;
    } else {
      // 对称采样平滑小弯，保持视线长度，到站也不会垂直扎向脚下。
      pointAt(path, at, look);
      pointAt(path, at - 26, behind);
      pointAt(path, at + 26, ahead);
      look.multiplyScalar(2).add(behind).add(ahead).multiplyScalar(0.25);
      eye.copy(look).add(l.offset);
    }
    host.rig.aim(eye, look, l.ferry ? 52 : 48, reset);
    if (reset) host.rig.snap();
  };

  const depart = (i: number, l: Leg) => {
    index = i;
    shotId++;
    phase = "travel";
    leg = l;
    s = 0;
    l.trail.geometry.setDrawRange(0, 0);
    host.release();
    host.setTime(TOUR_STOPS[index]!.time);
    aimOnPath(l, 0, true);
    sync();
  };

  /** 到站：按站点的观景方式进入 */
  const enter = (i: number) => {
    index = Math.max(0, Math.min(TOUR_STOPS.length - 1, i));
    phase = "visit";
    timer = 0;
    yaw = 0;
    leg = null;
    const stop = TOUR_STOPS[index]!;
    const v = stop.view;
    host.setTime(stop.time);
    if (v.kind === "ferry") {
      depart(index, legs[index - 1]!);
      return;
    }
    shotId++;
    host.landmarks.setFerry(stop.id === "ferry-east" ? 0 : stop.id === "ferry-west" ? 1 : null);
    if (v.kind === "orbit") {
      host.release();
      host.rig.focusExterior(
        {
          target: new THREE.Vector3(v.at[0], v.y, v.at[1]),
          radius: v.radius,
          phi: v.phi,
          minRadius: 40,
          theta: v.theta,
        },
        true,
      );
      host.rig.drift = v.spin ?? 0.05;
      host.rig.exit(0);
    } else if (v.kind === "stand") {
      host.release();
      eye.set(v.at[0], v.y + v.eye, v.at[1]);
      baseLook.set(v.look[0], v.look[1], v.look[2]);
      host.rig.aim(eye, baseLook, v.fov ?? 70);
      host.rig.snap();
    } else if (v.kind === "pearl") {
      host.pearlFloor(v.floor);
    } else {
      const room = ROOMS[v.tower].find((r) => r.floor === v.floor);
      if (!room) throw new Error(`${v.tower} 没有 ${v.floor} 层`);
      host.visit(v.tower, "inside", room);
    }
    sync();
  };

  /** 有步行路线就沿路线跟拍，否则直接进入下一站。 */
  const advance = () => {
    if (index >= TOUR_STOPS.length - 1) {
      phase = "done";
      sync();
      return;
    }
    const next = index + 1;
    const l = legs[index] ?? null;
    if (!l) {
      enter(next);
      return;
    }
    depart(next, l);
  };

  const travel = (dt: number) => {
    const l = leg;
    if (!l) return;
    if (l.ferry && hold && s >= l.path.length * 0.5) {
      hold = false;
      paused = true;
      sync();
      return;
    }
    const pace = l.ferry ? l.path.length / CROSSING : PACE;
    // 起步和到站前减速
    const edge = Math.min(s, l.path.length - s);
    s = Math.min(l.path.length, s + pace * THREE.MathUtils.clamp(0.3 + edge / 50, 0.3, 1) * dt);
    aimOnPath(l, s, false);
    if (!l.ferry) {
      // 只展开已经走过的部分，避免长直路在进入时整段突然变色。
      const i = segmentAt(l.path, s);
      const start = l.path.cum[i]!;
      const fraction = (s - start) / (l.path.cum[i + 1]! - start || 1);
      const pos = l.trail.geometry.getAttribute("position");
      const original = l.base.geometry.getAttribute("position");
      if (l.lastSegment >= 0 && l.lastSegment !== i) {
        for (const j of [2, 4, 5]) {
          const k = l.lastSegment * 6 + j;
          pos.setXYZ(k, original.getX(k), original.getY(k) + 0.15, original.getZ(k));
        }
      }
      l.lastSegment = i;
      for (const j of [2, 4, 5]) {
        const end = i * 6 + j;
        const from = i * 6 + (j === 5 ? 0 : 1);
        behind.fromBufferAttribute(original, from);
        ahead.fromBufferAttribute(original, end);
        behind.lerp(ahead, fraction);
        pos.setXYZ(end, behind.x, behind.y + 0.15, behind.z);
      }
      pos.needsUpdate = true;
      l.trail.geometry.setDrawRange(0, 6 * (i + 1));
    }
    if (s >= l.path.length) enter(l.ferry ? index + 1 : index);
  };

  const visit = (dt: number) => {
    const stop = TOUR_STOPS[index]!;
    const v = stop.view;
    timer += dt;
    if (v.kind === "pearl" || v.kind === "room") {
      if (v.pan) host.rig.pan(v.pan, dt);
    } else if (v.kind === "stand" && v.pan) {
      yaw += v.pan * dt;
      const dx = baseLook.x - eye.x;
      const dz = baseLook.z - eye.z;
      look.set(eye.x + dx * Math.cos(yaw) + dz * Math.sin(yaw), baseLook.y, eye.z - dx * Math.sin(yaw) + dz * Math.cos(yaw));
      host.rig.aim(eye, look, v.fov ?? 70, false);
    }
    if (hold && timer >= 1.5) {
      hold = false;
      paused = true;
      sync();
      return;
    }
    if (timer >= stop.dwell) advance();
  };

  const tour: Tour = {
    get active() {
      return active;
    },
    get shotId() {
      return shotId;
    },
    get rate() {
      return !active ? 1 : paused || phase === "done" ? 0 : speed;
    },
    start(from = 0, freeze = false) {
      active = true;
      paused = false;
      hold = freeze;
      enter(from);
      host.setTime(TOUR_STOPS[index]!.time, true);
    },
    stop() {
      if (!active) return;
      active = false;
      paused = false;
      host.landmarks.setFerry(null);
      host.visit("skyline", "overview");
      sync();
    },
    goTo(i: number) {
      if (!active) return;
      hold = false;
      enter(i);
      host.setTime(TOUR_STOPS[index]!.time, true);
    },
    next() {
      if (!active) return;
      if (phase === "done") tour.start(0);
      else tour.goTo(phase === "travel" && !leg?.ferry ? index : index + 1);
    },
    prev() {
      if (active) tour.goTo(index - 1);
    },
    setPaused(value: boolean) {
      if (!active || phase === "done" || paused === value) return;
      paused = value;
      sync();
    },
    setSpeed(value: number) {
      speed = value;
      if (active) sync();
    },
    update(dt: number) {
      if (!active || paused || phase === "done") return;
      if (phase === "travel") travel(dt * speed);
      else if (phase === "visit") visit(dt * speed);
      emitted += dt;
      if (emitted > 0.25) {
        emitted = 0;
        emit(state());
      }
    },
    dispose() {
      host.scene.remove(group);
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      activeMat.dispose();
      trailMat.dispose();
    },
  };
  return tour;
}
