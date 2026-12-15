import { validateRoomDimensions } from "./roomDimensionStandards";
import type { SuiteWingPlan, SuiteWingRoom } from "./optimizedSuiteWingPlanner";
import type { FeasibilityCheck } from "./architecturalFeasibility";

type Rect = Pick<SuiteWingRoom, "x" | "y" | "w" | "h">;

const EPS = 0.001;

function overlap(a: Rect, b: Rect): boolean {
  return Math.min(a.x + a.w, b.x + b.w) -
    Math.max(a.x, b.x) > EPS &&
    Math.min(a.y + a.h, b.y + b.h) -
    Math.max(a.y, b.y) > EPS;
}

function sharedWallLength(a: Rect, b: Rect): number {
  const verticalTouch =
    Math.abs(a.x + a.w - b.x) < EPS ||
    Math.abs(b.x + b.w - a.x) < EPS;

  const horizontalTouch =
    Math.abs(a.y + a.h - b.y) < EPS ||
    Math.abs(b.y + b.h - a.y) < EPS;

  const verticalShared = Math.max(
    0,
    Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  );

  const horizontalShared = Math.max(
    0,
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  );

  return Math.max(
    verticalTouch ? verticalShared : 0,
    horizontalTouch ? horizontalShared : 0
  );
}

export function validateSuiteGeometry(
  plan: SuiteWingPlan
): FeasibilityCheck[] {
  const rooms = [
    ...plan.rooms,
    plan.primary.bedroom,
    plan.primary.ensuite,
    plan.primary.closet,
  ];

  const corridor: SuiteWingRoom = {
    name: "Main Gallery",
    zone: "service",
    ...plan.corridor,
  };

  const all = [...rooms, corridor];

  const dimensionViolations: string[] = [];
  const geometryViolations: string[] = [];
  const connectivityViolations: string[] = [];

  for (const room of all) {
    const result = validateRoomDimensions(
      room.name,
      room.w,
      room.h
    );

    if (!result.valid) {
      dimensionViolations.push(
        room.name + ": " + result.violations.join("; ")
      );
    }

    if (
      !Number.isFinite(room.x) ||
      !Number.isFinite(room.y) ||
      !Number.isFinite(room.w) ||
      !Number.isFinite(room.h) ||
      room.w <= 0 ||
      room.h <= 0
    ) {
      geometryViolations.push("Invalid geometry: " + room.name);
    }

    if (
      room.x < -EPS ||
      room.y < -EPS ||
      room.x + room.w > plan.width + EPS ||
      room.y + room.h > plan.depth + EPS
    ) {
      geometryViolations.push("Outside layout boundary: " + room.name);
    }
  }

  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      if (overlap(all[i], all[j])) {
        geometryViolations.push(
          "Overlap: " + all[i].name + " / " + all[j].name
        );
      }
    }
  }

  const primary = plan.primary.bedroom;

  for (const room of rooms) {
    const privateSuite =
      room.name === "Primary Ensuite" ||
      room.name === "Walk-in Closet";

    const target = privateSuite ? primary : corridor;
    const requiredSharedWall = privateSuite ? 1.1 : 1.2;

    if (sharedWallLength(room, target) < requiredSharedWall) {
      connectivityViolations.push(
        room.name + " lacks sufficient shared wall with " +
        target.name
      );
    }
  }

  const makeCheck = (
    category: "dimensions" | "geometry" | "connectivity",
    violations: string[]
  ): FeasibilityCheck => ({
    category,
    status: violations.length ? "fail" : "pass",
    violations,
  });

  return [
    makeCheck("dimensions", dimensionViolations),
    makeCheck("geometry", geometryViolations),
    makeCheck("connectivity", connectivityViolations),
  ];
}
