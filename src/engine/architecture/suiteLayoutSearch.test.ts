import { describe, it, expect } from "vitest";
import { searchSuiteLayouts } from "./suiteLayoutSearch";
import { validateSuiteGeometry } from "./roomConnectivityValidator";

describe("Suite layout optimization benchmark", () => {
  for (const [bedrooms, bathrooms, deluxe] of [
    [3, 2, false],
    [4, 3, true],
    [5, 4, true],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA optimization`, () => {
      const result = searchSuiteLayouts(
        bedrooms - 1,
        bathrooms - 1,
        deluxe
      );

      const checks = validateSuiteGeometry(result.best);
      const violations = checks.flatMap(check =>
        check.status === "fail"
          ? check.violations
          : []
      );

      const report = {
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        candidatesEvaluated: result.candidatesEvaluated,
        baselineCorridorMeters:
          result.baseline.corridor.h,
        optimizedCorridorMeters:
          result.best.corridor.h,
        baselineCorridorSqFt:
          Number((result.baselineCorridorArea * 10.7639104).toFixed(1)),
        optimizedCorridorSqFt:
          Number((result.bestCorridorArea * 10.7639104).toFixed(1)),
        improvementPercent:
          Number(result.improvementPercent.toFixed(2)),
        geometryViolations: violations,
        optimizedRooms: result.best.rooms.map(room => ({
          name: room.name,
          x: room.x,
          y: room.y,
          width: room.w,
          depth: room.h,
        })),
      };

      console.log(JSON.stringify(report, null, 2));

      expect(result.candidatesEvaluated).toBeGreaterThan(0);
      expect(result.bestCorridorArea)
        .toBeLessThanOrEqual(result.baselineCorridorArea);
      expect(violations).toEqual([]);
    });
  }
});
