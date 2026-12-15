import type { Point2D, Wall } from "../../types/architecture";

// TECHUVO_WALL_TOPOLOGY_REPAIR_V1

type Projection = {
  point: Point2D;
  t: number;
  distance: number;
};

function projectPointToWall(
  point: Point2D,
  wall: Wall
): Projection | null {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared < 0.0001) return null;

  const t =
    ((point.x - wall.start.x) * dx +
      (point.y - wall.start.y) * dy) /
    lengthSquared;

  if (t <= 0.02 || t >= 0.98) return null;

  const projected = {
    x: wall.start.x + t * dx,
    y: wall.start.y + t * dy,
  };

  return {
    point: projected,
    t,
    distance: Math.hypot(
      point.x - projected.x,
      point.y - projected.y
    ),
  };
}


// TECHUVO_INTERSECTION_SPLITTING_V1
function splitCrossingWalls(input: Wall[]): Wall[] {
  const cuts = new Map<string, number[]>();

  for (let i = 0; i < input.length; i++) {
    const a = input[i];

    const ax = a.end.x - a.start.x;
    const ay = a.end.y - a.start.y;

    for (let j = i + 1; j < input.length; j++) {
      const b = input[j];

      const bx = b.end.x - b.start.x;
      const by = b.end.y - b.start.y;

      const denominator = ax * by - ay * bx;

      if (Math.abs(denominator) < 1e-8) continue;

      const dx = b.start.x - a.start.x;
      const dy = b.start.y - a.start.y;

      const t = (dx * by - dy * bx) / denominator;
      const u = (dx * ay - dy * ax) / denominator;

      // Only split where both walls genuinely intersect.
      if (t <= 0.001 || t >= 0.999) continue;
      if (u <= 0.001 || u >= 0.999) continue;

      cuts.set(a.id, [...(cuts.get(a.id) ?? []), t]);
      cuts.set(b.id, [...(cuts.get(b.id) ?? []), u]);
    }
  }

  return input.flatMap(wall => {
    const values = [
      0,
      ...(cuts.get(wall.id) ?? []),
      1,
    ].sort((a, b) => a - b);

    const unique = values.filter(
      (value, index) =>
        index === 0 || Math.abs(value - values[index - 1]) > 1e-5
    );

    const result: Wall[] = [];

    for (let i = 0; i < unique.length - 1; i++) {
      const startT = unique[i];
      const endT = unique[i + 1];

      const start = {
        x: wall.start.x + (wall.end.x - wall.start.x) * startT,
        y: wall.start.y + (wall.end.y - wall.start.y) * startT,
      };

      const end = {
        x: wall.start.x + (wall.end.x - wall.start.x) * endT,
        y: wall.start.y + (wall.end.y - wall.start.y) * endT,
      };

      if (Math.hypot(end.x - start.x, end.y - start.y) < 0.05) {
        continue;
      }

      result.push({
        ...wall,
        id: i === 0 ? wall.id : `${wall.id}-cross-${i}`,
        start,
        end,
      });
    }

    return result;
  });
}

export function repairWallTopology(
  inputWalls: Wall[],
  tolerance = 0.18
): Wall[] {
  const walls = inputWalls.map((wall) => ({
    ...wall,
    start: { ...wall.start },
    end: { ...wall.end },
  }));

  const splits = new Map<
    string,
    Array<{ t: number; point: Point2D }>
  >();

  for (const wall of walls) {
    for (const side of ["start", "end"] as const) {
      const endpoint = wall[side];

      let best:
        | {
            target: Wall;
            projection: Projection;
          }
        | undefined;

      for (const candidate of walls) {
        if (candidate.id === wall.id) continue;

        const projection = projectPointToWall(
          endpoint,
          candidate
        );

        if (!projection) continue;
        if (projection.distance > tolerance) continue;

        if (
          !best ||
          projection.distance < best.projection.distance
        ) {
          best = {
            target: candidate,
            projection,
          };
        }
      }

      if (!best) continue;

      // Move the dangling endpoint onto the receiving wall.
      wall[side] = { ...best.projection.point };

      const existing = splits.get(best.target.id) ?? [];

      existing.push({
        t: best.projection.t,
        point: best.projection.point,
      });

      splits.set(best.target.id, existing);
    }
  }

  const result: Wall[] = [];

  for (const wall of walls) {
    const wallSplits = splits.get(wall.id);

    if (!wallSplits?.length) {
      result.push(wall);
      continue;
    }

    const points = [
      { t: 0, point: wall.start },
      ...wallSplits,
      { t: 1, point: wall.end },
    ].sort((a, b) => a.t - b.t);

    for (let index = 0; index < points.length - 1; index++) {
      const start = points[index].point;
      const end = points[index + 1].point;

      const length = Math.hypot(
        end.x - start.x,
        end.y - start.y
      );

      if (length < 0.05) continue;

      result.push({
        ...wall,
        id: index === 0
          ? wall.id
          : `${wall.id}-split-${index}`,
        start: { ...start },
        end: { ...end },
      });
    }
  }

  return splitCrossingWalls(result);
}
