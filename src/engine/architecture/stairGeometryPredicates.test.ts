
import { describe, expect, it } from "vitest";

import {
  pointInPolygon,
  segmentsIntersect,
  polygonsOverlap,
  footprintInsideRegion,
} from "./stairGeometryPredicates";

import {
  generateStaircaseCandidates,
  type Polygon,
} from "./StaircaseFitEngine";

function rect(
  x0: number, y0: number,
  x1: number, y1: number
): Polygon {
  return {
    points: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
  };
}

describe("Techuvo universal staircase geometry", () => {

  it("identifies interior and boundary points", () => {
    const room = rect(0, 0, 10, 8);

    expect(pointInPolygon({ x: 5, y: 4 }, room))
      .toBe(true);

    expect(pointInPolygon({ x: 0, y: 4 }, room))
      .toBe(false);

    expect(pointInPolygon(
      { x: 0, y: 4 }, room, true
    )).toBe(true);
  });

  it("detects crossing walls", () => {
    expect(segmentsIntersect(
      { x: 0, y: 0 },
      { x: 8, y: 8 },
      { x: 0, y: 8 },
      { x: 8, y: 0 }
    )).toBe(true);
  });

  it("detects collinear wall overlap", () => {
    expect(segmentsIntersect(
      { x: 0, y: 2 },
      { x: 8, y: 2 },
      { x: 3, y: 2 },
      { x: 6, y: 2 }
    )).toBe(true);
  });

  it("rejects touching obstacle boundaries", () => {
    expect(polygonsOverlap(
      rect(1, 1, 5, 5),
      rect(5, 2, 8, 4)
    )).toBe(true);
  });

  it("rejects a staircase crossing a concave notch", () => {
    const region: Polygon = {
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 7, y: 10 },
        { x: 7, y: 3 },
        { x: 3, y: 3 },
        { x: 3, y: 10 },
        { x: 0, y: 10 },
      ],
    };

    expect(footprintInsideRegion(
      rect(1, 7, 9, 9), region
    )).toBe(false);
  });

  it("accepts a footprint inside an irregular room", () => {
    const region: Polygon = {
      points: [
        { x: 0, y: 0 },
        { x: 8, y: 0 },
        { x: 10, y: 5 },
        { x: 7, y: 9 },
        { x: 0, y: 8 },
      ],
    };

    expect(footprintInsideRegion(
      rect(2, 2, 4, 5), region
    )).toBe(true);
  });

  it("generates candidates in an arbitrary room", () => {
    const candidates = generateStaircaseCandidates({
      sourceElevation: 0,
      destinationElevation: 3.2,
      availableRegion: rect(0, 0, 10, 8),
      obstacles: [],
      minWidth: 1.1,
      preferredTreadDepth: 0.28,
      minRiserHeight: 0.15,
      maxRiserHeight: 0.20,
    });

    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.length).toBeLessThanOrEqual(100);
    expect(candidates.every(c => c.feasible)).toBe(true);
  });

  it("rejects rooms too small for straight stairs", () => {
    const candidates = generateStaircaseCandidates({
      sourceElevation: 0,
      destinationElevation: 3.8,
      availableRegion: rect(0, 0, 2, 2),
      obstacles: [],
      minWidth: 1.2,
      preferredTreadDepth: 0.28,
      minRiserHeight: 0.15,
      maxRiserHeight: 0.19,
    });

    expect(candidates).toHaveLength(0);
  });

});
