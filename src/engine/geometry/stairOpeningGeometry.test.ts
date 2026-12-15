
import { describe, expect, it } from "vitest";
import type {
  ArchitecturalStaircase,
  FloorPlan,
} from "../../types/architecture";
import {
  getStaircaseOpeningRect,
  editableOpeningsForLevel,
  subtractFloorRect,
} from "./stairOpeningGeometry";

const stair = {
  id: "test-curved",
  name: "Test curved",
  type: "curved",
  position: { x: 8, y: 10 },
  rotation: 35,
  sourceLevelId: "ground",
  destinationLevelId: "upper",
  width: 1,
  length: 7,
  totalRise: 3,
  stepCount: 18,
  landingDepth: 1,
  material: "oak",
  railingLeft: true,
  railingRight: true,
  visible: true,
  shape: {
    curveRadius: 4,
    sweepAngle: Math.PI / 2,
    clockwise: false,
  },
} as ArchitecturalStaircase;

describe("shared floor openings", () => {
  it("creates a curved opening", () => {
    const opening = getStaircaseOpeningRect(stair);
    expect(opening).not.toBeNull();
    expect(opening!.maxX).toBeGreaterThan(opening!.minX);
    expect(opening!.maxZ).toBeGreaterThan(opening!.minZ);
  });

  it("rejects invalid curved geometry", () => {
    expect(
      getStaircaseOpeningRect({ ...stair, width: 9 })
    ).toBeNull();
  });

  it("partitions floors around openings", () => {
    const pieces = subtractFloorRect(
      { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
      { minX: 3, maxX: 7, minZ: 3, maxZ: 7 }
    );

    const area = pieces.reduce(
      (sum, p) =>
        sum + (p.maxX - p.minX) * (p.maxZ - p.minZ),
      0
    );

    expect(area).toBeCloseTo(84);
  });

  it("targets the correct upper level", () => {
    const plan = {
      levels: [
        {
          id: "ground",
          elevation: 0,
          height: 3,
          staircases: [stair],
        },
        {
          id: "upper",
          elevation: 3,
          height: 3,
          staircases: [],
        },
      ],
    } as unknown as FloorPlan;

    expect(editableOpeningsForLevel(plan, "upper")).toHaveLength(1);
    expect(editableOpeningsForLevel(plan, "ground")).toHaveLength(0);
  });
});
