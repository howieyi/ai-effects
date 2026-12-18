import { useEffect, useRef, type RefObject, type PointerEvent } from "react";
import type { RoomSpec, Location } from "./three/walk";

// Rasterize the actual collision footprint once per visit, independent of the
// WebGL render loop. X is right and local -Z is up, matching the direction arrow.
export function FloorPlan({ room, location }: { room: RoomSpec; location: RefObject<Location | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    const size = 224;
    let extent = 1;
    for (let z = -45; z <= 45; z += 0.5)
      for (let x = -45; x <= 45; x += 0.5)
        if (room.canWalk(x, z)) extent = Math.max(extent, Math.abs(x), Math.abs(z));
    const scale = size / (2 * extent + 4);
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#daeaf488";
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        if (room.canWalk((x - size / 2) / scale, (y - size / 2) / scale)) ctx.fillRect(x, y, 1, 1);
      }
    let frame = 0;
    const update = () => {
      const pos = location.current;
      if (arrow.current && pos) {
        arrow.current.style.transform = `translate(${(pos.x * scale) / 2}px,${(pos.z * scale) / 2}px) rotate(${pos.yaw}rad)`;
      }
      frame = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [room, location]);
  return (
    <div className="plan" role="img" aria-label={room.name + "可行走区域与当前朝向"}>
      <canvas ref={canvas} width="224" height="224" />
      <span ref={arrow} />
    </div>
  );
}

export function Joystick({ steer }: { steer: (x: number, y: number) => void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const active = useRef<number | null>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (active.current !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - rect.left - rect.width / 2,
      dy = e.clientY - rect.top - rect.height / 2;
    const distance = Math.max(30, Math.hypot(dx, dy));
    knob.current!.style.transform = `translate(${(dx * 30) / distance}px,${(dy * 30) / distance}px)`;
    steer(dx / distance, -dy / distance);
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (active.current !== e.pointerId) return;
    active.current = null;
    steer(0, 0);
    knob.current!.style.transform = "";
  };
  return (
    <div
      className="joystick"
      aria-label="拖动摇杆行走"
      onPointerDown={(e) => {
        if (active.current !== null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        active.current = e.pointerId;
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <span ref={knob} />
    </div>
  );
}
