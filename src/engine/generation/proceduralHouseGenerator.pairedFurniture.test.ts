
function requireSpaces<T>(value: T[] | undefined): T[] {
  if (!value) {
    throw new Error("Generated plan is missing its room collection");
  }
  return value;
}

import { describe, it, expect } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator.pairedCandidate";

describe("Optimized house essential furniture audit", () => {
  for (const [bedrooms, bathrooms] of [[4, 3], [5, 4]] as const) {
    it(`${bedrooms}BR/${bathrooms}BA`, () => {
      const plan = generateProceduralHouse({
        tier: "deluxe",
        bedrooms,
        bathrooms,
        squareFeet: bedrooms === 4 ? 3300 : 3600,
        seed: 42,
      });

      const objects = plan.sceneObjects ?? [];

      const results = requireSpaces(plan.spaces)
        .filter(s =>
          /bedroom|bathroom|ensuite/i.test(s.name)
        )
        .map(room => {
          const roomObjects = objects.filter(o =>
            o.id.startsWith(`furn-${room.id}-`)
          );

          const labels = roomObjects.map(o =>
            o.id.slice(`furn-${room.id}-`.length)
          );

          const required = /bedroom/i.test(room.name)
            ? ["bed"]
            : ["vanity", "toilet"];

          const missing = required.filter(label =>
            !labels.includes(label)
          );

          return {
            room: room.name,
            placed: labels,
            missing,
            complete: missing.length === 0,
          };
        });

      const incomplete = results.filter(r => !r.complete);

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        inspectedRooms: results.length,
        completeRooms: results.length - incomplete.length,
        incomplete,
        allRooms: results,
        fixtureClearanceAndPlumbing: "unverified",
      }, null, 2));

      expect(incomplete).toEqual([]);
    });
  }
});
