import { describe, it, expect } from "vitest";
import { planCompactSuiteWing } from "./compactSuiteWingPlanner";
import { validateRoomDimensions } from "./roomDimensionStandards";

describe("Bathroom relocation and corridor reduction research", () => {
  for (const [bedrooms, bathrooms, deluxe] of [
    [3, 2, false],
    [4, 3, true],
    [5, 4, true],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA relocation opportunity`, () => {
      const plan = planCompactSuiteWing(
        bedrooms - 1,
        bathrooms - 1,
        deluxe
      );

      const rightX = plan.corridor.x + plan.corridor.w;
      const primaryDepth =
        plan.primary.bedroom.h + plan.primary.ensuite.h;

      const rightRooms = plan.rooms.filter(r =>
        Math.abs(r.x - rightX) < 0.001 &&
        r.y < primaryDepth
      );

      const occupiedDepth = Math.max(
        0,
        ...rightRooms.map(r => r.y + r.h)
      );

      const vacant = {
        x: rightX,
        y: occupiedDepth,
        w: plan.width - rightX,
        h: primaryDepth - occupiedDepth,
      };

      const bathroomsAvailable = plan.rooms.filter(r =>
        r.name.startsWith("Bathroom")
      );

      const validRelocations = bathroomsAvailable.filter(r =>
        validateRoomDimensions(r.name, vacant.w, vacant.h).valid
      );

      const results = validRelocations.map(bathroom => {
        const remaining = plan.rooms.filter(
          r => r !== bathroom
        );

        const requiredDepth = Math.max(
          primaryDepth,
          ...remaining.map(r => r.y + r.h),
          vacant.y + vacant.h
        );

        return {
          relocatedRoom: bathroom.name,
          originalDepth: plan.depth,
          resultingDepthWithoutRepacking: requiredDepth,
          theoreticalReductionMeters:
            Math.max(0, plan.depth - requiredDepth),
          requiresRepacking: requiredDepth >= plan.depth,
        };
      });

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        vacant,
        candidates: results,
        geometryAndAccess: "unverified",
      }, null, 2));

      expect(vacant.w).toBeGreaterThan(0);
      expect(vacant.h).toBeGreaterThan(0);
    });
  }
});
