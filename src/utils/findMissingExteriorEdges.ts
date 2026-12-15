import type {
  FootprintPoint,
  FootprintRoom,
  FootprintWall,
} from "./analyzeExteriorFootprint";

export type MissingExteriorEdge = {
  start: FootprintPoint;
  end: FootprintPoint;
  room: string;
  lengthPx: number;
  status: "needs-review";
};

const OUTDOOR = new Set([
  "terrace", "patio", "pool",
  "balcony", "garden", "yard", "deck",
]);

function distance(
  a: FootprintPoint,
  b: FootprintPoint
) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointToSegmentDistance(
  p: FootprintPoint,
  a: FootprintPoint,
  b: FootprintPoint
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;

  if (lenSq < 0.0001) return distance(p, a);

  const t = Math.max(
    0,
    Math.min(
      1,
      ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq
    )
  );

  return distance(p, {
    x: a.x + t * dx,
    y: a.y + t * dy,
  });
}

export function findMissingExteriorEdges(
  rooms: FootprintRoom[],
  walls: FootprintWall[],
  tolerancePx = 18
): MissingExteriorEdge[] {
  const indoor = rooms.filter(
    room =>
      room.confidence >= 0.75 &&
      !OUTDOOR.has(room.kind.toLowerCase()) &&
      room.boundary.length >= 3
  );

  const exterior = walls.filter(
    wall =>
      wall.kind?.toLowerCase() === "exterior" &&
      wall.confidence >= 0.65
  );

  const candidates: MissingExteriorEdge[] = [];

  for (const room of indoor) {
    for (let i = 0; i < room.boundary.length; i++) {
      const start = room.boundary[i];
      const end =
        room.boundary[(i + 1) % room.boundary.length];

      const lengthPx = distance(start, end);
      if (lengthPx < 20) continue;

      const midpoint = {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      };

      const alreadyCovered = exterior.some(wall => {
        const d1 = pointToSegmentDistance(
          start, wall.start, wall.end
        );
        const d2 = pointToSegmentDistance(
          end, wall.start, wall.end
        );
        const dm = pointToSegmentDistance(
          midpoint, wall.start, wall.end
        );

        return Math.max(d1, d2, dm) <= tolerancePx;
      });

      if (!alreadyCovered) {
        candidates.push({
          start,
          end,
          room: room.name,
          lengthPx,
          status: "needs-review",
        });
      }
    }
  }

  return candidates;
}
