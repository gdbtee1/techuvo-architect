import { describe, expect, it } from "vitest";
import {
  buildAdaptiveHipRoof,
  hipRoofHeight
} from "./adaptiveHipRoof";

const square = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 }
];

function projectedArea(
  triangles: ReturnType<typeof buildAdaptiveHipRoof>
): number {
  return triangles.reduce((total, [a, b, c]) => {
    const area = Math.abs(
      (b[0] - a[0]) * (c[2] - a[2]) -
      (b[2] - a[2]) * (c[0] - a[0])
    ) / 2;

    return total + area;
  }, 0);
}

describe("adaptive hip roof", () => {
  it("starts at eave height on exterior edges", () => {
    const options = { eave: 6, pitch: 30 };

    for (const point of square) {
      expect(
        hipRoofHeight(point, square, options)
      ).toBeCloseTo(6, 6);
    }

    expect(
      hipRoofHeight(
        { x: 5, y: 0 },
        square,
        options
      )
    ).toBeCloseTo(6, 6);
  });

  it("rises toward the interior", () => {
    const options = { eave: 6, pitch: 30 };

    expect(
      hipRoofHeight(
        { x: 5, y: 5 },
        square,
        options
      )
    ).toBeGreaterThan(6);
  });

  it("covers the complete rectangular footprint", () => {
    const triangles = buildAdaptiveHipRoof(
      square,
      { eave: 6, pitch: 30, subdivisions: 3 }
    );

    expect(triangles.length).toBeGreaterThan(2);
    expect(projectedArea(triangles)).toBeCloseTo(100, 4);
  });

  it("covers a concave L-shaped footprint", () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 12, y: 0 },
      { x: 12, y: 4 },
      { x: 4, y: 4 },
      { x: 4, y: 12 },
      { x: 0, y: 12 }
    ];

    const triangles = buildAdaptiveHipRoof(
      outline,
      { eave: 7, pitch: 28, subdivisions: 3 }
    );

    expect(projectedArea(triangles)).toBeCloseTo(80, 4);

    for (const triangle of triangles) {
      for (const vertex of triangle) {
        expect(Number.isFinite(vertex[1])).toBe(true);
        expect(vertex[1]).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it("supports sampled curved outlines", () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 11, y: 2 },
      { x: 11.5, y: 4 },
      { x: 11, y: 6 },
      { x: 10, y: 8 },
      { x: 0, y: 8 }
    ];

    const triangles = buildAdaptiveHipRoof(
      outline,
      { eave: 6, pitch: 25, subdivisions: 3 }
    );

    expect(triangles.length).toBeGreaterThan(0);
    expect(projectedArea(triangles)).toBeGreaterThan(80);
  });

  it("maintains matching heights at shared vertices", () => {
    const triangles = buildAdaptiveHipRoof(
      square,
      { eave: 6, pitch: 30, subdivisions: 3 }
    );

    const heights = new Map<string, number>();

    for (const triangle of triangles) {
      for (const [x, y, z] of triangle) {
        const key = `${x.toFixed(6)},${z.toFixed(6)}`;

        if (heights.has(key)) {
          expect(y).toBeCloseTo(heights.get(key)!, 6);
        } else {
          heights.set(key, y);
        }
      }
    }
  });
});
