import { describe, expect, it } from "vitest";
import { generateStairPath } from "./stairPathEngine";
import { generateCurvedTreads } from "./curvedStairTreads";

function createGeometry() {
  const path = generateStairPath({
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

  return generateCurvedTreads(path, {
    center: { x: 0, z: 0 },
    innerRadius: 3.5,
    outerRadius: 4.5,
    startAngle: 0,
    endAngle: Math.PI,
    baseElevation: 0,
    thickness: 0.12,
  });
}

describe("curved staircase geometry", () => {
  it("generates one solid per riser", () => {
    expect(createGeometry()).toHaveLength(17);
  });

  it("produces finite vertices and valid triangle indices", () => {
    for (const tread of createGeometry()) {
      const vertexCount = tread.vertices.length / 3;

      expect(tread.vertices.length % 3).toBe(0);
      expect(tread.indices.length % 3).toBe(0);

      for (const value of tread.vertices) {
        expect(Number.isFinite(value)).toBe(true);
      }

      for (const index of tread.indices) {
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(vertexCount);
      }
    }
  });

  it("maintains consistent ascending tread elevations", () => {
    const treads = createGeometry();

    for (let i = 1; i < treads.length; i++) {
      expect(treads[i].topElevation)
        .toBeGreaterThan(treads[i - 1].topElevation);
    }

    expect(treads.at(-1)?.topElevation).toBeCloseTo(3);
  });

  it("has watertight, consistently oriented triangle edges", () => {
    for (const tread of createGeometry()) {
      const edges = new Map<string, {
        count: number;
        balance: number;
      }>();

      const indices = tread.indices;

      for (let i = 0; i < indices.length; i += 3) {
        const triangle = [
          indices[i],
          indices[i + 1],
          indices[i + 2],
        ];

        for (let j = 0; j < 3; j++) {
          const a = triangle[j];
          const b = triangle[(j + 1) % 3];

          const key = `${Math.min(a, b)}:${Math.max(a, b)}`;
          const entry = edges.get(key) ?? {
            count: 0,
            balance: 0,
          };

          entry.count++;
          entry.balance += a < b ? 1 : -1;

          edges.set(key, entry);
        }
      }

      for (const edge of edges.values()) {
        expect(edge.count).toBe(2);
        expect(edge.balance).toBe(0);
      }
    }
  });

  it("rejects invalid curved staircase dimensions", () => {
    const path = generateStairPath({
      curve: {
        type: "Line",
        start: { x: 0, y: 0 },
        end: { x: 0, y: 6 },
      },
      treadDepth: 0.28,
      totalRise: 3,
      targetRiserHeight: 0.18,
    });

    expect(() => generateCurvedTreads(path, {
      center: { x: 0, z: 0 },
      innerRadius: 4,
      outerRadius: 3,
      startAngle: 0,
      endAngle: Math.PI,
      baseElevation: 0,
      thickness: 0.12,
    })).toThrow();
  });
});
