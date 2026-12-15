import type { Point2D, Wall } from "../../types/architecture";
import { detectPlanarRooms } from "../geometry/planarRooms";
import { ShapeUtils, Vector2 } from "three";

export type FootprintRegion = {
  points: Point2D[];
  area: number;
};

export type AdaptiveFootprint = {
  regions: FootprintRegion[];
  totalArea: number;
  outlines: Point2D[][];
};

/**
 * Reconstructs enclosed planar regions from current wall geometry.
 *
 * Each region is a candidate occupied area. Adjacent regions may share
 * interior edges; downstream roof generation must dissolve those edges
 * before treating the result as a single exterior perimeter.
 */

const PRECISION = 1000;

function pointKey(p: Point2D): string {
  return `${Math.round(p.x * PRECISION)},${Math.round(p.y * PRECISION)}`;
}

function edgeKey(a: Point2D, b: Point2D): string {
  const x = pointKey(a);
  const y = pointKey(b);
  return x < y ? `${x}|${y}` : `${y}|${x}`;
}

/**
 * Dissolve shared room edges to recover exterior boundary loops.
 *
 * This operates on the split planar edges produced by detectPlanarRooms.
 * A shared interior edge occurs twice and is removed.
 */
export function exteriorOutlines(
  regions: FootprintRegion[]
): Point2D[][] {
  type Edge = { start: Point2D; end: Point2D };

  const edges = new Map<string, Edge[]>();

  for (const region of regions) {
    const points = region.points;

    for (let i = 0; i < points.length; i++) {
      const start = points[i];
      const end = points[(i + 1) % points.length];
      const key = edgeKey(start, end);

      const group = edges.get(key) ?? [];
      group.push({ start, end });
      edges.set(key, group);
    }
  }

  const boundary: Edge[] = [];

  for (const group of edges.values()) {
    if (group.length === 1) {
      boundary.push(group[0]);
    }
  }

  const outgoing = new Map<string, Edge[]>();

  for (const edge of boundary) {
    const key = pointKey(edge.start);
    const list = outgoing.get(key) ?? [];
    list.push(edge);
    outgoing.set(key, list);
  }

  const used = new Set<Edge>();
  const outlines: Point2D[][] = [];

  for (const initial of boundary) {
    if (used.has(initial)) continue;

    const outline: Point2D[] = [];
    let current: Edge | undefined = initial;
    const origin = pointKey(initial.start);
    let closed = false;

    for (let step = 0; step <= boundary.length; step++) {
      if (!current || used.has(current)) break;

      used.add(current);
      outline.push(current.start);

      const destination = pointKey(current.end);

      if (destination === origin) {
        closed = true;
        break;
      }

      const candidates: Edge[] = outgoing.get(destination) ?? [];
      current = candidates.find(edge => !used.has(edge));
    }

    if (closed && outline.length >= 3) {
      outlines.push(outline);
    }
  }

  return outlines;
}

export function buildAdaptiveFootprint(
  walls: Wall[]
): AdaptiveFootprint {
  const regions = detectPlanarRooms(walls)
    .filter(room =>
      room.area > 0.01 &&
      room.points.length >= 3 &&
      room.points.every(point =>
        Number.isFinite(point.x) &&
        Number.isFinite(point.y)
      )
    )
    .map(room => ({
      points: room.points,
      area: room.area
    }));

  return {
    regions,
    totalArea: regions.reduce(
      (sum, region) => sum + region.area,
      0
    ),
    outlines: exteriorOutlines(regions)
  };
}


export type FootprintTriangle = [
  Point2D,
  Point2D,
  Point2D
];

/**
 * Triangulate a validated simple polygon.
 *
 * This function does not resolve holes or self-intersections.
 * Those cases require explicit topology validation upstream.
 */
export function triangulateFootprint(
  outline: Point2D[]
): FootprintTriangle[] {
  if (outline.length < 3) return [];

  const contour = outline.map(
    point => new Vector2(point.x, point.y)
  );

  const indices = ShapeUtils.triangulateShape(contour, []);

  return indices.map(([a, b, c]) => [
    outline[a],
    outline[b],
    outline[c]
  ]);
}
