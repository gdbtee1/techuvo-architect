
import type { Point, Polygon } from "./StaircaseFitEngine";

// TECHUVO UNIVERSAL GEOMETRY PREDICATES V2
// Strict boundary clearance: touching counts as a collision.

const EPS = 1e-8;

function cross(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.y - a.y)
       - (b.y - a.y) * (c.x - a.x);
}

function onSegment(p: Point, a: Point, b: Point): boolean {
  const length = Math.hypot(b.x - a.x, b.y - a.y);

  return (
    Math.abs(cross(a, b, p)) <= EPS * Math.max(1, length) &&
    p.x >= Math.min(a.x, b.x) - EPS &&
    p.x <= Math.max(a.x, b.x) + EPS &&
    p.y >= Math.min(a.y, b.y) - EPS &&
    p.y <= Math.max(a.y, b.y) + EPS
  );
}

function edges(p: Polygon): [Point, Point][] {
  return p.points.map((v, i) => [
    v,
    p.points[(i + 1) % p.points.length],
  ]);
}

export function pointInPolygon(
  point: Point,
  polygon: Polygon,
  includeBoundary = false
): boolean {
  if (polygon.points.length < 3) return false;

  let inside = false;
  const vertices = polygon.points;

  for (
    let i = 0, j = vertices.length - 1;
    i < vertices.length;
    j = i++
  ) {
    const a = vertices[j];
    const b = vertices[i];

    if (onSegment(point, a, b)) return includeBoundary;

    if (
      (a.y > point.y) !== (b.y > point.y) &&
      point.x < a.x +
        (b.x - a.x) *
        (point.y - a.y) / (b.y - a.y)
    ) {
      inside = !inside;
    }
  }

  return inside;
}

export function segmentsIntersect(
  a: Point,
  b: Point,
  c: Point,
  d: Point
): boolean {
  if (
    onSegment(a, c, d) ||
    onSegment(b, c, d) ||
    onSegment(c, a, b) ||
    onSegment(d, a, b)
  ) return true;

  const x = cross(a, b, c);
  const y = cross(a, b, d);
  const z = cross(c, d, a);
  const w = cross(c, d, b);

  return (
    ((x > EPS && y < -EPS) ||
     (x < -EPS && y > EPS)) &&
    ((z > EPS && w < -EPS) ||
     (z < -EPS && w > EPS))
  );
}

export function polygonsOverlap(
  a: Polygon,
  b: Polygon
): boolean {
  if (a.points.length < 3 || b.points.length < 3) {
    return false;
  }

  if (
    edges(a).some(([a1, a2]) =>
      edges(b).some(([b1, b2]) =>
        segmentsIntersect(a1, a2, b1, b2)
      )
    )
  ) return true;

  return (
    a.points.some(p => pointInPolygon(p, b, true)) ||
    b.points.some(p => pointInPolygon(p, a, true))
  );
}

export function footprintInsideRegion(
  footprint: Polygon,
  region: Polygon
): boolean {
  if (
    footprint.points.length < 3 ||
    region.points.length < 3
  ) return false;

  if (
    !footprint.points.every(p =>
      pointInPolygon(p, region)
    )
  ) return false;

  return !edges(footprint).some(([a, b]) =>
    edges(region).some(([c, d]) =>
      segmentsIntersect(a, b, c, d)
    )
  );
}
