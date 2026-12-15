import { describe, expect, it } from "vitest";

import {
  evaluateStaircaseCandidates,
} from "./StaircaseCandidateEvaluator";

import type {
  Polygon,
  StaircaseConstraints,
} from "./StaircaseFitEngine";

import type {
  StaircaseConnectionContext,
} from "./StaircaseConnectionValidator";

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

const region = rect(0, 0, 10, 10);

const footprint: StaircaseConstraints = {
  sourceElevation: 0,
  destinationElevation: 3,
  availableRegion: region,
  obstacles: [],
  minWidth: 1.2,
  preferredTreadDepth: 0.28,
  minRiserHeight: 0.15,
  maxRiserHeight: 0.20,
};

const connection: StaircaseConnectionContext = {
  lowerFloor: region,
  upperFloor: region,
  upperOpenings: [
    rect(0.2, 2.7, 9.8, 6),
  ],
  lowerElevation: 0,
  upperElevation: 3,
  slabThickness: 0.22,
  landingDepth: 1,
  minimumHeadroom: 2.1,
};

describe("Techuvo universal staircase evaluator", () => {
  it("evaluates generated candidates against both floors", () => {
    const report = evaluateStaircaseCandidates(
      footprint,
      connection
    );

    expect(report.evaluatedCount).toBeGreaterThan(0);

    expect(
      report.accepted.length + report.rejected.length
    ).toBe(report.evaluatedCount);
  });

  it("finds geometrically connected candidates", () => {
    const report = evaluateStaircaseCandidates(
      footprint,
      connection
    );

    expect(report.accepted.length).toBeGreaterThan(0);

    expect(
      report.accepted.every(item =>
        item.candidate.feasible &&
        item.connection.valid
      )
    ).toBe(true);
  });

  it("rejects stairs without upper-floor headroom", () => {
    const report = evaluateStaircaseCandidates(
      footprint,
      {
        ...connection,
        upperOpenings: [],
      }
    );

    expect(report.accepted).toHaveLength(0);

    expect(
      report.rejectionCounts.HEADROOM_CONFLICT
    ).toBeGreaterThan(0);
  });

  it("rejects candidates with blocked entrances", () => {
    const report = evaluateStaircaseCandidates(
      footprint,
      {
        ...connection,
        lowerObstacles: [
          rect(0, 0, 10, 10),
        ],
      }
    );

    expect(report.accepted).toHaveLength(0);

    expect(
      report.rejectionCounts.FLIGHT_OBSTRUCTED
    ).toBeGreaterThan(0);
  });

  it("does not mistake sampled rejection for proof of impossibility", () => {
    const report = evaluateStaircaseCandidates(
      footprint,
      {
        ...connection,
        upperOpenings: [],
      }
    );

    expect(report.evaluatedCount).toBeLessThanOrEqual(100);

    if (report.evaluatedCount === 100) {
      expect(report.sampleMayBeIncomplete).toBe(true);
    }
  });

  it("rejects mismatched floor elevations", () => {
    const report = evaluateStaircaseCandidates(
      footprint,
      {
        ...connection,
        upperElevation: 4,
      }
    );

    expect(report.accepted).toHaveLength(0);

    expect(
      report.rejectionCounts.INVALID_GEOMETRY
    ).toBeGreaterThan(0);
  });
});
