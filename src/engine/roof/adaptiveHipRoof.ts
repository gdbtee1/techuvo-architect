import type { Point2D } from "../../types/architecture";
import { triangulateFootprint } from "./adaptiveFootprint";

export type HipVertex = [number, number, number];
export type HipTriangle = [HipVertex, HipVertex, HipVertex];

type Point = { x: number; y: number };
type Triangle2D = [Point, Point, Point];

export type AdaptiveHipOptions = {
  eave: number;
  pitch: number;
  subdivisions?: number;
};

function distanceToSegment(
  p: Point,
  a: Point,
  b: Point
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared < 1e-12) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      ((p.x - a.x) * dx + (p.y - a.y) * dy) /
        lengthSquared
    )
  );

  return Math.hypot(
    p.x - (a.x + t * dx),
    p.y - (a.y + t * dy)
  );
}

export function hipRoofHeight(
  point: Point,
  outline: Point2D[],
  options: AdaptiveHipOptions
): number {
  if (outline.length < 3) return options.eave;

  const slope = Math.tan(
    Math.max(0, Math.min(65, options.pitch)) *
      Math.PI / 180
  );

  let distance = Infinity;

  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];

    distance = Math.min(
      distance,
      distanceToSegment(point, a, b)
    );
  }

  return options.eave +
    (Number.isFinite(distance) ? distance * slope : 0);
}

function midpoint(a: Point, b: Point): Point {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2
  };
}

function subdivide(
  triangle: Triangle2D
): Triangle2D[] {
  const [a, b, c] = triangle;

  const ab = midpoint(a, b);
  const bc = midpoint(b, c);
  const ca = midpoint(c, a);

  return [
    [a, ab, ca],
    [ab, b, bc],
    [ca, bc, c],
    [ab, bc, ca]
  ];
}

/**
 * Approximate a hip roof over an arbitrary simple footprint.
 *
 * The surface rises from the exterior boundary toward its
 * medial axis. This supports concave and sampled curved
 * outlines without assuming a rectangular building.
 *
 * This is a faceted approximation, not a full straight-
 * skeleton solver. Footprints with holes or intersecting
 * boundaries require separate topology handling.
 */
export function buildAdaptiveHipRoof(
  outline: Point2D[],
  options: AdaptiveHipOptions
): HipTriangle[] {
  if (outline.length < 3) return [];

  const depth = Math.max(
    0,
    Math.min(5, Math.floor(options.subdivisions ?? 3))
  );

  let triangles: Triangle2D[] =
    triangulateFootprint(outline).map(
      ([a, b, c]) => [a, b, c]
    );

  for (let level = 0; level < depth; level++) {
    triangles = triangles.flatMap(subdivide);
  }

  return triangles.map(triangle =>
    triangle.map(point => [
      point.x,
      hipRoofHeight(point, outline, options),
      point.y
    ] as HipVertex) as HipTriangle
  );
}
