import { describe, expect, it } from "vitest";
import { buildShedInfill, shedRoofHeight } from "./shedInfill";

const options = {
  eave: 3,
  pitch: 20,
  axis: "x" as const,
  minimum: 0
};

describe("shed roof supporting walls", () => {
  it("raises the roof along its slope", () => {
    expect(shedRoofHeight({ x: 8, y: 0 }, options))
      .toBeCloseTo(3 + 8 * Math.tan(20 * Math.PI / 180));
  });

  it("creates a triangular side-wall infill", () => {
    expect(buildShedInfill(
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      options
    )).toHaveLength(1);
  });

  it("creates a rectangular high-wall infill", () => {
    expect(buildShedInfill(
      { x: 8, y: 0 },
      { x: 8, y: 5 },
      options
    )).toHaveLength(2);
  });

  it("does not create infill along the low eave", () => {
    expect(buildShedInfill(
      { x: 0, y: 0 },
      { x: 0, y: 5 },
      options
    )).toHaveLength(0);
  });

  it("rejects zero-length segments", () => {
    expect(buildShedInfill(
      { x: 4, y: 2 },
      { x: 4, y: 2 },
      options
    )).toHaveLength(0);
  });
});
