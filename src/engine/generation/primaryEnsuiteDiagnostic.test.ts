
function requireSpaces<T>(value: T[] | undefined): T[] {
  if (!value) {
    throw new Error("Generated plan is missing its room collection");
  }
  return value;
}

import { describe, it, expect } from "vitest";
import { generateProceduralHouse as baseline } from "./proceduralHouseGenerator.constraintCandidate";
import { generateProceduralHouse as optimized } from "./proceduralHouseGenerator.pairedCandidate";

describe("Primary ensuite furniture diagnostic", () => {
  for (const [label, generate] of [
    ["baseline", baseline],
    ["optimized", optimized],
  ] as const) {
    for (const bedrooms of [4, 5] as const) {
      it(`${label} ${bedrooms}BR`, () => {
        const plan = generate({
          tier: "deluxe",
          bedrooms,
          bathrooms: bedrooms - 1,
          squareFeet: bedrooms === 4 ? 3300 : 3600,
          seed: 42,
        });

        const room = requireSpaces(plan.spaces).find(
          s => s.name === "Primary Ensuite"
        );

        expect(room).toBeDefined();

        const xs = room!.boundary.map(p => p.x);
        const ys = room!.boundary.map(p => p.y);

        const furniture = (plan.sceneObjects ?? [])
          .filter(o => o.id.startsWith(`furn-${room!.id}-`))
          .map(o => ({
            label: o.id.slice(`furn-${room!.id}-`.length),
            assetId: o.assetId,
            position: o.position,
          }));

        const touchingDoors = plan.openings
          .filter(o => o.type === "door")
          .flatMap(o => {
            const wall = plan.walls.find(w => w.id === o.wallId);
            if (!wall) return [];

            const minX = Math.min(wall.start.x, wall.end.x);
            const maxX = Math.max(wall.start.x, wall.end.x);
            const minY = Math.min(wall.start.y, wall.end.y);
            const maxY = Math.max(wall.start.y, wall.end.y);

            const roomMinX = Math.min(...xs);
            const roomMaxX = Math.max(...xs);
            const roomMinY = Math.min(...ys);
            const roomMaxY = Math.max(...ys);
            const eps = 0.002;

            const vertical =
              Math.abs(wall.start.x - wall.end.x) < eps &&
              (Math.abs(minX - roomMinX) < eps ||
               Math.abs(minX - roomMaxX) < eps) &&
              maxY > roomMinY + eps &&
              minY < roomMaxY - eps;

            const horizontal =
              Math.abs(wall.start.y - wall.end.y) < eps &&
              (Math.abs(minY - roomMinY) < eps ||
               Math.abs(minY - roomMaxY) < eps) &&
              maxX > roomMinX + eps &&
              minX < roomMaxX - eps;

            return vertical || horizontal
              ? [{ id: o.id, width: o.width, wallId: o.wallId }]
              : [];
          });

        console.log(JSON.stringify({
          generator: label,
          configuration: `${bedrooms}BR/${bedrooms - 1}BA`,
          ensuite: {
            width: Math.max(...xs) - Math.min(...xs),
            depth: Math.max(...ys) - Math.min(...ys),
            boundary: room!.boundary,
          },
          furniture,
          touchingDoors,
          hasToilet: furniture.some(f => f.label === "toilet"),
        }, null, 2));

        expect(room).toBeDefined();
      });
    }
  }
});
