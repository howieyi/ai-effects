import assert from "node:assert/strict";
import { createServer } from "vite";
import { Vector3 } from "three";

// Use Vite's TS loader without a DOM, WebGL context, or additional test dependencies.
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  configFile: false,
});
try {
  const { ROOMS } = await vite.ssrLoadModule("/src/three/rooms.ts");
  const { Walker } = await vite.ssrLoadModule("/src/three/walk.ts");
  const { TOWERS } = await vite.ssrLoadModule("/src/data/towers.ts");
  for (const [id, t] of Object.entries(TOWERS)) {
    const rooms = ROOMS[id];
    assert.equal(new Set(rooms.map((r) => r.floor)).size, 3);
    for (const room of rooms) {
      const label = id + " " + room.floor;
      for (const pose of [room.spawn, room.special].filter(Boolean)) {
        const walker = new Walker(id, room, pose);
        assert.ok(room.canWalk(walker.x, walker.z), label + " spawn");
        const pos = new Vector3();
        assert.equal(walker.place(pos), pose[2] - t.rotation);
        assert.equal(pos.y, room.height + 1.6);
        const reachable = [];
        for (let i = 0; i < 16; i++) {
          const w = new Walker(id, room, pose);
          w.key("KeyW", true);
          w.key("ShiftLeft", true);
          for (let j = 0; j < 300; j++) {
            w.step(0.05, (i * Math.PI) / 8);
            assert.ok(room.canWalk(w.x, w.z), label + " boundary");
          }
          reachable.push([w.x, w.z]);
        }
        for (const axis of [0, 1]) {
          const points = reachable.map((point) => point[axis]);
          assert.ok(Math.max(...points) - Math.min(...points) > 1, label + " free movement");
        }
      }
      console.log("PASS", label);
    }
  }
  const fixture = { ...ROOMS.swfc[0], canWalk: (x, z) => Math.abs(z + 1) > 0.15 };
  const w = new Walker("swfc", fixture, [0, 0, 0, 0]);
  w.key("KeyW", true);
  w.key("KeyD", true);
  w.step(0.25, 0);
  assert.ok(Math.abs(Math.hypot(w.x, w.z) - 2.35 * 0.25) < 1e-6);
  w.key("ShiftLeft", true);
  w.step(1, 0);
  assert.ok(w.z > -1 && w.x > 3, "slide along thin barrier");
  const end = w.x;
  w.stop();
  w.step(1, 0);
  assert.equal(w.x, end);
  w.steer(0, 1);
  w.step(1, Math.PI / 2);
  assert.ok(Math.abs(w.x - end - 2.35) < 1e-6, "joystick follows heading");
} finally {
  await vite.close();
}
