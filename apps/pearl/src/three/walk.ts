import type { Group, Vector3 } from "three";
import { TOWERS, type TowerId } from "../data/towers";

export type Start = [x: number, z: number, yaw: number, pitch: number];
export interface WalkFloor {
  floor: number;
  height: number;
  name: string;
  description: string;
  spawn: Start;
  canWalk: (x: number, z: number) => boolean;
  build: () => Group;
  sources: string[];
}

export type RoomSpec = Omit<WalkFloor, "build"> & { build?: WalkFloor["build"]; special?: Start };
export interface Location {
  x: number;
  z: number;
  yaw: number;
}

const commands = new Set([
  "KeyW",
  "KeyS",
  "KeyA",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
  "KeyQ",
  "KeyE",
]);

// Positions and obstacle tests stay in the local floor plan. Only the final
// camera pose is transformed, so changing a tower's bearing preserves controls.
export class Walker {
  x: number;
  z: number;
  yaw: number;
  /** 自动观光：非 null 时按这个角速度（弧度/秒）原地转向，代替 Q / E */
  turnRate: number | null = null;
  private keys = new Set<string>();
  private side = 0;
  private forward = 0;
  constructor(
    readonly id: TowerId,
    readonly room: RoomSpec,
    start: Start,
  ) {
    [this.x, this.z, this.yaw] = start;
  }
  key(code: string, down: boolean) {
    if (!commands.has(code)) return false;
    if (down) this.keys.add(code);
    else this.keys.delete(code);
    return !code.startsWith("Shift");
  }
  steer(side: number, forward: number) {
    this.side = side;
    this.forward = forward;
  }
  stop() {
    this.keys.clear();
    this.steer(0, 0);
  }
  turn(dt: number) {
    if (this.turnRate !== null) return dt * this.turnRate;
    return dt * 1.95 * (Number(this.keys.has("KeyE")) - Number(this.keys.has("KeyQ")));
  }
  step(dt: number, yaw: number) {
    this.yaw = yaw;
    const held = (key: string, arrow: string) => Number(this.keys.has(key) || this.keys.has(arrow));
    const side = this.side + held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
    const forward = this.forward + held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
    if (!side && !forward) return;
    const speed = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") ? 4.6 : 2.35;
    const length = (dt * speed) / Math.max(1, Math.hypot(side, forward));
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    // Small steps stop fast movement tunnelling through thin fixtures.
    const count = Math.max(1, Math.ceil(length / 0.065));
    const dx = ((c * side + s * forward) * length) / count;
    const dz = ((s * side - c * forward) * length) / count;
    const { canWalk } = this.room;
    for (let i = 0; i < count; i++) {
      if (canWalk(this.x + dx, this.z + dz)) {
        this.x += dx;
        this.z += dz;
      } else if (canWalk(this.x + dx, this.z)) this.x += dx;
      else if (canWalk(this.x, this.z + dz)) this.z += dz;
    }
  }
  place(out: Vector3, pitch = 0) {
    const t = TOWERS[this.id],
      c = Math.cos(t.rotation),
      s = Math.sin(t.rotation);
    out.set(t.x + c * this.x + s * this.z, this.room.height + 1.6, t.z - s * this.x + c * this.z);
    const heading = this.yaw - t.rotation;
    // Lean over the inner handrail while looking down. Feet stay on the gallery.
    if (this.id === "jinmao" && this.room.floor === 88) {
      const r = Math.hypot(this.x, this.z);
      const inward = (this.z * Math.cos(this.yaw) - this.x * Math.sin(this.yaw)) / r;
      const lean = Math.max(0, Math.min(1, (8.1 - r) * 2, (-pitch - 0.55) * 1.5, inward * 1.5));
      out.x += Math.sin(heading) * lean * 0.51;
      out.z -= Math.cos(heading) * lean * 0.51;
    }
    return heading;
  }
}
