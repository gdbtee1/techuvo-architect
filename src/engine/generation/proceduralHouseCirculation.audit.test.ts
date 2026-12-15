
function requireSpaces<T>(value: T[] | undefined): T[] {
  if (!value) {
    throw new Error("Generated plan is missing its room collection");
  }
  return value;
}

import { describe, it, expect } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator.constraintCandidate";

describe("Full-house circulation efficiency audit", () => {
  for (const [tier, bedrooms, bathrooms] of [
    ["premium", 3, 2],
    ["deluxe", 4, 3],
    ["deluxe", 5, 4],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA circulation metrics`, () => {
      const plan = generateProceduralHouse({
        tier, bedrooms, bathrooms, seed: 42,
      });

      function polygonArea(points: { x: number; y: number }[]) {
        return Math.abs(points.reduce((sum, p, i) => {
          const q = points[(i + 1) % points.length];
          return sum + p.x * q.y - q.x * p.y;
        }, 0)) / 2;
      }

      const spaces = requireSpaces(plan.spaces).map(s => ({
        name: s.name,
        area: polygonArea(s.boundary),
      }));

      const circulation = spaces.filter(s =>
        /gallery|corridor|hall/i.test(s.name)
      );

      const conditioned = spaces.filter(s =>
        !/garage/i.test(s.name)
      );

      const conditionedArea = conditioned.reduce(
        (sum, s) => sum + s.area, 0
      );

      const circulationArea = circulation.reduce(
        (sum, s) => sum + s.area, 0
      );

      const ratio = conditionedArea > 0
        ? circulationArea / conditionedArea
        : 0;

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        conditionedSqFt: Math.round(conditionedArea * 10.7639104),
        circulationSqFt: Math.round(circulationArea * 10.7639104),
        circulationPercent: Number((ratio * 100).toFixed(2)),
        circulationSpaces: circulation,
        spaces,
      }, null, 2));

      expect(conditionedArea).toBeGreaterThan(0);
      expect(ratio).toBeGreaterThanOrEqual(0);
      expect(ratio).toBeLessThan(1);
    });
  }
});
