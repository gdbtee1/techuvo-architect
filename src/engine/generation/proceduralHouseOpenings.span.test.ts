import { describe, expect, it } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator.constraintCandidate";

describe("Exact generated opening spans", () => {
  for (const [tier, bedrooms, bathrooms] of [
    ["premium", 3, 2],
    ["deluxe", 4, 3],
    ["deluxe", 5, 4],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA has valid opening spans`, () => {
      const plan = generateProceduralHouse({
        tier, bedrooms, bathrooms, seed: 42,
      });

      const walls = new Map(plan.walls.map(w => [w.id, w]));
      const violations: string[] = [];

      for (const opening of plan.openings) {
        const wall = walls.get(opening.wallId);

        if (!wall) {
          violations.push(`${opening.id}: supporting wall missing`);
          continue;
        }

        const length = Math.hypot(
          wall.end.x - wall.start.x,
          wall.end.y - wall.start.y
        );

        const start = opening.offset;
        const end = opening.offset + opening.width;

        if (!Number.isFinite(start) ||
            !Number.isFinite(end) ||
            start < -0.001 ||
            end > length + 0.001) {
          violations.push(
            `${opening.id}: opening extends beyond ${opening.wallId}`
          );
        }

        if (start < 0.15 - 0.001 ||
            length - end < 0.15 - 0.001) {
          violations.push(
            `${opening.id}: insufficient wall-end clearance`
          );
        }

        if (opening.width <= 0 ||
            opening.height <= 0) {
          violations.push(`${opening.id}: invalid dimensions`);
        }
      }

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        openingsChecked: plan.openings.length,
        violations,
      }, null, 2));

      expect(violations).toEqual([]);
    });
  }
});
