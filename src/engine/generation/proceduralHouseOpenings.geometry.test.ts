
function requireSpaces<T>(value: T[] | undefined): T[] {
  if (!value) {
    throw new Error("Generated plan is missing its room collection");
  }
  return value;
}

import { describe, it, expect } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator.constraintCandidate";

describe("Generated opening geometry", () => {
  for (const [tier, bedrooms, bathrooms] of [
    ["premium", 3, 2],
    ["deluxe", 4, 3],
    ["deluxe", 5, 4],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA maps openings to walls`, () => {
      const plan = generateProceduralHouse({
        tier, bedrooms, bathrooms, seed: 42,
      });

      const walls = new Map(plan.walls.map(w => [w.id, w]));
      const tolerance = 0.02;

      function touchesRoom(
        wall: typeof plan.walls[number],
        boundary: { x: number; y: number }[]
      ) {
        const points = boundary;
        return points.some((a, i) => {
          const b = points[(i + 1) % points.length];
          const vertical =
            Math.abs(wall.start.x - wall.end.x) < tolerance &&
            Math.abs(a.x - b.x) < tolerance &&
            Math.abs(wall.start.x - a.x) < tolerance;
          const horizontal =
            Math.abs(wall.start.y - wall.end.y) < tolerance &&
            Math.abs(a.y - b.y) < tolerance &&
            Math.abs(wall.start.y - a.y) < tolerance;

          if (!vertical && !horizontal) return false;

          const wallMin = vertical
            ? Math.min(wall.start.y, wall.end.y)
            : Math.min(wall.start.x, wall.end.x);
          const wallMax = vertical
            ? Math.max(wall.start.y, wall.end.y)
            : Math.max(wall.start.x, wall.end.x);
          const roomMin = vertical
            ? Math.min(a.y, b.y)
            : Math.min(a.x, b.x);
          const roomMax = vertical
            ? Math.max(a.y, b.y)
            : Math.max(a.x, b.x);

          return Math.min(wallMax, roomMax) -
            Math.max(wallMin, roomMin) > tolerance;
        });
      }

      const report = plan.openings.map(opening => {
        const wall = walls.get(opening.wallId);
        const rooms = wall
          ? requireSpaces(plan.spaces)
              .filter(s => touchesRoom(wall, s.boundary))
              .map(s => s.name)
          : [];

        return {
          type: opening.type,
          wallId: opening.wallId,
          rooms,
          exterior: rooms.length === 1,
          width: opening.width,
        };
      });

      const bedroomReport = requireSpaces(plan.spaces)
        .filter(s => /bedroom/i.test(s.name))
        .map(room => ({
          bedroom: room.name,
          doors: report.filter(o =>
            o.type === "door" && o.rooms.includes(room.name)
          ),
          exteriorWindows: report.filter(o =>
            o.type === "window" &&
            o.exterior &&
            o.rooms.includes(room.name)
          ),
        }));

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        openings: report,
        bedrooms: bedroomReport,
      }, null, 2));

      expect(report.every(o => o.rooms.length > 0)).toBe(true);
    });
  }
});
