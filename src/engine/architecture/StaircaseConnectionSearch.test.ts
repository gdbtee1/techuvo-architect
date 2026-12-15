
import { describe, expect, it } from "vitest";

import {
  generateStaircaseCandidates,
  type StaircaseConstraints,
} from "./StaircaseFitEngine";

import {
  evaluateConnectionAwareStaircases,
} from "./StaircaseCandidateEvaluator";

const region = {
  points: [
    { x: 0, y: 0 },
    { x: 12, y: 0 },
    { x: 12, y: 12 },
    { x: 0, y: 12 },
  ],
};

const constraints: StaircaseConstraints = {
  sourceElevation: 0,
  destinationElevation: 3.2,
  availableRegion: region,
  obstacles: [],
  minWidth: 1.1,
  preferredTreadDepth: 0.28,
  minRiserHeight: 0.15,
  maxRiserHeight: 0.20,
};

describe("connection-aware staircase search", () => {
  it("continues searching after early candidates fail", () => {
    let examined = 0;

    const candidates = generateStaircaseCandidates(
      constraints,
      () => {
        examined++;
        return examined > 150;
      }
    );

    expect(examined).toBeGreaterThan(150);
    expect(candidates.length).toBeGreaterThan(0);
  });

  it("never returns candidates rejected by the filter", () => {
    const candidates = generateStaircaseCandidates(
      constraints,
      candidate => candidate.position.x > 7
    );

    expect(candidates.length).toBeGreaterThan(0);

    expect(
      candidates.every(c => c.position.x > 7)
    ).toBe(true);
  });

  it("detects missing headroom across a full upper slab", () => {
    const report = evaluateConnectionAwareStaircases(
      constraints,
      {
        lowerFloor: region,
        upperFloor: region,
        upperOpenings: [],
        lowerElevation: 0,
        upperElevation: 3.2,
        slabThickness: 0.22,
        landingDepth: 1,
        minimumHeadroom: 2.1,
      }
    );

    expect(report.evaluatedCount).toBeGreaterThan(100);
    expect(report.accepted).toHaveLength(0);
    expect(report.rejectedCount).toBeGreaterThan(0);

    expect(
      report.rejectionCounts.HEADROOM_CONFLICT
    ).toBeGreaterThan(0);
  });

  it("does not claim that a sampled search is exhaustive", () => {
    const report = evaluateConnectionAwareStaircases(
      constraints,
      {
        lowerFloor: region,
        upperFloor: region,
        upperOpenings: [],
        lowerElevation: 0,
        upperElevation: 3.2,
        slabThickness: 0.22,
        landingDepth: 1,
        minimumHeadroom: 2.1,
      }
    );

    expect(report.searchMayBeIncomplete).toBe(true);
    expect(report.evaluatedCount).toBeLessThanOrEqual(3000);
  });
});
