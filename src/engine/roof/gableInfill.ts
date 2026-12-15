import type { Point2D } from "../../types/architecture";

export type GableInfillTriangle = [
  [number, number, number],
  [number, number, number],
  [number, number, number]
];

export type GableInfillOptions = {
  eave: number;
  pitch: number;
  axis: "x" | "z";
  ridge: number;
  halfSpan: number;
};

function roofHeight(
  point: Point2D,
  options: GableInfillOptions
): number {
  const value =
    options.axis === "x" ? point.x : point.y;

  const rise = Math.max(
    0,
    options.halfSpan - Math.abs(value - options.ridge)
  );

  return options.eave +
    rise * Math.tan(options.pitch * Math.PI / 180);
}

/**
 * Generates vertical infill between an exterior wall's
 * top edge and the gable roof surface.
 *
 * The caller must supply exterior wall segments only.
 * Interior partitions must not be passed to this function.
 */
export function buildGableInfill(
  start: Point2D,
  end: Point2D,
  options: GableInfillOptions
): GableInfillTriangle[] {
  const dx = end.x - start.x;
  const dz = end.y - start.y;

  if (Math.hypot(dx, dz) < 0.001) return [];

  const axisStart =
    options.axis === "x" ? start.x : start.y;

  const axisEnd =
    options.axis === "x" ? end.x : end.y;

  const splitParameters = [0, 1];

  if (Math.abs(axisEnd - axisStart) > 1e-9) {
    const t =
      (options.ridge - axisStart) /
      (axisEnd - axisStart);

    if (t > 1e-8 && t < 1 - 1e-8) {
      splitParameters.push(t);
    }
  }

  splitParameters.sort((a, b) => a - b);

  const triangles: GableInfillTriangle[] = [];

  for (let i = 0; i < splitParameters.length - 1; i++) {
    const t0 = splitParameters[i];
    const t1 = splitParameters[i + 1];

    const a = {
      x: start.x + dx * t0,
      y: start.y + dz * t0
    };

    const b = {
      x: start.x + dx * t1,
      y: start.y + dz * t1
    };

    const bottomA: [number, number, number] =
      [a.x, options.eave, a.y];

    const bottomB: [number, number, number] =
      [b.x, options.eave, b.y];

    const topA: [number, number, number] =
      [a.x, roofHeight(a, options), a.y];

    const topB: [number, number, number] =
      [b.x, roofHeight(b, options), b.y];

    const riseA = topA[1] - options.eave;
    const riseB = topB[1] - options.eave;

    if (riseA < 1e-7 && riseB < 1e-7) continue;

    if (riseA > 1e-7 && riseB > 1e-7) {
      triangles.push(
        [bottomA, bottomB, topA],
        [topA, bottomB, topB]
      );
    } else if (riseA > 1e-7) {
      triangles.push([bottomA, bottomB, topA]);
    } else if (riseB > 1e-7) {
      triangles.push([bottomA, bottomB, topB]);
    }
  }

  return triangles;
}
