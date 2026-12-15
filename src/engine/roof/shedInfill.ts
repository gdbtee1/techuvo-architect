import type { Point2D } from "../../types/architecture";

export type ShedInfillOptions = {
  eave: number;
  pitch: number;
  axis: "x" | "z";
  minimum: number;
};

export type ShedTriangle = [
  [number, number, number],
  [number, number, number],
  [number, number, number]
];

export function shedRoofHeight(
  point: Point2D,
  options: ShedInfillOptions
): number {
  const coordinate =
    options.axis === "x" ? point.x : point.y;

  return options.eave +
    Math.max(0, coordinate - options.minimum) *
    Math.tan(options.pitch * Math.PI / 180);
}

export function buildShedInfill(
  start: Point2D,
  end: Point2D,
  options: ShedInfillOptions
): ShedTriangle[] {
  if (Math.hypot(
    end.x - start.x,
    end.y - start.y
  ) < 1e-6) return [];

  const a: [number, number, number] =
    [start.x, options.eave, start.y];

  const b: [number, number, number] =
    [end.x, options.eave, end.y];

  const topA: [number, number, number] =
    [start.x, shedRoofHeight(start, options), start.y];

  const topB: [number, number, number] =
    [end.x, shedRoofHeight(end, options), end.y];

  const riseA = topA[1] - options.eave;
  const riseB = topB[1] - options.eave;

  if (riseA < 1e-7 && riseB < 1e-7) return [];

  if (riseA < 1e-7) {
    return [[a, b, topB]];
  }

  if (riseB < 1e-7) {
    return [[a, b, topA]];
  }

  return [
    [a, b, topA],
    [topA, b, topB]
  ];
}
