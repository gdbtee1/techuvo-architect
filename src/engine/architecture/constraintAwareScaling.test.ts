import { describe, expect, it } from "vitest";
import { calculateConstraintAwareScale } from "./constraintAwareScaling";
import { validateRoomDimensions } from "./roomDimensionStandards";

describe("Constraint-aware architectural scaling", () => {
  const rooms = [
    { name: "Primary Bedroom", w: 5, h: 5.2, zone: "private" },
    { name: "Bedroom 2", w: 5, h: 4.6, zone: "private" },
    { name: "Walk-in Closet", w: 2.5, h: 3, zone: "private" },
    { name: "Primary Ensuite", w: 2.5, h: 3, zone: "service" },
    { name: "Main Gallery", w: 1.8, h: 16, zone: "circulation" },
    { name: "Two-Car Garage", w: 6.6, h: 6.8, zone: "garage" },
  ];

  it("rejects undersized targets without shrinking rooms below minimums", () => {
    const result = calculateConstraintAwareScale(rooms, 700);

    expect(result.targetFeasible).toBe(false);
    expect(result.appliedScale).toBeGreaterThan(result.requestedScale);
    expect(result.violations).toHaveLength(0);

    for (const room of rooms) {
      const check = validateRoomDimensions(
        room.name,
        room.w * result.appliedScale,
        room.h * result.appliedScale
      );
      expect(check.valid).toBe(true);
    }

    console.log("UNDERSIZED TARGET:", JSON.stringify(result, null, 2));
  });

  it("accepts an 800 ft² request when the current fixture truly fits",()=>{
    const r=calculateConstraintAwareScale(rooms,800);
    expect(r.targetFeasible).toBe(true);
    expect(r.appliedScale).toBeCloseTo(r.requestedScale,6);
    expect(r.violations).toHaveLength(0);
  });
  it("switches feasibility exactly around the calculated minimum",()=>{
    const r=calculateConstraintAwareScale(rooms,3300);
    const minimum=r.achievableAreaSqFt*(r.minimumScale/r.appliedScale)**2;
    expect(calculateConstraintAwareScale(rooms,minimum*0.99).targetFeasible).toBe(false);
    expect(calculateConstraintAwareScale(rooms,minimum*1.01).targetFeasible).toBe(true);
  });
  it("accepts feasible floor-area targets", () => {
    const result = calculateConstraintAwareScale(rooms, 3300);

    expect(result.targetFeasible).toBe(true);
    expect(result.violations).toHaveLength(0);

    console.log("FEASIBLE TARGET:", JSON.stringify(result, null, 2));
  });

  it("rejects impossible room aspect ratios", () => {
    expect(() => calculateConstraintAwareScale([
      { name: "Bedroom 2", w: 1, h: 10, zone: "private" },
    ], 3000)).toThrow(/aspect ratio/);
  });
});
