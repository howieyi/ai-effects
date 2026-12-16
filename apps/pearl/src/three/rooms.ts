import { TOWERS, type TowerId } from "../data/towers";
import { canWalkJin } from "./jinmao";
import { canWalkSh } from "./shanghai";
import { canWalkSw } from "./swfc";
import { jinRooms } from "./jinRooms";
import { shRooms } from "./shRooms";
import { swRooms } from "./swRooms";
import type { RoomSpec, Start } from "./walk";

// Start positions use the same tower-local coordinates as each room's geometry.
function deck(id: TowerId, name: string, canWalk: RoomSpec["canWalk"], spawn: Start, special: Start): RoomSpec {
  const t = TOWERS[id];
  return { floor: t.floor, height: t.deck, name, description: t.inside, canWalk, spawn, special, sources: [] };
}
export const ROOMS: Record<TowerId, RoomSpec[]> = {
  jinmao: [
    deck("jinmao", "金茂观光厅", canWalkJin, [-10.55, -12.8, -0.69, -0.16], [0.733, 7.444, -0.098, -1.36]),
    ...jinRooms,
  ],
  swfc: [deck("swfc", "观光天阁", canWalkSw, [-18.5, 0, 1.34, -0.19], [0, 0, 1.2, -1.48]), ...swRooms],
  shanghai: [
    deck("shanghai", "上海之巅观光厅", canWalkSh, [5.4, -18.8, 0.28, -0.34], [5.4, -18.8, 0.28 - Math.PI, -0.12]),
    ...shRooms,
  ],
};
