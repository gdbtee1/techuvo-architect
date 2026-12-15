// TECHUVO_EXTERIOR_FOOTPRINT_V1
// Analyze building footprint candidates without inventing walls.

export type FootprintPoint = {
  x: number;
  y: number;
};

export type FootprintWall = {
  start: FootprintPoint;
  end: FootprintPoint;
  kind?: string;
  confidence: number;
};

export type FootprintRoom = {
  name: string;
  kind: string;
  boundary: FootprintPoint[];
  confidence: number;
};

export type FootprintSegment = {
  start: FootprintPoint;
  end: FootprintPoint;
  source: "detected-exterior-wall";
  confidence: number;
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

function distance(
  a: FootprintPoint,
  b: FootprintPoint
): number {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y
  );
}

export function analyzeExteriorFootprint(
  walls: FootprintWall[],
  rooms: FootprintRoom[],
  pixelsPerMeter: number
): {
  exteriorSegments: FootprintSegment[];
  indoorRoomCount: number;
  outdoorRoomCount: number;
  endpoints: FootprintPoint[];
  unresolvedEndpoints: FootprintPoint[];
  closed: boolean;
} {
  if (
    !Number.isFinite(pixelsPerMeter) ||
    pixelsPerMeter <= 0
  ) {
    throw new Error("Invalid blueprint calibration.");
  }

  const indoorRooms = rooms.filter(
    room =>
      room.confidence >= 0.75 &&
      !OUTDOOR_KINDS.has(room.kind.toLowerCase())
  );

  const outdoorRooms = rooms.filter(
    room =>
      OUTDOOR_KINDS.has(room.kind.toLowerCase())
  );

  const exteriorSegments = walls
    .filter(
      wall =>
        wall.kind?.toLowerCase() === "exterior" &&
        wall.confidence >= 0.65 &&
        distance(wall.start, wall.end) >= 10
    )
    .map(wall => ({
      start: { ...wall.start },
      end: { ...wall.end },
      source: "detected-exterior-wall" as const,
      confidence: wall.confidence,
    }));

  const endpoints = exteriorSegments.flatMap(
    segment => [segment.start, segment.end]
  );

  // A 0.2 m tolerance for matching perimeter endpoints.
  const tolerance = pixelsPerMeter * 0.2;

  const unresolvedEndpoints = endpoints.filter(
    (point, index) => {
      return !endpoints.some(
        (other, otherIndex) =>
          index !== otherIndex &&
          distance(point, other) <= tolerance
      );
    }
  );

  // A continuous perimeter requires every endpoint to connect.
  const closed =
    exteriorSegments.length >= 3 &&
    unresolvedEndpoints.length === 0;

  return {
    exteriorSegments,
    indoorRoomCount: indoorRooms.length,
    outdoorRoomCount: outdoorRooms.length,
    endpoints,
    unresolvedEndpoints,
    closed,
  };
}
