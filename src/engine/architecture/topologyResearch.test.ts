import { describe, it, expect } from "vitest";
import { planCompactSuiteWing } from "./compactSuiteWingPlanner";

describe("Private-wing topology research", () => {
  for (const [bedrooms, bathrooms, deluxe] of [
    [3, 2, false],
    [4, 3, true],
    [5, 4, true],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA topology requirements`, () => {
      const plan = planCompactSuiteWing(
        bedrooms - 1,
        bathrooms - 1,
        deluxe
      );

      const rooms = [
        plan.primary.bedroom,
        plan.primary.ensuite,
        plan.primary.closet,
        ...plan.rooms,
      ];

      const roomArea = rooms.reduce(
        (sum, room) => sum + room.w * room.h, 0
      );

      const corridorArea =
        plan.corridor.w * plan.corridor.h;

      const boundingArea = plan.width * plan.depth;

      const unusedArea =
        boundingArea - roomArea - corridorArea;

      const report = {
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        wingWidthMeters: plan.width,
        wingDepthMeters: plan.depth,
        wingAspectRatio: Number(
          (plan.depth / plan.width).toFixed(2)
        ),
        privateRoomAreaSqFt: Math.round(
          roomArea * 10.7639104
        ),
        corridorAreaSqFt: Math.round(
          corridorArea * 10.7639104
        ),
        unusedAreaSqFt: Math.round(
          unusedArea * 10.7639104
        ),
        corridorWidthMeters: plan.corridor.w,
        roomCount: rooms.length,
        rooms: rooms.map(room => ({
          name: room.name,
          width: room.w,
          depth: room.h,
          areaSqFt: Math.round(
            room.w * room.h * 10.7639104
          ),
        })),
      };

      console.log(JSON.stringify(report, null, 2));

      expect(roomArea).toBeGreaterThan(0);
      expect(corridorArea).toBeGreaterThan(0);
      expect(unusedArea).toBeGreaterThanOrEqual(-0.001);
    });
  }
});
