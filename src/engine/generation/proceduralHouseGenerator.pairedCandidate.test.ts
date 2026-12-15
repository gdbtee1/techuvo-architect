
function requireSpaces<T>(value: T[] | undefined): T[] {
  if (!value) {
    throw new Error("Generated plan is missing its room collection");
  }
  return value;
}

import { describe, it, expect } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator.pairedCandidate";

describe("Optimized house end-to-end generation", () => {
  for (const [bedrooms, bathrooms] of [
    [4, 3],
    [5, 4],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA`, () => {
      const plan = generateProceduralHouse({
        tier: "deluxe",
        bedrooms,
        bathrooms,
        squareFeet: bedrooms === 4 ? 3300 : 3600,
        seed: 42,
      });

      const rooms = plan.spaces;
      const doors = plan.openings.filter(o => o.type === "door");
      const windows = plan.openings.filter(o => o.type === "window");
      const gallery = requireSpaces(rooms).find(r => r.name === "Main Gallery");

      const secondary = requireSpaces(rooms).filter(r =>
        /^Bedroom [2-9]$/.test(r.name) ||
        /^Bathroom [2-9]$/.test(r.name)
      );

      const wallById = new Map(plan.walls.map(w => [w.id, w]));

      const doorGeometry = doors.map(door => {
        const wall = wallById.get(door.wallId);
        const length = wall
          ? Math.hypot(
              wall.end.x - wall.start.x,
              wall.end.y - wall.start.y
            )
          : 0;

        return {
          id: door.id,
          wallId: door.wallId,
          valid:
            !!wall &&
            door.offset - door.width / 2 >= -0.001 &&
            door.offset + door.width / 2 <= length + 0.001,
        };
      });

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        rooms: requireSpaces(rooms).length,
        walls: plan.walls.length,
        doors: doors.length,
        windows: windows.length,
        secondaryRooms: secondary.map(r => r.name),
        galleryPresent: !!gallery,
        invalidDoorGeometry:
          doorGeometry.filter(d => !d.valid),
        sceneObjects: plan.sceneObjects?.length ?? 0,
      }, null, 2));

      expect(gallery).toBeDefined();
      expect(secondary.length).toBe(
        bedrooms - 1 + bathrooms - 1
      );
      expect(doorGeometry.every(d => d.valid)).toBe(true);
      expect(doors.length).toBeGreaterThanOrEqual(
        secondary.length + 3
      );
    });
  }
});
