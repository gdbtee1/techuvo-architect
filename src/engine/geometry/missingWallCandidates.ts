import type { Point2D, Wall } from "../../types/architecture";
import { analyzeWallConnectivity } from "./wallConnectivity";

// TECHUVO_MISSING_WALL_CANDIDATES_V1

export type MissingWallCandidate = {
  start: Point2D;
  end: Point2D;
  firstWallId: string;
  secondWallId: string;
  length: number;
  alignment: number;
  confidence: number;
};

function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function cross(a: Point2D, b: Point2D, c: Point2D) {
  return (
    (b.x - a.x) * (c.y - a.y) -
    (b.y - a.y) * (c.x - a.x)
  );
}

function intersects(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D
): boolean {
  const epsilon = 0.00001;

  const ab1 = cross(a, b, c);
  const ab2 = cross(a, b, d);
  const cd1 = cross(c, d, a);
  const cd2 = cross(c, d, b);

  // Endpoint touches and collinear overlaps are handled
  // separately rather than treated as strict crossings.
  return (
    ab1 * ab2 < -epsilon &&
    cd1 * cd2 < -epsilon
  );
}

function directionAlignment(
  candidateStart: Point2D,
  candidateEnd: Point2D,
  wall: Wall
): number {
  const ax = candidateEnd.x - candidateStart.x;
  const ay = candidateEnd.y - candidateStart.y;

  const bx = wall.end.x - wall.start.x;
  const by = wall.end.y - wall.start.y;

  const al = Math.hypot(ax, ay);
  const bl = Math.hypot(bx, by);

  if (al < 0.001 || bl < 0.001) return 0;

  return Math.abs((ax * bx + ay * by) / (al * bl));
}

export function findMissingWallCandidates(
  walls: Wall[],
  maxGap = 2.5
): MissingWallCandidate[] {
  const connectivity = analyzeWallConnectivity(
    walls,
    0.08,
    maxGap
  );

  const byId = new Map(walls.map(wall => [wall.id, wall]));

  const candidates: MissingWallCandidate[] = [];

  for (const gap of connectivity.candidateGaps) {
    const firstWall = byId.get(gap.first.wallId);
    const secondWall = byId.get(gap.second.wallId);

    if (!firstWall || !secondWall) continue;

    const start = gap.first.point;
    const end = gap.second.point;
    const length = distance(start, end);

    if (length < 0.1 || length > maxGap) continue;

    const firstAlignment = directionAlignment(
      start,
      end,
      firstWall
    );

    const secondAlignment = directionAlignment(
      start,
      end,
      secondWall
    );

    const alignment = Math.min(
      firstAlignment,
      secondAlignment
    );

    // Require both source walls to be approximately
    // collinear with the proposed missing segment.
    if (alignment < 0.92) continue;

    const crossesExistingWall = walls.some(wall => {
      if (
        wall.id === firstWall.id ||
        wall.id === secondWall.id
      ) return false;

      return intersects(
        start,
        end,
        wall.start,
        wall.end
      );
    });

    if (crossesExistingWall) continue;

    const confidence =
      alignment * Math.max(0, 1 - length / (maxGap * 2));

    candidates.push({
      start: { ...start },
      end: { ...end },
      firstWallId: firstWall.id,
      secondWallId: secondWall.id,
      length,
      alignment,
      confidence,
    });
  }

  return candidates.sort(
    (a, b) => b.confidence - a.confidence
  );
}
