import type {
  ArchitecturalStaircase,
  Point2D,
} from "../../types/architecture";

export interface Staircase2DGeometry {
  outline: Point2D[];
  treads: Point2D[][];
  centerline: Point2D[];
}

function transform(
  point: Point2D,
  stair: ArchitecturalStaircase
): Point2D {
  const angle = stair.rotation * Math.PI / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);

  return {
    x: stair.position.x + point.x * c - point.y * s,
    y: stair.position.y + point.x * s + point.y * c,
  };
}

export function generateCurvedStaircase2D(
  stair: ArchitecturalStaircase
): Staircase2DGeometry {
  if (stair.type !== "curved") {
    throw new Error("EXPECTED_CURVED_STAIRCASE");
  }

  const radius = stair.shape?.curveRadius ?? 4;
  const sweep = stair.shape?.sweepAngle ?? Math.PI / 2;
  const direction = stair.shape?.clockwise ? -1 : 1;
  const width = stair.width;
  const count = Math.max(2, Math.floor(stair.stepCount));

  if (
    ![radius, sweep, width, count].every(Number.isFinite) ||
    radius <= width / 2 ||
    width <= 0 ||
    sweep <= 0 ||
    sweep > Math.PI * 2
  ) {
    throw new Error("INVALID_CURVED_STAIRCASE");
  }

  const inner = radius - width / 2;
  const outer = radius + width / 2;

  const point = (r: number, angle: number): Point2D => ({
    x: r * Math.cos(angle),
    y: r * Math.sin(angle),
  });

  const outline: Point2D[] = [];
  const centerline: Point2D[] = [];
  const treads: Point2D[][] = [];

  const segments = Math.max(24, Math.ceil(sweep * 32));

  for (let i = 0; i <= segments; i++) {
    const angle = direction * sweep * i / segments;
    outline.push(transform(point(outer, angle), stair));
    centerline.push(transform(point(radius, angle), stair));
  }

  for (let i = segments; i >= 0; i--) {
    const angle = direction * sweep * i / segments;
    outline.push(transform(point(inner, angle), stair));
  }

  for (let i = 0; i < count; i++) {
    const a0 = direction * sweep * i / count;
    const a1 = direction * sweep * (i + 1) / count;
    const subdivisions = Math.max(
      2,
      Math.ceil(Math.abs(a1 - a0) * 12)
    );

    const polygon: Point2D[] = [];

    for (let j = 0; j <= subdivisions; j++) {
      const a = a0 + (a1 - a0) * j / subdivisions;
      polygon.push(transform(point(outer, a), stair));
    }

    for (let j = subdivisions; j >= 0; j--) {
      const a = a0 + (a1 - a0) * j / subdivisions;
      polygon.push(transform(point(inner, a), stair));
    }

    treads.push(polygon);
  }

  return { outline, treads, centerline };
}
