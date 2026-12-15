import type { Point2D } from "../../types/architecture";
import { triangulateFootprint } from "./adaptiveFootprint";

export type AdaptiveRoofStyle = "gable" | "shed";

export type AdaptiveRoofOptions = {
  style: AdaptiveRoofStyle;
  pitch: number;
  eave: number;
  direction: "x" | "z";
};

export type RoofTriangle = [
  [number, number, number],
  [number, number, number],
  [number, number, number]
];

function axisValue(p: Point2D, axis: "x" | "z"): number {
  return axis === "x" ? p.x : p.y;
}

function clipTriangle(
  polygon: Point2D[],
  axis: "x" | "z",
  ridge: number,
  lower: boolean
): Point2D[] {
  const result: Point2D[] = [];
  const epsilon = 1e-8;

  const inside = (p: Point2D) =>
    lower
      ? axisValue(p, axis) <= ridge + epsilon
      : axisValue(p, axis) >= ridge - epsilon;

  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];

    const ai = inside(a);
    const bi = inside(b);

    if (ai) result.push(a);

    if (ai !== bi) {
      const av = axisValue(a, axis);
      const bv = axisValue(b, axis);
      const t = (ridge - av) / (bv - av);

      result.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t
      });
    }
  }

  return result;
}

export function buildAdaptivePitchedRoof(
  outline: Point2D[],
  options: AdaptiveRoofOptions
): RoofTriangle[] {
  if (outline.length < 3) return [];

  const axis = options.direction;
  const values = outline.map(p => axisValue(p, axis));

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;

  if (span <= 0.001) return [];

  const slope = Math.tan(
    Math.max(0, Math.min(65, options.pitch)) * Math.PI / 180
  );

  const ridge = (min + max) / 2;

  const height = (p: Point2D): number => {
    const value = axisValue(p, axis);

    if (options.style === "shed") {
      return options.eave + (value - min) * slope;
    }

    return options.eave +
      Math.max(0, span / 2 - Math.abs(value - ridge)) * slope;
  };

  const triangles = triangulateFootprint(outline);
  const result: RoofTriangle[] = [];

  for (const triangle of triangles) {
    const pieces =
      options.style === "gable"
        ? [
            clipTriangle(triangle, axis, ridge, true),
            clipTriangle(triangle, axis, ridge, false)
          ]
        : [triangle];

    for (const piece of pieces) {
      if (piece.length < 3) continue;

      // Each clipped piece is convex because its source is a triangle.
      // Fan triangulation therefore stays inside the original footprint.
      for (let i = 1; i < piece.length - 1; i++) {
        const vertices = [piece[0], piece[i], piece[i + 1]];

        const signedArea =
          (vertices[1].x - vertices[0].x) *
            (vertices[2].y - vertices[0].y) -
          (vertices[1].y - vertices[0].y) *
            (vertices[2].x - vertices[0].x);

        if (Math.abs(signedArea) < 1e-9) continue;

        result.push(
          vertices.map(
            p => [p.x, height(p), p.y] as [number, number, number]
          ) as RoofTriangle
        );
      }
    }
  }

  return result;
}
