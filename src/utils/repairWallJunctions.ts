import type { Wall } from "../types/architecture";

type Point = { x: number; y: number };

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function projectPoint(
  point: Point,
  wall: Wall
): { point: Point; t: number; distance: number } {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared < 0.000001) {
    return {
      point: wall.start,
      t: 0,
      distance: distance(point, wall.start),
    };
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      (
        (point.x - wall.start.x) * dx +
        (point.y - wall.start.y) * dy
      ) / lengthSquared
    )
  );

  const projected = {
    x: wall.start.x + t * dx,
    y: wall.start.y + t * dy,
  };

  return {
    point: projected,
    t,
    distance: distance(point, projected),
  };
}

export function repairWallJunctions(
  walls: Wall[],
  tolerance = 0.22
): Wall[] {
  // TECHUVO_WALL_JUNCTION_REPAIR_V1
  // Extend nearby endpoints to existing wall segments.
  // This does not invent long missing walls.

  const repaired = walls.map(wall => ({
    ...wall,
    start: { ...wall.start },
    end: { ...wall.end },
  }));

  for (let i = 0; i < repaired.length; i++) {
    const wall = repaired[i];

    for (const endpoint of ["start", "end"] as const) {
      const original = wall[endpoint];

      let best:
        | { point: Point; distance: number }
        | undefined;

      for (let j = 0; j < repaired.length; j++) {
        if (i === j) continue;

        const candidate = repaired[j];
        const projection = projectPoint(
          original,
          candidate
        );

        if (
          projection.t <= 0.02 ||
          projection.t >= 0.98 ||
          projection.distance > tolerance
        ) continue;

        if (
          !best ||
          projection.distance < best.distance
        ) {
          best = {
            point: projection.point,
            distance: projection.distance,
          };
        }
      }

      if (best) {
        wall[endpoint] = { ...best.point };
      }
    }
  }

  return repaired.filter(
    wall => distance(wall.start, wall.end) >= 0.25
  );
}
