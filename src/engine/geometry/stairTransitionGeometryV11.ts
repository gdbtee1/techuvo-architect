// TECHUVO_STAIR_LANDING_BRIDGE_V11
// Shared measurements for the final riser / upper slab transition.
// A bridge spans the stairwell's cutout margin; the real upper-floor
// room/slab must provide the clear landing beyond it.
import type { ArchitecturalStaircase } from "../../types/architecture";
import { generateEditableStairGeometry } from "./editableStairAdapter";

export const STAIR_OPENING_CLEARANCE_V11 = 0.15;
export const STAIR_BRIDGE_OVERLAP_V11 = 0.025;
export const STAIR_BRIDGE_THICKNESS_V11 = 0.18;

export function getStraightStairTopBridgeV11(stair: ArchitecturalStaircase) {
  if (stair.type !== "straight") return null;
  const geometry = generateEditableStairGeometry(stair);
  const depth = STAIR_OPENING_CLEARANCE_V11 + STAIR_BRIDGE_OVERLAP_V11 * 2;
  const startZ = geometry.exit.z - STAIR_BRIDGE_OVERLAP_V11;
  return {
    centerX: geometry.exit.x,
    centerZ: startZ + depth / 2,
    depth,
    width: stair.width,
    topElevation: geometry.totalHeight,
    thickness: STAIR_BRIDGE_THICKNESS_V11,
    endZ: startZ + depth,
  };
}
