import { describe, expect, it } from "vitest";

import type {
  Polygon,
  StaircaseCandidate,
} from "./StaircaseFitEngine";

import {
  validateStaircaseConnection,
  type StaircaseConnectionContext,
} from "./StaircaseConnectionValidator";

function rect(
  x0: number,
  y0: number,
  x1: number,
  y1: number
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

const stair: StaircaseCandidate = {
  type: "straight",
  position: { x: 5, y: 3 },
  rotation: 0,
  width: 1,
  run: 4,
  riserCount: 16,
  riserHeight: 3 / 16,
  treadDepth: 4 / 15,
  feasible: true,
  reasons: [],
};

const building: StaircaseConnectionContext = {
  lowerFloor: rect(0, 0, 10, 12),
  upperFloor: rect(0, 0, 10, 12),
  upperOpenings: [
    rect(4.25, 3.8, 5.75, 7),
  ],
  lowerElevation: 0,
  upperElevation: 3,
  slabThickness: 0.22,
  landingDepth: 1,
  minimumHeadroom: 2.1,
};

describe("Techuvo floor-to-floor staircase connections", () => {
  it("accepts a properly connected straight flight", () => {
    const result = validateStaircaseConnection(
      stair, building
    );

    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("detects insufficient headroom", () => {
    const result = validateStaircaseConnection(
      stair,
      { ...building, upperOpenings: [] }
    );

    expect(result.issues).toContain(
      "HEADROOM_CONFLICT"
    );
  });

  it("detects a missing upper landing", () => {
    const result = validateStaircaseConnection(
      stair,
      {
        ...building,
        upperFloor: rect(0, 0, 10, 7.5),
      }
    );

    expect(result.issues).toContain(
      "UPPER_LANDING_MISSING"
    );
  });

  it("detects an opening through the landing", () => {
    const result = validateStaircaseConnection(
      stair,
      {
        ...building,
        upperOpenings: [
          rect(4.25, 3.8, 5.75, 8.2),
        ],
      }
    );

    expect(result.issues).toContain(
      "UPPER_LANDING_UNSUPPORTED"
    );
  });

  it("detects obstacles at the lower entrance", () => {
    const result = validateStaircaseConnection(
      stair,
      {
        ...building,
        lowerObstacles: [
          rect(4.7, 2.2, 5.3, 2.8),
        ],
      }
    );

    expect(result.issues).toContain(
      "LOWER_LANDING_OBSTRUCTED"
    );
  });

  it("supports another orientation and floor layout", () => {
    const rotated: StaircaseCandidate = {
      ...stair,
      position: { x: 8, y: 7 },
      rotation: Math.PI / 2,
    };

    const result = validateStaircaseConnection(
      rotated,
      {
        ...building,
        lowerFloor: rect(0, 0, 12, 12),
        upperFloor: rect(0, 0, 12, 12),
        upperOpenings: [
          rect(4, 6.25, 7.3, 7.75),
        ],
      }
    );

    expect(result.valid).toBe(true);
  });

  it("rejects mismatched floor elevations", () => {
    const result = validateStaircaseConnection(
      stair,
      {
        ...building,
        upperElevation: 4,
      }
    );

    expect(result.issues).toContain(
      "INVALID_GEOMETRY"
    );
  });

  it("does not assume curved flights are straight", () => {
    const result = validateStaircaseConnection(
      { ...stair, type: "curved" },
      building
    );

    expect(result.issues).toContain(
      "UNSUPPORTED_STAIR_TYPE"
    );
  });
});
