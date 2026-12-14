import React, { useEffect, useRef } from "react";
import {
  computeWipeGeometry,
  DEFAULT_SWAYLINE_CONFIG,
  PendulumPhysics,
  type ApexSide,
  type BobPresetId,
  type SwaylineConfig,
} from "@swayline/core";
import { BOB_CORD_STYLES, PendulumBob } from "./PendulumBob.js";

export interface SwaylineStageProps {
  /** Content revealed on the left side of the pendulum line */
  leftLayer: React.ReactNode;
  /** Content revealed on the right side of the pendulum line */
  rightLayer: React.ReactNode;
  /** Optional unified background underneath both clipped layers */
  baseBackground?: string;
  /** Preset bob illustration */
  preset: BobPresetId;
  /** Optional custom bob renderer */
  renderBob?: (preset: BobPresetId) => React.ReactNode;
  /** Physics & geometry configuration */
  config?: Partial<SwaylineConfig>;
  /** Show drop shadow on cord and bob */
  showShadow?: boolean;
  /** Show the pendulum cord & bob */
  showPendulum?: boolean;
  /** Allow dragging the bob with pointer */
  interactive?: boolean;
  /** Called whenever the pendulum reaches left or right apex */
  onApexReached?: (side: ApexSide) => void;
  /** Optional className for outer stage */
  className?: string;
}

export const SwaylineStage: React.FC<SwaylineStageProps> = ({
  leftLayer,
  rightLayer,
  baseBackground,
  preset,
  renderBob,
  config,
  showShadow = true,
  showPendulum = true,
  interactive = true,
  onApexReached,
  className = "",
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<SVGLineElement>(null);
  const shadowLineRef = useRef<SVGLineElement>(null);
  const bobRef = useRef<HTMLDivElement>(null);

  const mergedConfig: SwaylineConfig = {
    ...DEFAULT_SWAYLINE_CONFIG,
    ...config,
  };

  const configRef = useRef<SwaylineConfig>(mergedConfig);
  configRef.current = mergedConfig;

  const onApexRef = useRef(onApexReached);
  onApexRef.current = onApexReached;

  const physicsRef = useRef<PendulumPhysics | null>(null);
  if (!physicsRef.current) {
    physicsRef.current = new PendulumPhysics(mergedConfig);
  }

  useEffect(() => {
    physicsRef.current?.updateConfig(mergedConfig);
  }, [
    mergedConfig.maxAngleDeg,
    mergedConfig.angularFrequency,
    mergedConfig.pivotXRatio,
    mergedConfig.pivotYOffsetRatio,
    mergedConfig.cableLengthRatio,
    mergedConfig.damping,
    mergedConfig.paused,
  ]);

  useEffect(() => {
    const physics = physicsRef.current;
    const stage = stageRef.current;
    if (!physics || !stage) return;

    let rafId = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const step = physics.step(dt);
      if (step.reachedApex) {
        onApexRef.current?.(step.reachedApex);
      }

      const rect = stage.getBoundingClientRect();
      const geom = computeWipeGeometry(
        step.angleRad,
        { width: rect.width, height: rect.height },
        configRef.current
      );

      if (leftRef.current) {
        leftRef.current.style.clipPath = geom.leftClipPath;
      }
      if (rightRef.current) {
        rightRef.current.style.clipPath = geom.rightClipPath;
      }

      if (lineRef.current) {
        lineRef.current.setAttribute("x1", geom.pivot.x.toFixed(2));
        lineRef.current.setAttribute("y1", geom.pivot.y.toFixed(2));
        lineRef.current.setAttribute("x2", geom.bob.x.toFixed(2));
        lineRef.current.setAttribute("y2", geom.bob.y.toFixed(2));
      }

      if (shadowLineRef.current) {
        shadowLineRef.current.setAttribute("x1", (geom.pivot.x + 10).toFixed(2));
        shadowLineRef.current.setAttribute("y1", (geom.pivot.y + 8).toFixed(2));
        shadowLineRef.current.setAttribute("x2", (geom.bob.x + 12).toFixed(2));
        shadowLineRef.current.setAttribute("y2", (geom.bob.y + 12).toFixed(2));
      }

      if (bobRef.current) {
        bobRef.current.style.transform = `translate3d(${geom.bob.x.toFixed(2)}px, ${geom.bob.y.toFixed(2)}px, 0) translate(-50%, -6px) rotate(${(-geom.angleDeg * 0.92).toFixed(2)}deg)`;
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !physicsRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    physicsRef.current.grab();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !physicsRef.current || !stageRef.current) return;
    if (!physicsRef.current.getState().isDragging) return;
    const rect = stageRef.current.getBoundingClientRect();
    physicsRef.current.dragToPoint(
      { x: e.clientX - rect.left, y: e.clientY - rect.top },
      { width: rect.width, height: rect.height }
    );
  };

  const handlePointerUp = () => {
    if (!interactive || !physicsRef.current) return;
    physicsRef.current.release();
  };

  const cord = BOB_CORD_STYLES[preset];

  return (
    <div
      ref={stageRef}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: baseBackground ?? "transparent",
        userSelect: "none",
      }}
    >
      {/* Left Wipe Layer */}
      <div
        ref={leftRef}
        style={{
          position: "absolute",
          inset: 0,
          willChange: "clip-path",
          pointerEvents: "none",
        }}
      >
        {leftLayer}
      </div>

      {/* Right Wipe Layer */}
      <div
        ref={rightRef}
        style={{
          position: "absolute",
          inset: 0,
          willChange: "clip-path",
          pointerEvents: "none",
        }}
      >
        {rightLayer}
      </div>

      {/* Pendulum String + Interactive Bob */}
      {showPendulum && (
        <>
          <svg
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none",
              zIndex: 20,
              overflow: "visible",
            }}
            aria-hidden="true"
          >
            {showShadow && (
              <line
                ref={shadowLineRef}
                stroke="rgba(0, 0, 0, 0.18)"
                strokeWidth={cord.width + 1.2}
                strokeDasharray={cord.dashed ? "4 3" : undefined}
                style={{ filter: "blur(3px)" }}
              />
            )}
            <line
              ref={lineRef}
              stroke={cord.color}
              strokeWidth={cord.width}
              strokeDasharray={cord.dashed ? "4 3" : undefined}
              strokeLinecap="round"
            />
          </svg>

          <div
            ref={bobRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            title={interactive ? "Drag to swing" : undefined}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              zIndex: 25,
              transformOrigin: "50% 6px",
              willChange: "transform",
              cursor: interactive ? "grab" : "default",
              touchAction: "none",
            }}
          >
            {renderBob ? renderBob(preset) : <PendulumBob preset={preset} showShadow={showShadow} />}
          </div>
        </>
      )}
    </div>
  );
};
