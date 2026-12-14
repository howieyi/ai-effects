export type BobPresetId =
  | "architects"
  | "tea-house"
  | "lighting"
  | "boxing-club"
  | "sleep-app"
  | "fashion"
  | "podcast-studio"
  | "hotel";

export interface ViewportSize {
  width: number;
  height: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface SwaylineConfig {
  /** Maximum swing angle in degrees (e.g. 36) */
  maxAngleDeg: number;
  /** Oscillation frequency in radians/sec (e.g. 1.65) */
  angularFrequency: number;
  /** Horizontal pivot position as a ratio of viewport width (0..1) */
  pivotXRatio: number;
  /** Vertical pivot offset above top edge as a ratio of viewport height */
  pivotYOffsetRatio: number;
  /** Cable length as a ratio of viewport height */
  cableLengthRatio: number;
  /** Damping factor when released from manual drag */
  damping: number;
  /** Whether the pendulum is currently playing */
  paused: boolean;
}

export interface WipeGeometry {
  /** Current pendulum angle in radians (positive = swung right) */
  angleRad: number;
  /** Current pendulum angle in degrees */
  angleDeg: number;
  /** Pivot coordinates in viewport px */
  pivot: Point2D;
  /** Bob center coordinates in viewport px */
  bob: Point2D;
  /** X coordinate where the pendulum line crosses y = 0 */
  xTop: number;
  /** X coordinate where the pendulum line crosses y = height */
  xBottom: number;
  /** CSS clip-path polygon string for the left side */
  leftClipPath: string;
  /** CSS clip-path polygon string for the right side */
  rightClipPath: string;
  /** Normalized horizontal progress (-1 = far left, 0 = center, 1 = far right) */
  normalizedSwing: number;
}

export interface SwaylinePhysicsState {
  /** Continuous harmonic phase in radians */
  phase: number;
  /** Current angle in radians */
  angleRad: number;
  /** Angular velocity in rad/s (used during interactive drag/release) */
  angularVelocity: number;
  /** Whether the user is currently dragging the bob */
  isDragging: boolean;
  /** Current swing direction: 1 moving right, -1 moving left */
  direction: 1 | -1;
}
