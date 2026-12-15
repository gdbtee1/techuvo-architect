import { describe, it, expect } from "vitest";
import { planCompactSuiteWing } from "./compactSuiteWingPlanner";
import { validateRoomDimensions } from "./roomDimensionStandards";

describe("Vacant private-wing bay reuse feasibility", () => {
  for (const [bedrooms, bathrooms, deluxe] of [
    [3, 2, false],
    [4, 3, true],
    [5, 4, true],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA vacant bay`, () => {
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

      const availableDepth = primaryDepth - occupiedDepth;
      const availableWidth = plan.width - rightX;

      const bathroom = validateRoomDimensions(
        "Bathroom 2",
        availableWidth,
        availableDepth
      );

      const closet = validateRoomDimensions(
        "Walk-in Closet",
        availableWidth,
        availableDepth
      );

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        availableWidth,
        availableDepth,
        availableSqFt: Number(
          (availableWidth * availableDepth * 10.7639104).toFixed(1)
        ),
        bathroomDimensionValid: bathroom.valid,
        bathroomViolations: bathroom.violations,
        closetDimensionValid: closet.valid,
        closetViolations: closet.violations,
        accessAndOpenings: "unverified",
      }, null, 2));

      expect(availableWidth).toBeGreaterThan(0);
      expect(availableDepth).toBeGreaterThan(0);
    });
  }
});
