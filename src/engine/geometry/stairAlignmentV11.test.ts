import { describe, expect, it } from "vitest";
import type { ArchitecturalStaircase } from "../../types/architecture";
import { generateEditableStairGeometry } from "./editableStairAdapter";
import { getStaircaseOpeningRect } from "./stairOpeningGeometry";
import { getStraightStairTopBridgeV11, STAIR_OPENING_CLEARANCE_V11 } from "./stairTransitionGeometryV11";
const sample: ArchitecturalStaircase = {
  id: "s1", name: "Main stairs", type: "straight",
  position: { x: 9.5, y: 6.1 }, rotation: 0,
  sourceLevelId: "lower", destinationLevelId: "upper",
  width: 1.25, length: 5.4, totalRise: 3.85,
  stepCount: 21, landingDepth: 2.2, material: "oak",
  railingLeft: true, railingRight: true, visible: true,
};
describe("Stair-to-slab alignment V11", () => {
  it("centers actual treads on the stored stair placement", () => {
    const g = generateEditableStairGeometry(sample);
    expect(g.footprint.minZ).toBeCloseTo(sample.position.y - 2.7, 5);
    expect(g.footprint.maxZ).toBeCloseTo(sample.position.y + 2.7, 5);
    expect(g.exit.z).toBeCloseTo(8.8, 5);
  });
  it("cuts the slab around the actual rendered flight", () => {
    const g = generateEditableStairGeometry(sample);
    const o = getStaircaseOpeningRect(sample)!;
    expect(o.minZ).toBeCloseTo(g.footprint.minZ - STAIR_OPENING_CLEARANCE_V11, 5);
    expect(o.maxZ).toBeCloseTo(g.footprint.maxZ + STAIR_OPENING_CLEARANCE_V11, 5);
  });
  it("bridges the last tread to the supported upper floor", () => {
    const g = generateEditableStairGeometry(sample);
    const o = getStaircaseOpeningRect(sample)!;
    const bridge = getStraightStairTopBridgeV11(sample)!;
    expect(bridge.centerZ - bridge.depth / 2).toBeLessThan(g.exit.z);
    expect(bridge.endZ).toBeGreaterThan(o.maxZ);
    expect(bridge.topElevation).toBeCloseTo(sample.totalRise, 5);
  });
  it("keeps rotated openings over rotated steps", () => {
    const stair = { ...sample, rotation: 90 };
    const o = getStaircaseOpeningRect(stair)!;
    expect(o.maxX - o.minX).toBeCloseTo(stair.length + 0.3, 4);
    expect(o.maxZ - o.minZ).toBeCloseTo(stair.width + 0.3, 4);
  });
});
