
function requireSpaces<T>(value: T[] | undefined): T[] {
  if (!value) {
    throw new Error("Generated plan is missing its room collection");
  }
  return value;
}

import { describe, expect, it } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator.constraintCandidate";

describe("Constraint-aware generated house audit", () => {
  for (const [tier, bedrooms, bathrooms] of [
    ["premium", 3, 2],
    ["deluxe", 4, 3],
    ["deluxe", 5, 4],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA has real doors and windows`, () => {
      const plan = generateProceduralHouse({
        tier,
        bedrooms,
        bathrooms,
        seed: 42,
      });

      const doors = plan.openings.filter(o => o.type === "door");
      const windows = plan.openings.filter(o => o.type === "window");
      const bedroomsFound = requireSpaces(plan.spaces).filter(s => /bedroom/i.test(s.name));

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        rooms: requireSpaces(plan.spaces).length,
        walls: plan.walls.length,
        doors: doors.length,
        windows: windows.length,
        bedroomNames: bedroomsFound.map(s => s.name),
        openings: plan.openings.map(o => ({
          type: o.type,
          wallId: o.wallId,
          width: o.width,
          offset: o.offset,
        })),
      }, null, 2));

      expect(bedroomsFound).toHaveLength(bedrooms);
      expect(doors.length).toBeGreaterThan(0);
      expect(windows.length).toBeGreaterThan(0);
    });
  }
});
