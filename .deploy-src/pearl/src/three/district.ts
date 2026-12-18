import { Walker, type RoomSpec } from "./walk";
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
  // Build a room on first entry and retain it for the next elevator trip.
  // All cached rooms belong to the scene and share its disposal lifecycle.
  const rooms = new Map<RoomSpec, THREE.Group>();
  let current: THREE.Group | null = null;
  return {
    models,
    plazas:sites.group,
    update:(dt:number)=>sites.update(dt),
    select(id: TowerId | null, spec?: RoomSpec) {
      if (current) current.visible = false;
      current = null;
      if (!id || !spec) return;
      if (!spec.build) current = models[id].room;
      else {
        let room = rooms.get(spec);
        if (!room) {
          room = spec.build();
          const { x, z, rotation } = TOWERS[id];
          room.position.set(x, spec.height, z);
          room.rotation.y = rotation;
          rooms.set(spec, room);
          scene.add(room);
        }
        current = room;
      }
      current.visible = true;
    },
    setNight(n: number) {
      sites.setNight(n);
      for (const id of TOWER_IDS) models[id].setNight(n);
    },
    show(selected: TowerId | null, inside: boolean, camera: THREE.Camera, isolated: boolean) {
      for (const id of TOWER_IDS) {
        const { group } = models[id];
        group.visible = !(inside && selected === id) && (!isolated || selected === id);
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

export function focusDistrict(rig: CameraRig, id: TowerId | "skyline", shot: Shot, room?: RoomSpec, snap = true, fly = 0) {
  rig.spin = 0;
  if (id === "skyline") {
    rig.focusExterior(
      { target: new THREE.Vector3(665, 303, 590), radius: 1040, minRadius: 245, phi: 1.17, theta: 1.79 },
      snap,
      fly,
    );
    if (!fly) rig.exit(0);
    return;
  }
  const t = TOWERS[id];
  const base = shot === "base",
    crown = shot === "crown";
  const y = base ? 10 : crown ? (t.deck + t.height) / 2 : t.height * 0.48;
  rig.focusExterior(
    {
      target: new THREE.Vector3(t.x, y, t.z),
      radius: base ? (id==="shanghai"?110:96) : crown ? 188 : t.height * 1.68,
      minRadius: crown ? 68 : 85,
      envelope: { height: t.height, radius: id === "shanghai" ? 68 : 47 },
      phi: base ? 1.49 : crown ? 1.21 : 1.12,
      theta: base ? {jinmao:3.36,swfc:1.835,shanghai:1.134}[id] : id === "swfc" ? 1.28 : id === "jinmao" ? 3.72 : 0.69,
    },
    true,
    room ? 0 : fly,
  );
  if (!room) {
    if (!fly) rig.exit(0);
    return;
  }
  const start = shot === "special" && room.special ? room.special : room.spawn;
  rig.walk(new Walker(id, room, start), start, fly);
}
