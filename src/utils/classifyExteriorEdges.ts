import type {
  FootprintPoint,
  FootprintRoom,
} from "./analyzeExteriorFootprint";

import type {
  MissingExteriorEdge,
} from "./findMissingExteriorEdges";

export type ClassifiedExteriorEdge =
  MissingExteriorEdge & {
    classification:
      | "likely-exterior"
      | "shared-interior"
      | "needs-review";
    adjacentRoom?: string;
    reason: string;
  };

const OUTDOOR = new Set([
  "terrace",
  "patio",
  "pool",
  "balcony",
  "garden",
  "yard",
  "deck",
]);

function distance(
  a: FootprintPoint,
  b: FootprintPoint
): number {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y
  );
}

function pointToSegmentDistance(
  p: FootprintPoint,
  a: FootprintPoint,
  b: FootprintPoint
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;

  if (lenSq < 0.000001) {
    return distance(p, a);
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      (
        (p.x - a.x) * dx +
        (p.y - a.y) * dy
      ) / lenSq
    )
  );

  return distance(p, {
    x: a.x + t * dx,
    y: a.y + t * dy,
  });
}

function matchesBoundary(
  start: FootprintPoint,
  end: FootprintPoint,
  room: FootprintRoom,
  tolerancePx: number
): boolean {
  const midpoint = {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2,
  };

  for (let i = 0; i < room.boundary.length; i++) {
    const a = room.boundary[i];
    const b =
      room.boundary[(i + 1) % room.boundary.length];

    const d1 = pointToSegmentDistance(
      start, a, b
    );

    const d2 = pointToSegmentDistance(
      end, a, b
    );

    const dm = pointToSegmentDistance(
      midpoint, a, b
    );

    if (
      Math.max(d1, d2, dm) <= tolerancePx
    ) {
      return true;
    }
  }

  return false;
}

export function classifyExteriorEdges(
  candidates: MissingExteriorEdge[],
  rooms: FootprintRoom[],
  imageWidth: number,
  imageHeight: number,
  tolerancePx = 18
): ClassifiedExteriorEdge[] {
  const indoor = rooms.filter(
    room =>
      room.confidence >= 0.75 &&
      !OUTDOOR.has(room.kind.toLowerCase())
  );

  const outdoor = rooms.filter(
    room =>
      room.confidence >= 0.75 &&
      OUTDOOR.has(room.kind.toLowerCase())
  );

  return candidates.map(candidate => {
    const adjacentIndoor = indoor.find(
      room =>
        room.name !== candidate.room &&
        matchesBoundary(
          candidate.start,
          candidate.end,
          room,
          tolerancePx
        )
    );

    if (adjacentIndoor) {
      return {
        ...candidate,
        classification: "shared-interior",
        adjacentRoom: adjacentIndoor.name,
        reason: "Boundary also belongs to another indoor room.",
      };
    }

    const adjacentOutdoor = outdoor.find(
      room =>
        matchesBoundary(
          candidate.start,
          candidate.end,
          room,
          tolerancePx
        )
    );

    if (adjacentOutdoor) {
      return {
        ...candidate,
        classification: "likely-exterior",
        adjacentRoom: adjacentOutdoor.name,
        reason: "Boundary borders a detected outdoor space.",
      };
    }

    const nearImageEdge = [
      candidate.start,
      candidate.end,
    ].some(point =>
      point.x <= tolerancePx ||
      point.y <= tolerancePx ||
      point.x >= imageWidth - tolerancePx ||
      point.y >= imageHeight - tolerancePx
    );

    if (nearImageEdge) {
      return {
        ...candidate,
        classification: "needs-review",
        reason: "Near image boundary; building edge is unverified.",
      };
    }

    return {
      ...candidate,
      classification: "needs-review",
      reason: "No reliable adjacent-space evidence.",
    };
  });
}
