import type { StairSpecification } from "./stairGeometryEngine";

export function createConstructedStairSpecification(
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  height: number
): StairSpecification | null {
  const width = maxX - minX;
  const depth = maxZ - minZ;

  if (
    ![minX, maxX, minZ, maxZ, height].every(Number.isFinite) ||
    width < 3 ||
    depth < 4 ||
    height <= 0
  ) {
    return null;
  }

  return {
    id,
    layout: "u-shaped",
    floorToFloorHeight: height,
    targetRiserHeight: 0.18,
    treadDepth: 0.28,
    flightWidth: (width - 0.35 * 3) / 2,
    landingDepth: 1.25,
    origin: {
      x: (minX + maxX) / 2,
      z: minZ + 0.75,
    },
  };
}
