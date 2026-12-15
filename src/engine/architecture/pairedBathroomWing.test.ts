import { describe, it, expect } from "vitest";
import { planCompactSuiteWing } from "./compactSuiteWingPlanner";
import { validateSuiteGeometry } from "./roomConnectivityValidator";
import type { SuiteWingPlan, SuiteWingRoom } from "./compactSuiteWingPlanner";

describe("Paired-bathroom private-wing candidate", () => {
  for (const [bedrooms, bathrooms] of [
    [4, 3],
    [5, 4],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA`, () => {
      const original = planCompactSuiteWing(
        bedrooms - 1, bathrooms - 1, true
      );

      const sideWidth = 5;
      const rightX = original.corridor.x + original.corridor.w;
      const primaryDepth =
        original.primary.bedroom.h + original.primary.ensuite.h;

      const bedroomsToPlace = original.rooms
        .filter(r => r.name.startsWith("Bedroom"));

      const bathroomsToPlace = original.rooms
        .filter(r => r.name.startsWith("Bathroom"));

      const rooms: SuiteWingRoom[] = [];
      let leftY = primaryDepth;
      let rightY = 0;

      for (const bedroom of bedroomsToPlace) {
        const placeRight = rightY <= leftY - 4.6;
        if (placeRight) {
          rooms.push({ ...bedroom, x: rightX, y: rightY });
          rightY += bedroom.h;
        } else {
          rooms.push({ ...bedroom, x: 0, y: leftY });
          leftY += bedroom.h;
        }
      }

      for (let i = 0; i < bathroomsToPlace.length; i += 2) {
        const first = bathroomsToPlace[i];
        const second = bathroomsToPlace[i + 1];
        const pairDepth = second ? 4.6 : 3.2;
        const placeRight = rightY <= leftY;

        const x = placeRight ? rightX : 0;
        const y = placeRight ? rightY : leftY;

        rooms.push({
          ...first,
          x, y,
          w: sideWidth,
          h: second ? 2.3 : 3.2,
        });

        if (second) {
          rooms.push({
            ...second,
            x,
            y: y + 2.3,
            w: sideWidth,
            h: 2.3,
          });
        }

        if (placeRight) rightY += pairDepth;
        else leftY += pairDepth;
      }

      const depth = Math.max(primaryDepth, leftY, rightY);

      const candidate: SuiteWingPlan = {
        ...original,
        rooms,
        depth,
        corridor: { ...original.corridor, h: depth },
      };

      const checks = validateSuiteGeometry(candidate);
      const violations = checks.flatMap(c =>
        c.status === "fail" ? c.violations : []
      );

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        originalDepth: original.depth,
        candidateDepth: depth,
        corridorReductionMeters:
          Number((original.depth - depth).toFixed(2)),
        corridorAreaSavedSqFt:
          Number(((original.depth - depth) *
            original.corridor.w * 10.7639104).toFixed(1)),
        violations,
        rooms,
        physicalDoorAndFixtureClearance: "unverified",
      }, null, 2));

      expect(depth).toBeGreaterThan(0);
      expect(violations).toEqual([]);
    });
  }
});
