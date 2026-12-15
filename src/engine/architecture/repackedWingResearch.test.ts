import { describe, it, expect } from "vitest";
import { planCompactSuiteWing } from "./compactSuiteWingPlanner";
import { validateSuiteGeometry } from "./roomConnectivityValidator";
import type { SuiteWingPlan } from "./compactSuiteWingPlanner";

describe("Repacked private-wing candidates", () => {
  for (const [bedrooms, bathrooms, deluxe] of [
    [3, 2, false],
    [4, 3, true],
    [5, 4, true],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA`, () => {
      const original = planCompactSuiteWing(
        bedrooms - 1,
        bathrooms - 1,
        deluxe
      );

      const sideWidth = deluxe ? 5 : 5.2;
      const corridorWidth = original.corridor.w;
      const rightX = sideWidth + corridorWidth;
      const primaryDepth =
        original.primary.bedroom.h +
        original.primary.ensuite.h;

      const bedroomsToPlace = original.rooms.filter(
        r => r.name.startsWith("Bedroom")
      );
      const bathroomsToPlace = original.rooms.filter(
        r => r.name.startsWith("Bathroom")
      );

      const firstBedroom = bedroomsToPlace.shift();
      const relocatedBathroom = bathroomsToPlace.shift();

      expect(firstBedroom).toBeDefined();
      expect(relocatedBathroom).toBeDefined();

      if (!firstBedroom || !relocatedBathroom) return;

      const rooms = [{
        ...firstBedroom,
        x: rightX,
        y: 0,
      }, {
        ...relocatedBathroom,
        x: rightX,
        y: firstBedroom.h,
        w: sideWidth,
        h: primaryDepth - firstBedroom.h,
      }];

      const remaining = [
        ...bedroomsToPlace,
        ...bathroomsToPlace,
      ];

      let y = primaryDepth;

      for (let i = 0; i < remaining.length; i += 2) {
        const left = remaining[i];
        const right = remaining[i + 1];
        const rowDepth = Math.max(
          left.h,
          right?.h ?? 0
        );

        rooms.push({
          ...left,
          x: 0,
          y,
          h: rowDepth,
        });

        if (right) {
          rooms.push({
            ...right,
            x: rightX,
            y,
            h: rowDepth,
          });
        }

        y += rowDepth;
      }

      const candidate: SuiteWingPlan = {
        ...original,
        rooms,
        depth: y,
        corridor: {
          ...original.corridor,
          h: y,
        },
      };

      const checks = validateSuiteGeometry(candidate);
      const violations = checks.flatMap(c =>
        c.status === "fail" ? c.violations : []
      );

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        originalDepth: original.depth,
        candidateDepth: candidate.depth,
        corridorReductionMeters:
          Number((original.depth - candidate.depth).toFixed(2)),
        corridorAreaSavedSqFt:
          Number(((original.depth - candidate.depth) *
            corridorWidth * 10.7639104).toFixed(1)),
        violations,
        accessAndOpenings: "not yet physically verified",
        rooms: candidate.rooms,
      }, null, 2));

      expect(candidate.depth).toBeGreaterThan(0);
      expect(violations).toEqual([]);
    });
  }
});
