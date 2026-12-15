import { describe, expect, it } from "vitest";
import { generateStairPath } from "./stairPathEngine";

describe("Precision Staircase Path Engine", () => {
  it("generates evenly spaced straight stairs", () => {
    const result = generateStairPath({
      curve: {
        type: "Line",
        start: { x: 0, y: 0 },
        end: { x: 0, y: 6 },
      },
      treadDepth: 0.28,
      totalRise: 3,
      targetRiserHeight: 0.18,
    });

    expect(result.riserCount).toBe(17);
    expect(result.steps).toHaveLength(17);
    expect(result.riserHeight).toBeCloseTo(3 / 17, 8);

    for (let i = 1; i < result.steps.length; i++) {
      expect(
        result.steps[i].distance - result.steps[i - 1].distance
      ).toBeCloseTo(0.28, 8);
    }
  });

  it("generates curved staircase positions", () => {
    const result = generateStairPath({
      curve: {
        type: "Arc",
        center: { x: 0, y: 0 },
        radius: 4,
        startAngle: 0,
        endAngle: Math.PI,
      },
      treadDepth: 0.28,
      totalRise: 3,
      targetRiserHeight: 0.18,
    });

    expect(result.steps).toHaveLength(17);

    for (const step of result.steps) {
      expect(Math.hypot(step.position.x, step.position.y))
        .toBeCloseTo(4, 5);

      expect(Math.hypot(step.tangent.x, step.tangent.y))
        .toBeCloseTo(1, 5);
    }
  });

  it("rejects staircase paths that are too short", () => {
    expect(() => generateStairPath({
      curve: {
        type: "Line",
        start: { x: 0, y: 0 },
        end: { x: 0, y: 1 },
      },
      treadDepth: 0.28,
      totalRise: 3,
      targetRiserHeight: 0.18,
    })).toThrow("STAIR_PATH_TOO_SHORT");
  });

  it("rejects invalid staircase dimensions", () => {
    expect(() => generateStairPath({
      curve: {
        type: "Line",
        start: { x: 0, y: 0 },
        end: { x: 0, y: 6 },
      },
      treadDepth: -0.28,
      totalRise: 3,
      targetRiserHeight: 0.18,
    })).toThrow("INVALID_STAIR_PATH_DIMENSIONS");
  });
});
