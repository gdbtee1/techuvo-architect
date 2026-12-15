import {
  footprintInsideRegion,
  polygonsOverlap,
} from "./stairGeometryPredicates";

// TECHUVO UNIVERSAL STAIRCASE FIT ENGINE V1
// Building-independent footprint candidate generator.
// Does not yet certify landings, headroom, or building codes.

export interface Point {
  x: number;
  y: number;
}

export interface Polygon {
  points: Point[];
}

export type StaircaseKind =
  | "straight"
  | "l-shaped"
  | "u-shaped"
  | "curved"
  | "spiral"
  | "bifurcated"
  | "custom";

export interface StaircaseConstraints {
  sourceElevation: number;
  destinationElevation: number;
  availableRegion: Polygon;
  obstacles: Polygon[];
  minWidth: number;
  preferredTreadDepth: number;
  minRiserHeight: number;
  maxRiserHeight: number;
}

export interface StaircaseCandidate {
  type: StaircaseKind;
  position: Point;
  rotation: number;
  width: number;
  run: number;
  riserCount: number;
  riserHeight: number;
  treadDepth: number;
  feasible: boolean;
  reasons: string[];
}

function rectangle(
  position: Point,
  width: number,
  length: number,
  rotation: number
): Polygon {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);

  const transform = (x: number, y: number): Point => ({
    x: position.x + x * c - y * s,
    y: position.y + x * s + y * c,
  });

  return {
    points: [
      transform(-width / 2, 0),
      transform(width / 2, 0),
      transform(width / 2, length),
      transform(-width / 2, length),
    ],
  };
}

function fits(
  footprint: Polygon,
  region: Polygon,
  obstacles: Polygon[]
): boolean {
  return (
    footprintInsideRegion(footprint, region) &&
    !obstacles.some(o => polygonsOverlap(footprint, o))
  );
}

export function generateStaircaseCandidates(
  constraints: StaircaseConstraints,
  acceptCandidate?: (candidate: StaircaseCandidate) => boolean
): StaircaseCandidate[] {
  const {
    sourceElevation,
    destinationElevation,
    availableRegion,
    obstacles,
    minWidth,
    preferredTreadDepth,
    minRiserHeight,
    maxRiserHeight,
  } = constraints;

  const rise = destinationElevation - sourceElevation;

  const numeric = [
    sourceElevation,
    destinationElevation,
    minWidth,
    preferredTreadDepth,
    minRiserHeight,
    maxRiserHeight,
  ];

  const validPolygon = (polygon: Polygon) =>
    polygon.points.length >= 3 &&
    polygon.points.every(p =>
      Number.isFinite(p.x) && Number.isFinite(p.y)
    );

  if (
    !numeric.every(Number.isFinite) ||
    rise <= 0 ||
    minWidth <= 0 ||
    preferredTreadDepth <= 0 ||
    minRiserHeight <= 0 ||
    maxRiserHeight < minRiserHeight ||
    !validPolygon(availableRegion) ||
    !obstacles.every(validPolygon)
  ) {
    throw new Error("INVALID_STAIRCASE_CONSTRAINTS");
  }

  const minCount = Math.ceil(rise / maxRiserHeight);
  const maxCount = Math.floor(rise / minRiserHeight);

  if (minCount > maxCount) return [];

  const xs = availableRegion.points.map(p => p.x);
  const ys = availableRegion.points.map(p => p.y);

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);


  // TECHUVO_DISTRIBUTED_STAIRCASE_SEARCH_V2
  // Deterministic, bounded sampling across the building.

  function halton(index: number, base: number): number {
    let result = 0;
    let fraction = 1 / base;
    let n = index;

    while (n > 0) {
      result += fraction * (n % base);
      n = Math.floor(n / base);
      fraction /= base;
    }

    return result;
  }

  function priority(
    x: number,
    y: number,
    count: number,
    orientation: number
  ): number {
    let hash = 2166136261;

    for (const value of [
      Math.round(x * 1000),
      Math.round(y * 1000),
      count,
      orientation,
    ]) {
      hash = Math.imul(
        hash ^ value, 16777619
      ) >>> 0;
    }

    return hash;
  }

  const MAX_CANDIDATES = 100;
  const MAX_EVALUATIONS = 120000;

  const combinations =
    (maxCount - minCount + 1) * 4;

  const samplesPerCombination = Math.max(
    1,
    Math.min(
      2500,
      Math.floor(
        MAX_EVALUATIONS / Math.max(1, combinations)
      )
    )
  );

  const scored: Array<{
    score: number;
    candidate: StaircaseCandidate;
  }> = [];

  const rotations = [
    0,
    Math.PI / 2,
    Math.PI,
    3 * Math.PI / 2,
  ];

  let evaluations = 0;

  search:
  for (
    let count = minCount;
    count <= maxCount;
    count++
  ) {
    const riserHeight = rise / count;
    const run =
      (count - 1) * preferredTreadDepth;

    for (
      let direction = 0;
      direction < rotations.length;
      direction++
    ) {
      const rotation = rotations[direction];

      for (
        let index = 0;
        index < samplesPerCombination;
        index++
      ) {
        if (evaluations >= MAX_EVALUATIONS) {
          break search;
        }

        evaluations++;

        const fx = index === 0
          ? 0.5
          : halton(index, 2);

        const fy = index === 0
          ? 0.5
          : halton(index, 3);

        const position: Point = {
          x: minX + (maxX - minX) * fx,
          y: minY + (maxY - minY) * fy,
        };

        const footprint = rectangle(
          position,
          minWidth,
          run,
          rotation
        );

        if (!fits(
          footprint,
          availableRegion,
          obstacles
        )) continue;

        const candidate: StaircaseCandidate = {
          type: "straight",
          position,
          rotation,
          width: minWidth,
          run,
          riserCount: count,
          riserHeight,
          treadDepth: preferredTreadDepth,
          feasible: true,
          reasons: [],
        };

        // TECHUVO_CONNECTION_AWARE_SEARCH_V1
        // Screen connection feasibility before selecting
        // the final 100 staircase candidates.
        if (acceptCandidate && !acceptCandidate(candidate)) {
          continue;
        }

        const score = priority(
          position.x,
          position.y,
          count,
          direction
        );

        if (scored.length < MAX_CANDIDATES) {
          scored.push({ score, candidate });
          continue;
        }

        let lowest = 0;

        for (let i = 1; i < scored.length; i++) {
          if (scored[i].score < scored[lowest].score) {
            lowest = i;
          }
        }

        if (score > scored[lowest].score) {
          scored[lowest] = { score, candidate };
        }
      }
    }
  }

  scored.sort((a, b) =>
    b.score - a.score ||
    a.candidate.position.x - b.candidate.position.x ||
    a.candidate.position.y - b.candidate.position.y
  );

  return scored.map(item => item.candidate);
}
