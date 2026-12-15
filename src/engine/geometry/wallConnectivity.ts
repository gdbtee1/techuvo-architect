import type { Point2D, Wall } from "../../types/architecture";

// TECHUVO_WALL_CONNECTIVITY_V1

export type WallEndpoint = {
  wallId: string;
  side: "start" | "end";
  point: Point2D;
};

export type WallGap = {
  first: WallEndpoint;
  second: WallEndpoint;
  distance: number;
};

export type WallConnectivityReport = {
  wallCount: number;
  endpointCount: number;
  connectedEndpointCount: number;
  danglingEndpoints: WallEndpoint[];
  candidateGaps: WallGap[];
};

function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function analyzeWallConnectivity(
  walls: Wall[],
  tolerance = 0.08,
  maxGap = 0.75
): WallConnectivityReport {
  const endpoints: WallEndpoint[] = walls.flatMap((wall) => [
    {
      wallId: wall.id,
      side: "start" as const,
      point: wall.start,
    },
    {
      wallId: wall.id,
      side: "end" as const,
      point: wall.end,
    },
  ]);

  const danglingEndpoints: WallEndpoint[] = [];
  let connectedEndpointCount = 0;

  for (const endpoint of endpoints) {
    const connected = endpoints.some(
      (other) =>
        other.wallId !== endpoint.wallId &&
        distance(endpoint.point, other.point) <= tolerance
    );

    if (connected) {
      connectedEndpointCount++;
    } else {
      danglingEndpoints.push(endpoint);
    }
  }

  const candidateGaps: WallGap[] = [];

  for (let i = 0; i < danglingEndpoints.length; i++) {
    for (let j = i + 1; j < danglingEndpoints.length; j++) {
      const first = danglingEndpoints[i];
      const second = danglingEndpoints[j];

      if (first.wallId === second.wallId) continue;

      const gap = distance(first.point, second.point);

      if (gap > tolerance && gap <= maxGap) {
        candidateGaps.push({
          first,
          second,
          distance: gap,
        });
      }
    }
  }

  candidateGaps.sort((a, b) => a.distance - b.distance);

  return {
    wallCount: walls.length,
    endpointCount: endpoints.length,
    connectedEndpointCount,
    danglingEndpoints,
    candidateGaps,
  };
}
