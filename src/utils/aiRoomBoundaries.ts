// TECHUVO_ROOM_BOUNDARIES_V1
// Analyze AI room polygons without inventing walls.

export type BoundaryPoint = {
  x: number;
  y: number;
};

export type DetectedRoomBoundary = {
  name: string;
  kind: string;
  boundary: BoundaryPoint[];
  confidence: number;
};

export type RoomEdge = {
  start: BoundaryPoint;
  end: BoundaryPoint;
  rooms: string[];
  shared: boolean;
};

const OUTDOOR_KINDS = new Set([
  "terrace",
  "patio",
  "pool",
  "balcony",
  "garden",
  "yard",
  "deck",
]);

function pointKey(point: BoundaryPoint): string {
  return `${Math.round(point.x)},${Math.round(point.y)}`;
}

function edgeKey(
  start: BoundaryPoint,
  end: BoundaryPoint
): string {
  return [pointKey(start), pointKey(end)]
    .sort()
    .join("|");
}

export function analyzeRoomBoundaries(
  rooms: DetectedRoomBoundary[]
): {
  edges: RoomEdge[];
  outdoorRooms: DetectedRoomBoundary[];
  indoorRooms: DetectedRoomBoundary[];
} {
  const indoorRooms = rooms.filter(
    room =>
      room.confidence >= 0.75 &&
      !OUTDOOR_KINDS.has(room.kind.toLowerCase()) &&
      room.boundary.length >= 3
  );

  const outdoorRooms = rooms.filter(
    room => OUTDOOR_KINDS.has(room.kind.toLowerCase())
  );

  const edges = new Map<string, RoomEdge>();

  for (const room of indoorRooms) {
    for (let i = 0; i < room.boundary.length; i++) {
      const start = room.boundary[i];
      const end =
        room.boundary[(i + 1) % room.boundary.length];

      if (
        !Number.isFinite(start.x) ||
        !Number.isFinite(start.y) ||
        !Number.isFinite(end.x) ||
        !Number.isFinite(end.y)
      ) continue;

      if (
        Math.hypot(
          end.x - start.x,
          end.y - start.y
        ) < 5
      ) continue;

      const key = edgeKey(start, end);
      const existing = edges.get(key);

      if (existing) {
        if (!existing.rooms.includes(room.name)) {
          existing.rooms.push(room.name);
        }
        existing.shared = existing.rooms.length > 1;
      } else {
        edges.set(key, {
          start,
          end,
          rooms: [room.name],
          shared: false,
        });
      }
    }
  }

  return {
    edges: Array.from(edges.values()),
    indoorRooms,
    outdoorRooms,
  };
}
