// TECHUVO_ARCHITECTURAL_VALIDATION_V1

export type Point2D = {
  x: number;
  y: number;
};

export type RectFootprint = {
  id: string;
  center: Point2D;
  width: number;
  length: number;
  rotation: number;
};

export type WallSegment = {
  id: string;
  start: Point2D;
  end: Point2D;
  thickness?: number;
};

export type ValidationIssue = {
  code: "WALL_INTERSECTION" | "OBJECT_OVERLAP" | "INVALID_DIMENSIONS";
  severity: "error" | "warning";
  message: string;
  objectId?: string;
};

export type ValidationResult = {
  valid: boolean;
  issues: ValidationIssue[];
};

export function footprintCorners(rect: RectFootprint): Point2D[] {
  const angle = rect.rotation * Math.PI / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);

  const w = rect.width / 2;
  const l = rect.length / 2;

  return [
    [-w, -l],
    [w, -l],
    [w, l],
    [-w, l],
  ].map(([x, y]) => ({
    x: rect.center.x + x * c - y * s,
    y: rect.center.y + x * s + y * c,
  }));
}

export function footprintsOverlap(
  a: RectFootprint,
  b: RectFootprint
): boolean {
  const ac = footprintCorners(a);
  const bc = footprintCorners(b);

  const axes = [ac, bc].flatMap(poly =>
    poly.map((p, i) => {
      const q = poly[(i + 1) % poly.length];
      return {
        x: -(q.y - p.y),
        y: q.x - p.x,
      };
    })
  );

  return axes.every(axis => {
    const project = (poly: Point2D[]) =>
      poly.map(p => p.x * axis.x + p.y * axis.y);

    const ap = project(ac);
    const bp = project(bc);

    return Math.max(...ap) > Math.min(...bp) + 1e-6 &&
           Math.max(...bp) > Math.min(...ap) + 1e-6;
  });
}

export function wallIntersectsFootprint(
  wall: WallSegment,
  rect: RectFootprint
): boolean {
  const angle = -rect.rotation * Math.PI / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);

  const local = (p: Point2D) => {
    const x = p.x - rect.center.x;
    const y = p.y - rect.center.y;

    return {
      x: x * c - y * s,
      y: x * s + y * c,
    };
  };

  const a = local(wall.start);
  const b = local(wall.end);

  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const margin = Math.max(0, wall.thickness ?? 0) / 2;
  const hw = rect.width / 2 + margin;
  const hl = rect.length / 2 + margin;

  let enter = 0;
  let exit = 1;

  const bounds: [number, number][] = [
    [-dx, a.x + hw],
    [dx, hw - a.x],
    [-dy, a.y + hl],
    [dy, hl - a.y],
  ];

  for (const [p, q] of bounds) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
    } else {
      const t = q / p;

      if (p < 0) enter = Math.max(enter, t);
      else exit = Math.min(exit, t);

      if (enter > exit) return false;
    }
  }

  return true;
}

export function validatePlacement(
  proposed: RectFootprint,
  walls: WallSegment[],
  existing: RectFootprint[]
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (
    !Number.isFinite(proposed.width) ||
    !Number.isFinite(proposed.length) ||
    !Number.isFinite(proposed.rotation) ||
    !Number.isFinite(proposed.center.x) ||
    !Number.isFinite(proposed.center.y) ||
    proposed.width <= 0 ||
    proposed.length <= 0
  ) {
    return {
      valid: false,
      issues: [{
        code: "INVALID_DIMENSIONS",
        severity: "error",
        message: "The object has invalid dimensions or coordinates.",
      }],
    };
  }

  for (const wall of walls) {
    if (wallIntersectsFootprint(wall, proposed)) {
      issues.push({
        code: "WALL_INTERSECTION",
        severity: "error",
        message: "Placement intersects an existing wall.",
        objectId: wall.id,
      });
    }
  }

  for (const object of existing) {
    if (
      object.id !== proposed.id &&
      footprintsOverlap(proposed, object)
    ) {
      issues.push({
        code: "OBJECT_OVERLAP",
        severity: "error",
        message: "Placement overlaps another architectural object.",
        objectId: object.id,
      });
    }
  }

  return {
    valid: issues.every(issue => issue.severity !== "error"),
    issues,
  };
}
