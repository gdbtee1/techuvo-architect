import { describe, it, expect } from "vitest";
import { planCompactSuiteWing } from "./compactSuiteWingPlanner";

describe("Private-wing unassigned geometry", () => {
  for (const [bedrooms, bathrooms, deluxe] of [
    [3, 2, false],
    [4, 3, true],
    [5, 4, true],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA void map`, () => {
      const plan = planCompactSuiteWing(
        bedrooms - 1,
        bathrooms - 1,
        deluxe
      );

      const rectangles = [
        plan.primary.bedroom,
        plan.primary.ensuite,
        plan.primary.closet,
        ...plan.rooms,
        plan.corridor,
      ];

      const xs = [...new Set([
        0, plan.width,
        ...rectangles.flatMap(r => [r.x, r.x + r.w]),
      ])].sort((a, b) => a - b);

      const ys = [...new Set([
        0, plan.depth,
        ...rectangles.flatMap(r => [r.y, r.y + r.h]),
      ])].sort((a, b) => a - b);

      const voids = [];

      for (let i = 0; i < xs.length - 1; i++) {
        for (let j = 0; j < ys.length - 1; j++) {
          const x = xs[i];
          const y = ys[j];
          const w = xs[i + 1] - x;
          const h = ys[j + 1] - y;
          const cx = x + w / 2;
          const cy = y + h / 2;

          const occupied = rectangles.some(r =>
            cx > r.x - 0.00001 &&
            cx < r.x + r.w + 0.00001 &&
            cy > r.y - 0.00001 &&
            cy < r.y + r.h + 0.00001
          );

          if (!occupied && w > 0.00001 && h > 0.00001) {
            voids.push({
              x, y, w, h,
              areaSqFt: Number(
                (w * h * 10.7639104).toFixed(1)
              ),
            });
          }
        }
      }

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        voids,
        totalVoidSqFt: Number(
          voids.reduce((sum, v) => sum + v.areaSqFt, 0).toFixed(1)
        ),
      }, null, 2));

      expect(voids.every(v => v.w > 0 && v.h > 0))
        .toBe(true);
    });
  }
});
