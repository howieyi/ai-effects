import { createPlazas } from "./plazas";
import * as THREE from "three";
import { TOWERS, TOWER_IDS, type TowerId, type Shot } from "../data/towers";
import { createJinmao } from "./jinmao";
import { createShanghai } from "./shanghai";
import { createSwfc } from "./swfc";
import type { CameraRig } from "./rig";

export function createDistrict(scene: THREE.Scene) {
  const sites = createPlazas();
  scene.add(sites.group);
  const models = { jinmao: createJinmao(), swfc: createSwfc(), shanghai: createShanghai() };
  for (const id of TOWER_IDS) {
    const { group, room } = models[id];
    const { x, z, rotation, deck } = TOWERS[id];
    group.position.set(x, 0, z);
    room.position.set(x, deck, z);
    group.rotation.y = room.rotation.y = rotation;
    room.visible = false;
    scene.add(group, room);
  }
  return {
    setNight(n: number) {
      sites.setNight(n);
      for (const id of TOWER_IDS) models[id].setNight(n);
    },
    show(selected: TowerId | null, inside: boolean, camera: THREE.Camera, isolated: boolean) {
      for (const id of TOWER_IDS) {
        const { group, room } = models[id];
        room.visible = inside && selected === id;
        group.visible = !room.visible && (!isolated || selected === id);
        if (!selected || inside || selected === id) continue;
        // Hide a neighbouring tower only when it blocks the subject during an orbit.
        const target = TOWERS[selected];
        const dx = camera.position.x - target.x,
          dz = camera.position.z - target.z;
        const x = group.position.x - target.x,
          z = group.position.z - target.z;
        const distance = Math.hypot(dx, dz);
        const along = (x * dx + z * dz) / distance;
        if (along > 0 && along < distance + 45 && Math.abs(x * dz - z * dx) < 66 * distance) group.visible = false;
      }
    },
  };
}

// A straight track through the sky bridge, circular tracks around the two atria.
export function track(id: TowerId, position: number) {
  const { x, z, rotation } = TOWERS[id];
  if (id === "swfc") {
    const offset = 25 * position;
    return { x: x + Math.cos(rotation) * offset, z: z - Math.sin(rotation) * offset, orbit: -rotation };
  }
  return { x, z, orbit: (id === "jinmao" ? -2.48 : -1.29) + position * Math.PI };
}

export function focusDistrict(rig: CameraRig, id: TowerId | "skyline", shot: Shot, position: number) {
  rig.spin = 0;
  if (id === "skyline") {
    rig.focusExterior(
      { target: new THREE.Vector3(665, 303, 590), radius: 1040, minRadius: 245, phi: 1.17, theta: 1.79 },
      true,
    );
    rig.exit(0);
    return;
  }
  const t = TOWERS[id];
  const base = shot === "base",
    crown = shot === "crown";
  const y = base ? 26 : crown ? (t.deck + t.height) / 2 : t.height * 0.48;
  rig.focusExterior(
    {
      target: new THREE.Vector3(t.x, y, t.z),
      radius: base ? 128 : crown ? 188 : t.height * 1.68,
      minRadius: crown ? 68 : 85,
      envelope: { height: t.height, radius: id === "shanghai" ? 68 : 47 },
      phi: base ? 1.46 : crown ? 1.21 : 1.12,
      theta: id === "swfc" ? 1.28 : id === "jinmao" ? 3.72 : 0.69,
    },
    true,
  );
  if (shot !== "inside" && shot !== "special") {
    rig.exit(0);
    return;
  }
  const special = shot === "special";
  const { x, z, orbit } = track(id, position);
  const bridge = id === "swfc",
    atrium = special && id === "jinmao";
  rig.setInterior(
    {
      radius: atrium ? 7.0 : t.radius,
      y: t.deck + 1.6,
      orbit,
      pitch: id === "shanghai" && !special ? -0.34 : atrium ? -1.38 : special && bridge ? -1.48 : -0.23,
      fov: 78,
    },
    true,
    x,
    z,
    bridge ? -0.35 : special ? Math.PI : 0,
  );
  rig.enter(0);
}
