
function requireSpaces<T>(value: T[] | undefined): T[] {
  if (!value) {
    throw new Error("Generated plan is missing its room collection");
  }
  return value;
}

import { describe, it } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator.pairedCandidate";

describe("Residential architectural measurements", () => {
  it("reports the 4BR/3BA Deluxe layout", () => {
    const plan = generateProceduralHouse({
      tier: "deluxe",
      bedrooms: 4,
      bathrooms: 3,
      squareFeet: 3300,
      seed: 42,
    });

    const rows = requireSpaces(plan.spaces).map(space => {
      const xs = space.boundary.map(p => p.x);
      const ys = space.boundary.map(p => p.y);
      const width = Math.max(...xs) - Math.min(...xs);
      const depth = Math.max(...ys) - Math.min(...ys);

      return {
        room: space.name,
        width_m: Number(width.toFixed(2)),
        depth_m: Number(depth.toFixed(2)),
        area_sqft: Number((width * depth * 10.7639104).toFixed(1)),
      };
    });

    console.table(rows);

    const garage = rows
      .filter(r => /garage/i.test(r.room))
      .reduce((sum, r) => sum + r.area_sqft, 0);

    const total = rows.reduce((sum, r) => sum + r.area_sqft, 0);
    const gallery = rows.find(r => r.room === "Main Gallery");

    console.log("CONDITIONED AREA SQFT:", (total - garage).toFixed(1));
    console.log("GARAGE AREA SQFT:", garage.toFixed(1));
    console.log("GALLERY AREA SQFT:", gallery?.area_sqft);
    console.log("GALLERY SHARE:", ((gallery?.area_sqft ?? 0) / (total - garage) * 100).toFixed(1) + "%");
    console.log("WALLS:", plan.walls.length);
    console.log("DOORS:", plan.openings.filter(o => o.type === "door").length);
  });
});
