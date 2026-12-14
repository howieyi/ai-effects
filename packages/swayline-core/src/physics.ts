import { degToRad } from "./geometry.js";
import type { Point2D, SwaylineConfig, SwaylinePhysicsState, ViewportSize } from "./types.js";

export const DEFAULT_SWAYLINE_CONFIG: SwaylineConfig = {
  maxAngleDeg: 36,
  angularFrequency: 1.55,
  pivotXRatio: 0.5,
  pivotYOffsetRatio: 0.62,
  cableLengthRatio: 1.24,
  damping: 0.992,
  paused: false,
};

export type ApexSide = "left" | "right";

export interface StepResult {
  angleRad: number;
  reachedApex: ApexSide | null;
}

/**
 * Driven harmonic + interactive drag-and-release pendulum physics engine.
 */
export class PendulumPhysics {
  private config: SwaylineConfig;
  private state: SwaylinePhysicsState;
  private prevDirection: 1 | -1 = 1;

  constructor(config: Partial<SwaylineConfig> = {}) {
    this.config = { ...DEFAULT_SWAYLINE_CONFIG, ...config };
    this.state = {
      phase: 0,
      angleRad: 0,
      angularVelocity: 0,
      isDragging: false,
      direction: 1,
    };
  }

  public updateConfig(partial: Partial<SwaylineConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  public getConfig(): SwaylineConfig {
    return { ...this.config };
  }

  public getState(): SwaylinePhysicsState {
    return { ...this.state };
  }

  public reset(phase = 0): void {
    const maxRad = degToRad(this.config.maxAngleDeg);
    this.state.phase = phase;
    this.state.angleRad = maxRad * Math.sin(phase);
    this.state.angularVelocity = maxRad * this.config.angularFrequency * Math.cos(phase);
    this.state.isDragging = false;
    this.state.direction = this.state.angularVelocity >= 0 ? 1 : -1;
    this.prevDirection = this.state.direction;
  }

  public grab(): void {
    this.state.isDragging = true;
    this.state.angularVelocity = 0;
  }

  public dragToPoint(point: Point2D, viewport: ViewportSize): void {
    if (!this.state.isDragging) return;
    const pivotX = viewport.width * this.config.pivotXRatio;
    const pivotY = -viewport.height * this.config.pivotYOffsetRatio;
    const dx = point.x - pivotX;
    const dy = Math.max(point.y - pivotY, 20);
    const rawAngle = Math.atan2(dx, dy);
    const maxAllowed = degToRad(Math.min(this.config.maxAngleDeg * 1.35, 65));
    const clamped = Math.max(-maxAllowed, Math.min(maxAllowed, rawAngle));

    const prev = this.state.angleRad;
    this.state.angleRad = clamped;
    this.state.angularVelocity = (clamped - prev) * 60;
    this.state.direction = clamped >= prev ? 1 : -1;
  }

  public release(): void {
    if (!this.state.isDragging) return;
    this.state.isDragging = false;
    const maxRad = Math.max(degToRad(this.config.maxAngleDeg), 0.001);
    const ratio = Math.max(-1, Math.min(1, this.state.angleRad / maxRad));
    // Re-synchronize harmonic phase to the released angle & direction
    const basePhase = Math.asin(ratio);
    this.state.phase =
      this.state.angularVelocity >= 0 ? basePhase : Math.PI - basePhase;
  }

  public step(dtSeconds: number): StepResult {
    const clampedDt = Math.min(Math.max(dtSeconds, 0), 0.05);
    if (this.config.paused || this.state.isDragging) {
      return { angleRad: this.state.angleRad, reachedApex: null };
    }

    const maxRad = degToRad(this.config.maxAngleDeg);
    this.state.phase += this.config.angularFrequency * clampedDt;

    const nextAngle = maxRad * Math.sin(this.state.phase);
    const velocity = maxRad * this.config.angularFrequency * Math.cos(this.state.phase);
    const nextDir: 1 | -1 = velocity >= 0 ? 1 : -1;

    let reachedApex: ApexSide | null = null;
    if (this.prevDirection === 1 && nextDir === -1) {
      reachedApex = "right";
    } else if (this.prevDirection === -1 && nextDir === 1) {
      reachedApex = "left";
    }

    this.prevDirection = nextDir;
    this.state.direction = nextDir;
    this.state.angleRad = nextAngle;
    this.state.angularVelocity = velocity;

    return {
      angleRad: nextAngle,
      reachedApex,
    };
  }
}
