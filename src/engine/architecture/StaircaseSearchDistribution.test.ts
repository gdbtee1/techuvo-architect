
import { describe, expect, it } from "vitest";

import {
  generateStaircaseCandidates,
  type StaircaseConstraints,
  type Polygon,
} from "./StaircaseFitEngine";

const room: Polygon = {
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
  availableRegion: room,
  obstacles: [],
  minWidth: 1.1,
  preferredTreadDepth: 0.28,
  minRiserHeight: 0.15,
  maxRiserHeight: 0.20,
};

describe("distributed staircase search", () => {
  it("samples across the building", () => {
    const results =
      generateStaircaseCandidates(constraints);

    expect(results.length).toBeGreaterThan(0);

    const xs = results.map(s => s.position.x);
    const ys = results.map(s => s.position.y);

    expect(Math.max(...xs) - Math.min(...xs))
      .toBeGreaterThan(3);

    expect(Math.max(...ys) - Math.min(...ys))
      .toBeGreaterThan(3);
  });

  it("uses multiple orientations", () => {
    const results =
      generateStaircaseCandidates(constraints);

    expect(
      new Set(results.map(s => s.rotation)).size
    ).toBeGreaterThan(1);
  });

  it("is deterministic", () => {
    expect(
      generateStaircaseCandidates(constraints)
    ).toEqual(
      generateStaircaseCandidates(constraints)
    );
  });

  it("respects candidate limits", () => {
    expect(
      generateStaircaseCandidates(constraints).length
    ).toBeLessThanOrEqual(100);
  });

  it("rejects insufficient space", () => {
    const results = generateStaircaseCandidates({
      ...constraints,
      availableRegion: {
        points: [
          { x: 0, y: 0 },
          { x: 2, y: 0 },
          { x: 2, y: 2 },
          { x: 0, y: 2 },
        ],
      },
    });

    expect(results).toHaveLength(0);
  });
});
