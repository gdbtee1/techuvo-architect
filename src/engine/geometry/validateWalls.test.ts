import { describe, expect, it } from "vitest";
import { validateWalls } from "./validateWalls";
import type { Wall } from "../../types/architecture";

function wall(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness = 0.15,
  height = 2.7,
): Wall {
  return {
    id,
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thickness,
    height,
  };
}

describe("validateWalls", () => {
  it("accepts separate valid walls", () => {
    expect(validateWalls([
      wall("a", 0, 0, 4, 0),
      wall("b", 4, 0, 4, 3),
    ])).toEqual([]);
  });

  it("reports duplicate segments regardless of direction", () => {
    const issues = validateWalls([
      wall("a", 0, 0, 4, 0),
      wall("b", 4, 0, 0, 0),
    ]);

    expect(issues.some((issue) => issue.type === "duplicate-wall"))
      .toBe(true);
  });

  it("reports partial collinear overlaps", () => {
    const issues = validateWalls([
      wall("a", 0, 0, 4, 0),
      wall("b", 2, 0, 6, 0),
    ]);

    expect(issues.some((issue) => issue.type === "collinear-overlap"))
      .toBe(true);
  });

  it("does not report walls that only share an endpoint as overlapping", () => {
    const issues = validateWalls([
      wall("a", 0, 0, 2, 0),
      wall("b", 2, 0, 4, 0),
    ]);

    expect(issues).toEqual([]);
  });

  it("reports zero-length walls", () => {
    const issues = validateWalls([
      wall("invalid", 1, 1, 1, 1),
    ]);

    expect(issues.some((issue) => issue.type === "zero-length"))
      .toBe(true);
  });

  it("reports invalid thickness and height", () => {
    const issues = validateWalls([
      wall("invalid", 0, 0, 4, 0, 0, -1),
    ]);

    expect(issues.some((issue) => issue.type === "invalid-dimensions"))
      .toBe(true);
  });
});
