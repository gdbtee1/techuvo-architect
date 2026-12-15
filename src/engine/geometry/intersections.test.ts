import { describe, expect, it } from "vitest";
import { intersectWalls } from "./intersections";
import type { Wall } from "../../types/architecture";

function wall(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): Wall {
  return {
    id,
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thickness: 0.15,
    height: 2.7,
  };
}

describe("intersectWalls", () => {
  it("detects a perpendicular crossing and its parameters", () => {
    const result = intersectWalls(
      wall("horizontal", 0, 2, 4, 2),
      wall("vertical", 2, 0, 2, 4),
    );

    expect(result).not.toBeNull();
    expect(result!.point.x).toBeCloseTo(2);
    expect(result!.point.y).toBeCloseTo(2);
    expect(result!.parameterA).toBeCloseTo(0.5);
    expect(result!.parameterB).toBeCloseTo(0.5);
  });

  it("detects a shared endpoint", () => {
    const result = intersectWalls(
      wall("first", 0, 0, 2, 0),
      wall("second", 2, 0, 2, 3),
    );

    expect(result).not.toBeNull();
    expect(result!.point.x).toBeCloseTo(2);
    expect(result!.point.y).toBeCloseTo(0);
  });

  it("returns null for separated parallel walls", () => {
    expect(
      intersectWalls(
        wall("first", 0, 0, 4, 0),
        wall("second", 0, 1, 4, 1),
      ),
    ).toBeNull();
  });

  it("returns null when the infinite lines cross outside the segments", () => {
    expect(
      intersectWalls(
        wall("first", 0, 0, 1, 0),
        wall("second", 2, -1, 2, 1),
      ),
    ).toBeNull();
  });

  it("returns null for zero-length segments", () => {
    expect(
      intersectWalls(
        wall("zero", 1, 1, 1, 1),
        wall("vertical", 1, 0, 1, 2),
      ),
    ).toBeNull();
  });
});
