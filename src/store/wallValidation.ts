import type { Point2D, Wall } from "../types/architecture";

export type WallInputResult =
  | { valid: true }
  | { valid: false; reason: string };

export function validateWallInput(
  start: Point2D,
  end: Point2D,
  thickness = 0.15,
  height = 2.7,
): WallInputResult {
  const coordinates = [
    start.x,
    start.y,
    end.x,
    end.y,
  ];

  if (!coordinates.every(Number.isFinite)) {
    return {
      valid: false,
      reason: "Wall coordinates must be finite numbers.",
    };
  }

  if (Math.hypot(end.x - start.x, end.y - start.y) < 0.1) {
    return {
      valid: false,
      reason: "Wall must be at least 0.1 meters long.",
    };
  }

  if (
    !Number.isFinite(thickness) ||
    !Number.isFinite(height) ||
    thickness <= 0 ||
    height <= 0
  ) {
    return {
      valid: false,
      reason: "Wall thickness and height must be positive finite numbers.",
    };
  }

  return { valid: true };
}

export function isValidWall(wall: Wall): boolean {
  return validateWallInput(
    wall.start,
    wall.end,
    wall.thickness,
    wall.height,
  ).valid;
}
