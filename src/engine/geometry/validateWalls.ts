import type { Wall } from "../../types/architecture";

export type WallGeometryIssue = {
  type:
    | "invalid-coordinate"
    | "zero-length"
    | "invalid-dimensions"
    | "duplicate-wall"
    | "collinear-overlap";
  wallIds: string[];
  message: string;
};

const EPSILON = 1e-6;

function cross(
  ax: number,
  ay: number,
  bx: number,
  by: number,
) {
  return ax * by - ay * bx;
}

function distance(
  ax: number,
  ay: number,
  bx: number,
  by: number,
) {
  return Math.hypot(bx - ax, by - ay);
}

function finitePoint(point: { x: number; y: number }) {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

function samePoint(
  a: { x: number; y: number },
  b: { x: number; y: number },
) {
  return distance(a.x, a.y, b.x, b.y) <= EPSILON;
}

function sameSegment(a: Wall, b: Wall) {
  return (
    (samePoint(a.start, b.start) && samePoint(a.end, b.end)) ||
    (samePoint(a.start, b.end) && samePoint(a.end, b.start))
  );
}

function collinearOverlap(a: Wall, b: Wall) {
  const ax = a.end.x - a.start.x;
  const ay = a.end.y - a.start.y;
  const bx = b.end.x - b.start.x;
  const by = b.end.y - b.start.y;

  const aLength = Math.hypot(ax, ay);
  const bLength = Math.hypot(bx, by);

  if (aLength <= EPSILON || bLength <= EPSILON) {
    return false;
  }

  // Both endpoints of B must lie on A's infinite line.
  const crossStart = cross(
    ax,
    ay,
    b.start.x - a.start.x,
    b.start.y - a.start.y,
  );
  const crossEnd = cross(
    ax,
    ay,
    b.end.x - a.start.x,
    b.end.y - a.start.y,
  );

  if (
    Math.abs(crossStart) > EPSILON * aLength ||
    Math.abs(crossEnd) > EPSILON * aLength
  ) {
    return false;
  }

  // Project B's endpoints onto A's unit direction.
  const ux = ax / aLength;
  const uy = ay / aLength;

  const bStart = (b.start.x - a.start.x) * ux +
    (b.start.y - a.start.y) * uy;
  const bEnd = (b.end.x - a.start.x) * ux +
    (b.end.y - a.start.y) * uy;

  const overlap = Math.min(
    aLength,
    Math.max(bStart, bEnd),
  ) - Math.max(
    0,
    Math.min(bStart, bEnd),
  );

  // A single shared endpoint is not an overlap.
  return overlap > EPSILON;
}

export function validateWalls(walls: Wall[]): WallGeometryIssue[] {
  const issues: WallGeometryIssue[] = [];

  for (const wall of walls) {
    if (!finitePoint(wall.start) || !finitePoint(wall.end)) {
      issues.push({
        type: "invalid-coordinate",
        wallIds: [wall.id],
        message: `Wall ${wall.id} has a non-finite coordinate.`,
      });
      continue;
    }

    if (distance(
      wall.start.x,
      wall.start.y,
      wall.end.x,
      wall.end.y,
    ) < 0.1) {
      issues.push({
        type: "zero-length",
        wallIds: [wall.id],
        message: `Wall ${wall.id} must be at least 0.1 meters long.`,
      });
    }

    if (
      !Number.isFinite(wall.thickness) ||
      !Number.isFinite(wall.height) ||
      wall.thickness <= 0 ||
      wall.height <= 0
    ) {
      issues.push({
        type: "invalid-dimensions",
        wallIds: [wall.id],
        message: `Wall ${wall.id} must have positive, finite thickness and height.`,
      });
    }
  }

  for (let i = 0; i < walls.length; i++) {
    const a = walls[i];

    if (
      !finitePoint(a.start) ||
      !finitePoint(a.end) ||
      distance(a.start.x, a.start.y, a.end.x, a.end.y) < 0.1
    ) {
      continue;
    }

    for (let j = i + 1; j < walls.length; j++) {
      const b = walls[j];

      if (
        !finitePoint(b.start) ||
        !finitePoint(b.end) ||
        distance(b.start.x, b.start.y, b.end.x, b.end.y) < 0.1
      ) {
        continue;
      }

      if (sameSegment(a, b)) {
        issues.push({
          type: "duplicate-wall",
          wallIds: [a.id, b.id],
          message: `Walls ${a.id} and ${b.id} occupy the same segment.`,
        });
      } else if (collinearOverlap(a, b)) {
        issues.push({
          type: "collinear-overlap",
          wallIds: [a.id, b.id],
          message: `Walls ${a.id} and ${b.id} overlap along the same line.`,
        });
      }
    }
  }

  return issues;
}
