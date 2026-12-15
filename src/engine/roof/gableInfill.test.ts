import { describe, expect, it } from "vitest";
import { buildGableInfill } from "./gableInfill";

const options = {
  eave: 3,
  pitch: 30,
  axis: "x" as const,
  ridge: 4,
  halfSpan: 4
};

describe("gable-end infill geometry", () => {
  it("creates a triangular gable wall", () => {
    const triangles = buildGableInfill(
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      options
    );

    expect(triangles.length).toBeGreaterThan(0);

    const heights = triangles.flatMap(
      triangle => triangle.map(vertex => vertex[1])
    );

    expect(Math.max(...heights)).toBeCloseTo(
      3 + 4 * Math.tan(Math.PI / 6)
    );
  });

  it("does not create infill along a zero-length wall", () => {
    expect(buildGableInfill(
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      options
    )).toHaveLength(0);
  });

  it("does not create infill at an eave-only segment", () => {
    expect(buildGableInfill(
      { x: 0, y: 0 },
      { x: 0, y: 8 },
      options
    )).toHaveLength(0);
  });

  it("splits a gable wall at the ridge", () => {
    const triangles = buildGableInfill(
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      options
    );

    expect(triangles.length).toBe(2);
  });
});
