import { describe, expect, it } from "vitest";
import type {
  ArchitecturalStaircase,
  ArchitecturalSpace,
  BuildingLevel,
  FloorPlan,
} from "../../types/architecture";
import { fitStraightStaircaseToPlan } from "./StaircasePlanFitter";

const rect = (x: number, y: number, width: number, depth: number) => [
  { x, y }, { x: x + width, y },
  { x: x + width, y: y + depth }, { x, y: y + depth },
];
const space = (name: string, x: number, y: number, w: number, d: number): ArchitecturalSpace => ({
  id: name, name, kind: "interior", boundary: rect(x, y, w, d),
  floor: { materialId: "marble-white", rotation: 0, scale: 1 },
  elevation: 0, visible: true,
});
const level = (id: string, index: number, elevation: number, x: number): BuildingLevel => ({
  id, name: id, index, elevation, height: 3.2,
  walls: [], openings: [], sceneObjects: [],
  spaces: [space(id, x, 0, 12, 12)], staircases: [],
});
const stair: ArchitecturalStaircase = {
  id: "s1", name: "Demo", type: "straight",
  position: { x: 6, y: 5 }, rotation: 0,
  sourceLevelId: "lower", destinationLevelId: "upper",
  width: 1.1, length: 4.2, stepCount: 18, totalRise: 3.2,
  landingDepth: 1.2, material: "oak", railingLeft: true,
  railingRight: true, visible: true,
};
const plan = (x = 0): FloorPlan => ({
  id: "p", name: "Generic", units: "meters",
  walls: [], openings: [], sceneObjects: [],
  levels: [level("lower", 0, 0, x), level("upper", 1, 3.2, x)],
  activeLevelId: "lower", createdAt: "2026-01-01", updatedAt: "2026-01-01",
});

describe("Fit to House bridge", () => {
  it("offers preliminary positions within an ordinary two-level building", () => {
    const report = fitStraightStaircaseToPlan(plan(), stair);
    expect(report.options.length).toBeGreaterThan(0);
    const first = report.options[0];
    expect(first.changes.totalRise).toBeCloseTo(3.2);
    expect(first.changes.position.x).toBeGreaterThan(0);
    expect(first.changes.position.x).toBeLessThan(12);
  });

  it("uses building coordinates instead of template-specific locations", () => {
    const shifted = { ...stair, position: { x: 106, y: 5 } };
    const report = fitStraightStaircaseToPlan(plan(100), shifted);
    expect(report.options.length).toBeGreaterThan(0);
    expect(report.options[0].changes.position.x).toBeGreaterThan(100);
  });

  it("refuses to invent a landing when upstairs has no floor surfaces", () => {
    const p = plan();
    p.levels![1].spaces = [];
    const report = fitStraightStaircaseToPlan(p, stair);
    expect(report.options).toHaveLength(0);
    expect(report.message).toMatch(/Both floors/);
  });

  it("does not offer straight geometry for curved stairs", () => {
    const report = fitStraightStaircaseToPlan(plan(), { ...stair, type: "curved" });
    expect(report.options).toHaveLength(0);
    expect(report.message).toMatch(/straight flights only/);
  });
});
