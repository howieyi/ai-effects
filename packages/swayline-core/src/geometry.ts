import type { Point2D, SwaylineConfig, ViewportSize, WipeGeometry } from "./types.js";

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function degToRad(deg: number): number {
  return deg * DEG_TO_RAD;
}

export function radToDeg(rad: number): number {
  return rad * RAD_TO_DEG;
}

/**
 * Computes the pivot, bob position, and left/right CSS clip-path polygons
 * for a given pendulum angle and viewport size.
 */
export function computeWipeGeometry(
  angleRad: number,
  viewport: ViewportSize,
  config: Pick<
    SwaylineConfig,
    "pivotXRatio" | "pivotYOffsetRatio" | "cableLengthRatio" | "maxAngleDeg"
  >
): WipeGeometry {
  const { width, height } = viewport;
  const safeW = Math.max(width, 1);
  const safeH = Math.max(height, 1);

  const pivot: Point2D = {
    x: safeW * config.pivotXRatio,
    y: -safeH * config.pivotYOffsetRatio,
  };

  const cableLength = safeH * config.cableLengthRatio;
  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);

  const bob: Point2D = {
    x: pivot.x + cableLength * sinA,
    y: pivot.y + cableLength * cosA,
  };

  // Line equation: x(y) = pivot.x + (y - pivot.y) * tan(angleRad)
  const tanA = Math.tan(angleRad);
  const xTop = pivot.x + (0 - pivot.y) * tanA;
  const xBottom = pivot.x + (safeH - pivot.y) * tanA;

  // Clamp polygon vertices cleanly outside or at viewport bounds
  const leftClipPath = `polygon(0px 0px, ${xTop.toFixed(2)}px 0px, ${xBottom.toFixed(2)}px ${safeH.toFixed(2)}px, 0px ${safeH.toFixed(2)}px)`;
  const rightClipPath = `polygon(${xTop.toFixed(2)}px 0px, ${safeW.toFixed(2)}px 0px, ${safeW.toFixed(2)}px ${safeH.toFixed(2)}px, ${xBottom.toFixed(2)}px ${safeH.toFixed(2)}px)`;

  const maxRad = Math.max(degToRad(config.maxAngleDeg), 0.001);
  const normalizedSwing = Math.max(-1, Math.min(1, angleRad / maxRad));

  return {
    angleRad,
    angleDeg: radToDeg(angleRad),
    pivot,
    bob,
    xTop,
    xBottom,
    leftClipPath,
    rightClipPath,
    normalizedSwing,
  };
}
