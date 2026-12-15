import { describe, expect, it } from "vitest";
import { buildAdaptivePitchedRoof } from "./adaptivePitchedRoof";

const rectangle = [
  { x: 0, y: 0 },
  { x: 8, y: 0 },
  { x: 8, y: 6 },
  { x: 0, y: 6 }
];

describe("adaptive pitched roof", () => {
  it("creates shed roof triangles", () => {
    const triangles = buildAdaptivePitchedRoof(rectangle, {
      style: "shed",
      pitch: 20,
      eave: 3,
      direction: "x"
    });

    expect(triangles.length).toBeGreaterThan(0);

    const heights = triangles.flatMap(
      triangle => triangle.map(vertex => vertex[1])
    );

    expect(Math.min(...heights)).toBeCloseTo(3);
    expect(Math.max(...heights)).toBeGreaterThan(3);
  });

  it("supports concave footprints", () => {
    const triangles = buildAdaptivePitchedRoof([
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 8, y: 3 },
      { x: 4, y: 3 },
      { x: 4, y: 7 },
      { x: 0, y: 7 }
    ], {
      style: "gable",
      pitch: 30,
      eave: 3,
      direction: "x"
    });

    expect(triangles.length).toBeGreaterThan(0);
  });

  it("returns no triangles for invalid footprints", () => {
    expect(buildAdaptivePitchedRoof([], {
      style: "gable",
      pitch: 30,
      eave: 3,
      direction: "x"
    })).toHaveLength(0);
  });
});


describe("gable ridge geometry", () => {
  it("splits triangles at the roof ridge", () => {
    const triangles = buildAdaptivePitchedRoof([
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 8, y: 6 },
      { x: 0, y: 6 }
    ], {
      style: "gable",
      pitch: 30,
      eave: 3,
      direction: "x"
    });

    expect(triangles.length).toBeGreaterThanOrEqual(4);

    for (const triangle of triangles) {
      const xs = triangle.map(vertex => vertex[0]);

      expect(
        Math.max(...xs) <= 4.000001 ||
        Math.min(...xs) >= 3.999999
      ).toBe(true);
    }
  });

  it("places the ridge above the eaves", () => {
    const triangles = buildAdaptivePitchedRoof([
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 8, y: 6 },
      { x: 0, y: 6 }
    ], {
      style: "gable",
      pitch: 30,
      eave: 3,
      direction: "x"
    });

    const vertices = triangles.flat();

    const ridgeVertices = vertices.filter(
      vertex => Math.abs(vertex[0] - 4) < 0.000001
    );

    expect(ridgeVertices.length).toBeGreaterThan(0);

    const expectedHeight = 3 + 4 * Math.tan(Math.PI / 6);

    expect(
      ridgeVertices.every(
        vertex => Math.abs(vertex[1] - expectedHeight) < 0.000001
      )
    ).toBe(true);
  });
});


describe("concave ridge preservation", () => {
  it("preserves the projected area of an L-shaped roof", () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 8, y: 3 },
      { x: 4, y: 3 },
      { x: 4, y: 7 },
      { x: 0, y: 7 }
    ];

    const triangles = buildAdaptivePitchedRoof(outline, {
      style: "gable",
      pitch: 30,
      eave: 3,
      direction: "x"
    });

    const projectedArea = triangles.reduce((sum, [a, b, c]) => {
      return sum + Math.abs(
        (b[0] - a[0]) * (c[2] - a[2]) -
        (b[2] - a[2]) * (c[0] - a[0])
      ) / 2;
    }, 0);

    // 8*3 + 4*4 = 40 square units.
    expect(projectedArea).toBeCloseTo(40, 5);

    for (const triangle of triangles) {
      const xs = triangle.map(vertex => vertex[0]);

      expect(
        Math.max(...xs) <= 4.000001 ||
        Math.min(...xs) >= 3.999999
      ).toBe(true);
    }
  });
});


describe("roof surface coverage regression", () => {
  const irregular = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 12, y: 2 },
    { x: 13, y: 5 },
    { x: 12, y: 8 },
    { x: 9, y: 10 },
    { x: 6, y: 10 },
    { x: 6, y: 6 },
    { x: 0, y: 6 }
  ];

  function polygonArea(points: typeof irregular): number {
    return Math.abs(points.reduce((sum, point, i) => {
      const next = points[(i + 1) % points.length];
      return sum + point.x * next.y - next.x * point.y;
    }, 0)) / 2;
  }

  function triangleArea(
    triangle: [
      [number, number, number],
      [number, number, number],
      [number, number, number]
    ]
  ): number {
    const [a, b, c] = triangle;

    return Math.abs(
      (b[0] - a[0]) * (c[2] - a[2]) -
      (b[2] - a[2]) * (c[0] - a[0])
    ) / 2;
  }

  for (const style of ["gable", "shed"] as const) {
    it(`${style} covers the complete irregular footprint`, () => {
      const triangles = buildAdaptivePitchedRoof(irregular, {
        style,
        pitch: 29,
        eave: 3,
        direction: "x"
      });

      const coveredArea = triangles.reduce(
        (sum, triangle) => sum + triangleArea(triangle),
        0
      );

      expect(triangles.length).toBeGreaterThan(0);
      expect(coveredArea).toBeCloseTo(polygonArea(irregular), 4);
    });
  }

  it("keeps gable ridge height within the expected range", () => {
    const triangles = buildAdaptivePitchedRoof(irregular, {
      style: "gable",
      pitch: 29,
      eave: 3,
      direction: "x"
    });

    const heights = triangles.flatMap(
      triangle => triangle.map(vertex => vertex[1])
    );

    const expectedMaximum =
      3 + (13 / 2) * Math.tan(29 * Math.PI / 180);

    expect(Math.max(...heights)).toBeLessThanOrEqual(
      expectedMaximum + 0.000001
    );
  });
});
