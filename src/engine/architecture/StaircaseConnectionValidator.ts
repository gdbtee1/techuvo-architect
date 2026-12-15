// TECHUVO STAIRCASE CONNECTION VALIDATOR V1
// Generic floor-to-floor geometric screening.
// Not a structural or building-code certification.

import type {
  Point,
  Polygon,
  StaircaseCandidate,
} from "./StaircaseFitEngine";

import {
  footprintInsideRegion,
  pointInPolygon,
  polygonsOverlap,
} from "./stairGeometryPredicates";

export interface StaircaseConnectionContext {
  lowerFloor: Polygon;
  upperFloor: Polygon;
  upperOpenings: Polygon[];
  lowerObstacles?: Polygon[];
  upperObstacles?: Polygon[];

  lowerElevation: number;
  upperElevation: number;
  slabThickness: number;
  landingDepth: number;
  minimumHeadroom: number;
}

export type StaircaseConnectionIssue =
  | "INVALID_GEOMETRY"
  | "UNSUPPORTED_STAIR_TYPE"
  | "FLIGHT_OUTSIDE_LOWER_FLOOR"
  | "FLIGHT_OBSTRUCTED"
  | "LOWER_LANDING_MISSING"
  | "LOWER_LANDING_OBSTRUCTED"
  | "UPPER_LANDING_MISSING"
  | "UPPER_LANDING_OBSTRUCTED"
  | "UPPER_LANDING_UNSUPPORTED"
  | "HEADROOM_CONFLICT";

export interface StaircaseConnectionResult {
  valid: boolean;
  issues: StaircaseConnectionIssue[];
  flight: Polygon;
  lowerLanding: Polygon;
  upperLanding: Polygon;
  minimumObservedHeadroom: number | null;
}

function pointAt(
  stair: StaircaseCandidate,
  distance: number,
  lateral = 0
): Point {
  const c = Math.cos(stair.rotation);
  const s = Math.sin(stair.rotation);

  return {
    x: stair.position.x + lateral * c - distance * s,
    y: stair.position.y + lateral * s + distance * c,
  };
}

function footprint(
  stair: StaircaseCandidate,
  start: number,
  end: number
): Polygon {
  const half = stair.width / 2;

  return {
    points: [
      pointAt(stair, start, -half),
      pointAt(stair, start, half),
      pointAt(stair, end, half),
      pointAt(stair, end, -half),
    ],
  };
}

function validPolygon(p: Polygon): boolean {
  return (
    p.points.length >= 3 &&
    p.points.every(v =>
      Number.isFinite(v.x) && Number.isFinite(v.y)
    )
  );
}

export function validateStaircaseConnection(
  stair: StaircaseCandidate,
  context: StaircaseConnectionContext
): StaircaseConnectionResult {
  const issues: StaircaseConnectionIssue[] = [];

  const result: StaircaseConnectionResult = {
    valid: false,
    issues,
    flight: { points: [] },
    lowerLanding: { points: [] },
    upperLanding: { points: [] },
    minimumObservedHeadroom: null,
  };

  const {
    lowerFloor,
    upperFloor,
    upperOpenings,
    lowerElevation,
    upperElevation,
    slabThickness,
    landingDepth,
    minimumHeadroom,
  } = context;

  const lowerObstacles = context.lowerObstacles ?? [];
  const upperObstacles = context.upperObstacles ?? [];

  const rise = upperElevation - lowerElevation;

  const numbers = [
    stair.position.x,
    stair.position.y,
    stair.rotation,
    stair.width,
    stair.run,
    stair.riserCount,
    stair.riserHeight,
    stair.treadDepth,
    lowerElevation,
    upperElevation,
    slabThickness,
    landingDepth,
    minimumHeadroom,
  ];

  if (
    !numbers.every(Number.isFinite) ||
    !validPolygon(lowerFloor) ||
    !validPolygon(upperFloor) ||
    !upperOpenings.every(validPolygon) ||
    !lowerObstacles.every(validPolygon) ||
    !upperObstacles.every(validPolygon) ||
    rise <= 0 ||
    stair.width <= 0 ||
    stair.run <= 0 ||
    stair.treadDepth <= 0 ||
    stair.riserHeight <= 0 ||
    !Number.isInteger(stair.riserCount) ||
    stair.riserCount < 2 ||
    stair.riserCount > 1000 ||
    slabThickness < 0 ||
    slabThickness >= rise ||
    landingDepth <= 0 ||
    minimumHeadroom <= 0 ||
    Math.abs(
      stair.riserCount * stair.riserHeight - rise
    ) > 0.01 ||
    Math.abs(
      (stair.riserCount - 1) *
      stair.treadDepth - stair.run
    ) > 0.01
  ) {
    issues.push("INVALID_GEOMETRY");
    return result;
  }

  // Curved and branched stairs require their own path
  // geometry. Never validate them as straight flights.
  if (stair.type !== "straight") {
    issues.push("UNSUPPORTED_STAIR_TYPE");
    return result;
  }

  const flight = footprint(stair, 0, stair.run);

  const lowerLanding = footprint(
    stair,
    -landingDepth,
    0
  );

  const upperLanding = footprint(
    stair,
    stair.run,
    stair.run + landingDepth
  );

  result.flight = flight;
  result.lowerLanding = lowerLanding;
  result.upperLanding = upperLanding;

  if (!footprintInsideRegion(flight, lowerFloor)) {
    issues.push("FLIGHT_OUTSIDE_LOWER_FLOOR");
  }

  if (
    lowerObstacles.some(o =>
      polygonsOverlap(o, flight)
    )
  ) {
    issues.push("FLIGHT_OBSTRUCTED");
  }

  if (
    !footprintInsideRegion(
      lowerLanding,
      lowerFloor
    )
  ) {
    issues.push("LOWER_LANDING_MISSING");
  }

  if (
    lowerObstacles.some(o =>
      polygonsOverlap(o, lowerLanding)
    )
  ) {
    issues.push("LOWER_LANDING_OBSTRUCTED");
  }

  if (
    !footprintInsideRegion(
      upperLanding,
      upperFloor
    )
  ) {
    issues.push("UPPER_LANDING_MISSING");
  }

  if (
    upperObstacles.some(o =>
      polygonsOverlap(o, upperLanding)
    )
  ) {
    issues.push("UPPER_LANDING_OBSTRUCTED");
  }

  // Preliminary landing-support sampling.
  // A production implementation must check complete
  // polygon coverage, not only sample locations.
  let unsupported = false;

  for (const along of [0.2, 0.5, 0.8]) {
    for (const across of [-0.4, 0, 0.4]) {
      const p = pointAt(
        stair,
        stair.run + landingDepth * along,
        stair.width * across
      );

      if (
        upperOpenings.some(o =>
          pointInPolygon(p, o, false)
        )
      ) {
        unsupported = true;
      }
    }
  }

  if (unsupported) {
    issues.push("UPPER_LANDING_UNSUPPORTED");
  }

  // Sample the walking surface of every tread.
  // Headroom is measured below the upper slab,
  // unless the walking point lies inside an opening.
  const underside = upperElevation - slabThickness;

  let minimumObserved = Infinity;
  let headroomConflict = false;

  const treadCount = stair.riserCount - 1;

  for (let i = 0; i < treadCount; i++) {
    const elevation =
      lowerElevation + (i + 1) * stair.riserHeight;

    for (const fraction of [0.15, 0.5, 0.85]) {
      const distance =
        (i + fraction) * stair.treadDepth;

      for (const across of [-0.35, 0, 0.35]) {
        const p = pointAt(
          stair,
          distance,
          stair.width * across
        );

        const underSlab = pointInPolygon(
          p, upperFloor, true
        );

        const inOpening = upperOpenings.some(o =>
          pointInPolygon(p, o, false)
        );

        if (!underSlab || inOpening) continue;

        const clearance = underside - elevation;

        minimumObserved = Math.min(
          minimumObserved,
          clearance
        );

        if (clearance < minimumHeadroom) {
          headroomConflict = true;
        }
      }
    }
  }

  if (Number.isFinite(minimumObserved)) {
    result.minimumObservedHeadroom =
      minimumObserved;
  }

  if (headroomConflict) {
    issues.push("HEADROOM_CONFLICT");
  }

  result.valid = issues.length === 0;

  return result;
}
