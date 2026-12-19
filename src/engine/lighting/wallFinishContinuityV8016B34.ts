
// TECHUVO_WALL_FINISH_CONTINUITY_V8016B34

import type {
  Wall,
  WallMaterialId
} from "../../types/architecture";

export function wallCoreFinishV34(
  wall: Wall
): WallMaterialId {

  const original = wall.materialId ?? "plaster-white";

  const positive =
    wall.faceFinishesV73O?.positive ?? original;

  const negative =
    wall.faceFinishesV73O?.negative ?? original;

  // A shared finish should wrap around exposed
  // wall edges rather than reveal the old core.
  if (positive === negative) {
    return positive;
  }

  // Preserve intentional mixed-material walls.
  return original;
}
