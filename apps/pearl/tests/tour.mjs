import assert from "node:assert/strict";
import { Scene, Vector3 } from "three";
import { createServer } from "vite";

const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  configFile: false,
});
try {
  const { createTour } = await vite.ssrLoadModule("/src/three/tour.ts");
  const { TOUR_STOPS } = await vite.ssrLoadModule("/src/data/tour.ts");
  const { CameraRig } = await vite.ssrLoadModule("/src/three/rig.ts");
  const { PearlStage } = await vite.ssrLoadModule("/src/three/PearlStage.ts");
  // Keep the real camera, floor selection and walker. No GPU or DOM is needed.
  globalThis.window = { addEventListener() {}, clearTimeout };
  globalThis.document = { addEventListener() {} };
  const rig = new CameraRig({ style: {}, addEventListener() {} });
  const scene = new Scene();
  let ferry = null;
  const stage = Object.assign(Object.create(PearlStage.prototype), {
    rig, scene, callbacks: {}, fadeEl: { style: {} },
    district: { select() {} },
    setIsolated() {},
    setTime(t) { this.time = t; },
    landmarks: {
      setFerry(t, position) {
        ferry = t;
        position?.set(318 - t * 900, 0, 1107 - t * 305);
      },
    },
  });
  let state;
  const tour = createTour(stage, value => { state = value; });
  const step = () => {
    tour.update(0.05);
    rig.update(0.05 * tour.rate);
  };
  const pose = () => [...rig.camera.position, ...rig.camera.quaternion, rig.camera.fov];
  for (const speed of [1, 4]) {
    const visited = new Set();
    tour.start();
    tour.setSpeed(speed);
    let lastShot = -1;
    const direction = new Vector3();
    for (let frame = 0; frame < 12000 && state.phase !== "done"; frame++) {
      step();
      const { stop, phase } = state;
      const view = stop.view;
      assert.ok(pose().every(Number.isFinite), stop.id);
      assert.equal(rig.flying, false, stop.id);
      assert.equal(scene.children[0].visible, phase === "travel" && view.kind !== "ferry");
      const next = rig.camera.getWorldDirection(new Vector3());
      if (lastShot === tour.shotId) assert.ok(direction.angleTo(next) < 0.08, stop.id);
      direction.copy(next);
      lastShot = tour.shotId;
      if (phase === "travel" && view.kind !== "ferry") continue;
      visited.add(stop.id);
      if (view.kind === "pearl") {
        assert.equal(stage.floor, view.floor);
        assert.equal(rig.mode, "interior");
      }
      if (view.kind === "room") assert.equal(rig.walker.room.floor, view.floor);
      if (view.kind === "orbit") assert.equal(rig.camera.fov, 42);
      if (view.kind === "ferry") assert.ok(ferry >= 0 && ferry <= 1);
    }
    assert.equal(state.phase, "done");
    assert.deepEqual([...visited], TOUR_STOPS.map(s => s.id));
    tour.next();
    assert.equal(state.index, 0);
  }
  for (const [i, stop] of TOUR_STOPS.entries()) {
    tour.goTo(i);
    step();
    tour.setPaused(true);
    const before = pose();
    for (let n = 0; n < 10; n++) step();
    assert.deepEqual(pose(), before, stop.id);
    tour.prev();
    assert.equal(state.index, Math.max(0, i - 1));
    if (i) tour.next();
    assert.equal(state.index, i);
    assert.equal(state.paused, true);
    assert.equal(stage.time, stop.time);
    tour.setPaused(false);
  }
  tour.stop();
  assert.equal(state, null);
  assert.equal(rig.mode, "exterior");
  assert.equal(rig.walker, null);
  tour.dispose();
  rig.dispose();
  assert.equal(scene.children.length, 0);
  console.log("PASS tour playback, camera continuity, pause, navigation and teardown");
} finally {
  await vite.close();
}
