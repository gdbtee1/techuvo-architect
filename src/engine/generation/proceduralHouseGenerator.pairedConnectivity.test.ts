
function requireSpaces<T>(value: T[] | undefined): T[] {
  if (!value) {
    throw new Error("Generated plan is missing its room collection");
  }
  return value;
}

import { describe, it, expect } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator.pairedCandidate";

type Box = { x: number; y: number; w: number; h: number };

function bounds(points: { x: number; y: number }[]): Box {
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x, y,
    w: Math.max(...xs) - x,
    h: Math.max(...ys) - y,
  };
}

function touchesWall(
  room: Box,
  wall: { start: { x: number; y: number }; end: { x: number; y: number } },
  offset: number,
  width: number
): boolean {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.001) return false;

  const a = {
    x: wall.start.x + dx * (offset - width / 2) / length,
    y: wall.start.y + dy * (offset - width / 2) / length,
  };
  const b = {
    x: wall.start.x + dx * (offset + width / 2) / length,
    y: wall.start.y + dy * (offset + width / 2) / length,
  };

  const eps = 0.002;

  if (Math.abs(a.x - b.x) < eps) {
    return (
      (Math.abs(a.x - room.x) < eps ||
       Math.abs(a.x - (room.x + room.w)) < eps) &&
      Math.min(a.y, b.y) >= room.y - eps &&
      Math.max(a.y, b.y) <= room.y + room.h + eps
    );
  }

  if (Math.abs(a.y - b.y) < eps) {
    return (
      (Math.abs(a.y - room.y) < eps ||
       Math.abs(a.y - (room.y + room.h)) < eps) &&
      Math.min(a.x, b.x) >= room.x - eps &&
      Math.max(a.x, b.x) <= room.x + room.w + eps
    );
  }

  return false;
}

describe("Optimized house actual doorway connectivity", () => {
  for (const [bedrooms, bathrooms] of [[4, 3], [5, 4]] as const) {
    it(`${bedrooms}BR/${bathrooms}BA`, () => {
      const plan = generateProceduralHouse({
        tier: "deluxe",
        bedrooms,
        bathrooms,
        squareFeet: bedrooms === 4 ? 3300 : 3600,
        seed: 42,
      });

      const gallery = requireSpaces(plan.spaces).find(
        s => s.name === "Main Gallery"
      );
      expect(gallery).toBeDefined();

      const galleryBox = bounds(gallery!.boundary);
      const walls = new Map(plan.walls.map(w => [w.id, w]));

      const results = requireSpaces(plan.spaces)
        .filter(s =>
          /^Bedroom [2-9]$/.test(s.name) ||
          /^Bathroom [2-9]$/.test(s.name)
        )
        .map(room => {
          const roomBox = bounds(room.boundary);
          const connectingDoors = plan.openings
            .filter(o => o.type === "door")
            .filter(o => {
              const wall = walls.get(o.wallId);
              return !!wall &&
                touchesWall(roomBox, wall, o.offset, o.width) &&
                touchesWall(galleryBox, wall, o.offset, o.width);
            });

          return {
            room: room.name,
            galleryDoors: connectingDoors.map(d => d.id),
            connected: connectingDoors.length > 0,
          };
        });

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        results,
        allConnected: results.every(r => r.connected),
        doorSwingClearance: "unverified",
        physicalWalkthrough: "unverified",
      }, null, 2));

      expect(results.every(r => r.connected)).toBe(true);
    });
  }
});
