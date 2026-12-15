// TECHUVO_EDITABLE_STAIR_ADAPTER_V1
// Converts saved staircase settings into shared parametric geometry.

import type { ArchitecturalStaircase } from "../../types/architecture";
import {
  generateStairGeometry,
  type StairGeometry,
  type StairSpecification,
} from "./stairGeometryEngine";

export function createEditableStairSpecification(
  stair: ArchitecturalStaircase
): StairSpecification {
  if (stair.type !== "straight" && stair.type !== "u-shaped") {
    throw new Error(
      `Shared staircase geometry does not yet support ${stair.type}`
    );
  }

  const construction = stair.design?.construction;

  const targetRiserHeight =
    construction?.targetRiserHeight ??
    stair.totalRise / Math.max(2, stair.stepCount);

  const treadDepth =
    construction?.treadDepth ??
    (
      stair.type === "straight"
        ? stair.length / Math.max(2, stair.stepCount)
        : (stair.length - stair.landingDepth) /
          Math.max(2, Math.ceil(stair.stepCount / 2))
    );

  return {
    id: stair.id,
    layout: stair.type,
    floorToFloorHeight: stair.totalRise,
    targetRiserHeight,
    treadDepth,
    flightWidth: stair.width,
    landingDepth: stair.landingDepth,
    origin: {
      x: stair.position.x,
      // TECHUVO_UNIFIED_STAIR_CORE_V11
      // Match the stored center-based placement and the floor cutout.
      z: stair.position.y - stair.length / 2,
    },
  };
}

export function generateEditableStairGeometry(
  stair: ArchitecturalStaircase
): StairGeometry {
  return generateStairGeometry(
    createEditableStairSpecification(stair)
  );
}
