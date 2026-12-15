import type { StairPathResult } from "./stairPathEngine";

export interface CurvedTreadSpecification {
  center: { x: number; z: number };
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
  baseElevation: number;
  thickness: number;
}

export interface CurvedTreadMesh {
  vertices: Float32Array;
  indices: Uint32Array;
  topElevation: number;
}

/**
 * Generates closed annular-sector tread solids.
 * Coordinates: X/Z horizontal, Y vertical.
 * Angles are measured in the X/Z plane.
 *
 * Mesh triangles are suitable for rendering and for
 * a fixed Rapier trimesh collider after validation.
 */
export function generateCurvedTreads(
  path: StairPathResult,
  spec: CurvedTreadSpecification
): CurvedTreadMesh[] {
  const {
    center, innerRadius, outerRadius,
    startAngle, endAngle,
    baseElevation, thickness,
  } = spec;

  const values = [
    center.x, center.z,
    innerRadius, outerRadius,
    startAngle, endAngle,
    baseElevation, thickness,
  ];

  if (
    values.some(value => !Number.isFinite(value)) ||
    innerRadius <= 0 ||
    outerRadius <= innerRadius ||
    thickness <= 0 ||
    path.riserCount < 2 ||
    path.steps.length !== path.riserCount ||
    Math.abs(endAngle - startAngle) < 0.000001
  ) {
    throw new Error("INVALID_CURVED_TREAD_SPECIFICATION");
  }

  const count = path.riserCount;
  const result: CurvedTreadMesh[] = [];
  const segments = 6;

  for (let i = 0; i < count; i++) {
    // TECHUVO_PRECISION_ARC_TREAD_ALIGNMENT_V2
    // Divide the required walking run into equal arc-length sectors.
    const direction = Math.sign(endAngle - startAngle);
    const centerlineRadius = (innerRadius + outerRadius) / 2;
    const angularDepth = path.steps[i].distance > 0
      ? (path.steps[i].distance * 2 / (2 * i + 1))
        / centerlineRadius
      : 0;

    const a0 = startAngle + direction * i * angularDepth;
    const a1 = startAngle + direction * (i + 1) * angularDepth;

    if (
      direction > 0
        ? a1 > endAngle + 0.000001
        : a1 < endAngle - 0.000001
    ) {
      throw new Error("CURVED_TREAD_EXCEEDS_PATH_SWEEP");
    }

    const top = baseElevation + path.steps[i].elevation;
    // Full-height stepped solid for continuous structural support.
    const bottom = baseElevation;

    const vertices: number[] = [];
    const indices: number[] = [];

    for (const y of [top, bottom]) {
      for (let j = 0; j <= segments; j++) {
        const angle = a0 + (a1 - a0) * j / segments;

        for (const radius of [innerRadius, outerRadius]) {
          vertices.push(
            center.x + Math.cos(angle) * radius,
            y,
            center.z + Math.sin(angle) * radius
          );
        }
      }
    }

    const rowSize = (segments + 1) * 2;
    const orientation = Math.sign(a1 - a0);

    function triangle(a: number, b: number, c: number) {
      if (orientation > 0) {
        indices.push(a, b, c);
      } else {
        indices.push(a, c, b);
      }
    }

    for (let j = 0; j < segments; j++) {
      const k = j * 2;
      const n = (j + 1) * 2;

      // Top
      triangle(k, k + 1, n + 1);
      triangle(k, n + 1, n);

      // Bottom, opposite winding
      triangle(rowSize + k, rowSize + n + 1, rowSize + k + 1);
      triangle(rowSize + k, rowSize + n, rowSize + n + 1);

      // Inner radial boundary
      triangle(k, n, rowSize + n);
      triangle(k, rowSize + n, rowSize + k);

      // Outer radial boundary
      triangle(k + 1, rowSize + n + 1, n + 1);
      triangle(k + 1, rowSize + k + 1, rowSize + n + 1);
    }

    const last = segments * 2;

    // Start cap
    triangle(0, rowSize, rowSize + 1);
    triangle(0, rowSize + 1, 1);

    // End cap
    triangle(last, last + 1, rowSize + last + 1);
    triangle(last, rowSize + last + 1, rowSize + last);

    result.push({
      vertices: new Float32Array(vertices),
      indices: new Uint32Array(
      Array.from({ length: indices.length / 3 }, (_, i) => [
        indices[i * 3],
        indices[i * 3 + 2],
        indices[i * 3 + 1],
      ]).flat()
    ),
      topElevation: top,
    });
  }

  return result;
}
