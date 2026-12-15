import { describe, expect, it } from "vitest";
import { buildAdaptiveFootprint } from "./adaptiveFootprint";
import type { Wall } from "../../types/architecture";

function wall(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): Wall {
  return {
    id,
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thickness: 0.15,
    height: 2.7
  };
}

describe("adaptive roof footprint", () => {
  it("reconstructs a rectangular building", () => {
    const result = buildAdaptiveFootprint([
      wall("a", 0, 0, 6, 0),
      wall("b", 6, 0, 6, 4),
      wall("c", 6, 4, 0, 4),
      wall("d", 0, 4, 0, 0)
    ]);

    expect(result.regions).toHaveLength(1);
    expect(result.totalArea).toBeCloseTo(24);
  });

  it("preserves multiple rooms without duplicating area", () => {
    const result = buildAdaptiveFootprint([
      wall("a", 0, 0, 6, 0),
      wall("b", 6, 0, 6, 4),
      wall("c", 6, 4, 0, 4),
      wall("d", 0, 4, 0, 0),
      wall("divider", 3, 0, 3, 4)
    ]);

    expect(result.regions).toHaveLength(2);
    expect(result.totalArea).toBeCloseTo(24);
  });

  it("handles a curved exterior wall", () => {
    const curved: Wall = {
      ...wall("curve", 6, 0, 6, 4),
      curveControl: { x: 9, y: 2 }
    };

    const result = buildAdaptiveFootprint([
      wall("bottom", 0, 0, 6, 0),
      curved,
      wall("top", 6, 4, 0, 4),
      wall("left", 0, 4, 0, 0)
    ]);

    expect(result.regions).toHaveLength(1);
    expect(result.totalArea).toBeGreaterThan(24);
    expect(result.regions[0].points.length).toBeGreaterThan(4);
  });

  it("does not create roofing area from open walls", () => {
    const result = buildAdaptiveFootprint([
      wall("a", 0, 0, 6, 0),
      wall("b", 6, 0, 6, 4),
      wall("c", 0, 4, 0, 0)
    ]);

    expect(result.regions).toHaveLength(0);
    expect(result.totalArea).toBe(0);
  });
});


describe("exterior footprint reconstruction", () => {
  it("merges adjacent rectangular rooms", () => {
    const result = buildAdaptiveFootprint([
      wall("bottom", 0, 0, 6, 0),
      wall("right", 6, 0, 6, 4),
      wall("top", 6, 4, 0, 4),
      wall("left", 0, 4, 0, 0),
      wall("divider", 3, 0, 3, 4)
    ]);

    expect(result.outlines).toHaveLength(1);
  });

  it("preserves a curved exterior perimeter", () => {
    const curved: Wall = {
      ...wall("curve", 6, 0, 6, 4),
      curveControl: { x: 9, y: 2 }
    };

    const result = buildAdaptiveFootprint([
      wall("bottom", 0, 0, 6, 0),
      curved,
      wall("top", 6, 4, 0, 4),
      wall("left", 0, 4, 0, 0)
    ]);

    expect(result.outlines).toHaveLength(1);
    expect(result.outlines[0].length).toBeGreaterThan(4);
  });

  it("does not create an outline for open walls", () => {
    const result = buildAdaptiveFootprint([
      wall("a", 0, 0, 6, 0),
      wall("b", 6, 0, 6, 4)
    ]);

    expect(result.outlines).toHaveLength(0);
  });
});


describe("adaptive footprint triangulation", () => {
  it("triangulates a rectangular footprint", async () => {
    const { triangulateFootprint } = await import("./adaptiveFootprint");

    const triangles = triangulateFootprint([
      { x: 0, y: 0 },
      { x: 6, y: 0 },
      { x: 6, y: 4 },
      { x: 0, y: 4 }
    ]);

    expect(triangles).toHaveLength(2);
  });

  it("preserves the area of a concave L-shaped footprint", async () => {
    const { triangulateFootprint } = await import("./adaptiveFootprint");

    const outline = [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
      { x: 6, y: 2 },
      { x: 3, y: 2 },
      { x: 3, y: 5 },
      { x: 0, y: 5 }
    ];

    const triangles = triangulateFootprint(outline);

    const area = triangles.reduce((sum, [a, b, c]) =>
      sum + Math.abs(
        (b.x-a.x)*(c.y-a.y) -
        (b.y-a.y)*(c.x-a.x)
      ) / 2, 0
    );

    expect(area).toBeCloseTo(21);
  });

  it("does not triangulate an empty outline", async () => {
    const { triangulateFootprint } = await import("./adaptiveFootprint");
    expect(triangulateFootprint([])).toHaveLength(0);
  });
});
