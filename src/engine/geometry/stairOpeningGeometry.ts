
// TECHUVO_SHARED_OPENINGS_V2
import type {
  ArchitecturalStaircase,
  FloorPlan,
} from "../../types/architecture";
import { generateCurvedStaircase2D } from "./staircase2DGeometry";
import { generateEditableStairGeometry } from "./editableStairAdapter"; // TECHUVO_UNIFIED_STAIR_CORE_V11

export type FloorRect = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};

export function getStaircaseOpeningRect(
  stair: ArchitecturalStaircase
): FloorRect | null {
  if(stair.assemblyVersion===47)return null; // exact V47 polygons are the authoritative opening
  const clearance = 0.15;

  // TECHUVO_FIT_TO_HOUSE_OPENING_V1
  // Keep the upper landing fully supported: the new opening ends at the
  // upper edge of the flight rather than extending into the landing.
  // Legacy staircases retain their prior opening behavior.
  if (stair.type === "straight" && stair.fitMode === "straight-v1") {
    const width = stair.width;
    const length = stair.length;
    const angle = stair.rotation * Math.PI / 180;
    if (![width, length, angle, stair.position.x, stair.position.y].every(Number.isFinite)
        || width <= 0 || length <= 0) return null;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const transform = (lateral: number, along: number) => ({
      x: stair.position.x + lateral * c - along * s,
      y: stair.position.y + lateral * s + along * c,
    });
    const halfW = width / 2 + clearance;
    const outline = [
      transform(-halfW, -length / 2 - 0.12),
      transform(halfW, -length / 2 - 0.12),
      transform(halfW, length / 2),
      transform(-halfW, length / 2),
    ];
    return {
      minX: Math.min(...outline.map(p => p.x)),
      maxX: Math.max(...outline.map(p => p.x)),
      minZ: Math.min(...outline.map(p => p.y)),
      maxZ: Math.max(...outline.map(p => p.y)),
    };
  }

  if (stair.type === "curved") {
    const radius = stair.shape?.curveRadius ?? 4;
    const sweep = stair.shape?.sweepAngle ?? Math.PI / 2;
    const width = stair.width;
    const count = Math.max(2, Math.floor(stair.stepCount));
    const rise = stair.totalRise;

    const valid =
      [radius, sweep, width, count, rise].every(Number.isFinite) &&
      radius > width / 2 &&
      width > 0 &&
      rise > 0 &&
      sweep > 0 &&
      sweep <= Math.PI * 2 &&
      radius * sweep / count >= 0.22 &&
      rise / count <= 0.22;

    if (!valid) return null;

    const outline = generateCurvedStaircase2D(stair).outline;
    const xs = outline.map(point => point.x);
    const zs = outline.map(point => point.y);

    return {
      minX: Math.min(...xs) - clearance,
      maxX: Math.max(...xs) + clearance,
      minZ: Math.min(...zs) - clearance,
      maxZ: Math.max(...zs) + clearance,
    };
  }

  // TECHUVO_UNIFIED_STAIR_CORE_V11
  // The opening must use the same flight footprint as EditableStaircases3D.
  // Rotation is around the saved stair center in the X/Z plane.
  if (stair.type === "straight" || stair.type === "u-shaped") {
    try {
      const geometry = generateEditableStairGeometry(stair);
      const f = geometry.footprint;
      const radians = stair.rotation * Math.PI / 180;
      const c = Math.cos(radians);
      const s = Math.sin(radians);
      const corners = [
        [f.minX, f.minZ], [f.maxX, f.minZ],
        [f.maxX, f.maxZ], [f.minX, f.maxZ],
      ];
      const rotated = corners.map(([x,z]) => {
        const dx = x - stair.position.x;
        const dz = z - stair.position.y;
        return {
          x: stair.position.x + c * dx - s * dz,
          z: stair.position.y + s * dx + c * dz,
        };
      });
      return {
        minX: Math.min(...rotated.map(p => p.x)) - clearance,
        maxX: Math.max(...rotated.map(p => p.x)) + clearance,
        minZ: Math.min(...rotated.map(p => p.z)) - clearance,
        maxZ: Math.max(...rotated.map(p => p.z)) + clearance,
      };
    } catch {
      return null;
    }
  }

  const width = Math.max(0.7, stair.width);
  const length = Math.max(1.8, stair.length);

  const halfWidth = width / 2 + clearance;

  const halfLength = length / 2 + clearance;
  const angle = -stair.rotation * Math.PI / 180;

  const extentX =
    Math.abs(Math.cos(angle)) * halfWidth +
    Math.abs(Math.sin(angle)) * halfLength;

  const extentZ =
    Math.abs(Math.sin(angle)) * halfWidth +
    Math.abs(Math.cos(angle)) * halfLength;

  return {
    minX: stair.position.x - extentX,
    maxX: stair.position.x + extentX,
    minZ: stair.position.y - extentZ,
    maxZ: stair.position.y + extentZ,
  };
}

export function subtractFloorRect(
  source: FloorRect,
  opening: FloorRect
): FloorRect[] {
  const x0 = Math.max(source.minX, opening.minX);
  const x1 = Math.min(source.maxX, opening.maxX);
  const z0 = Math.max(source.minZ, opening.minZ);
  const z1 = Math.min(source.maxZ, opening.maxZ);

  if (x0 >= x1 || z0 >= z1) return [source];

  const result: FloorRect[] = [];

  if (source.minX < x0)
    result.push({
      minX: source.minX, maxX: x0,
      minZ: source.minZ, maxZ: source.maxZ,
    });

  if (x1 < source.maxX)
    result.push({
      minX: x1, maxX: source.maxX,
      minZ: source.minZ, maxZ: source.maxZ,
    });

  if (source.minZ < z0)
    result.push({
      minX: x0, maxX: x1,
      minZ: source.minZ, maxZ: z0,
    });

  if (z1 < source.maxZ)
    result.push({
      minX: x0, maxX: x1,
      minZ: z1, maxZ: source.maxZ,
    });

  return result;
}

export function editableOpeningsForLevel(
  plan: FloorPlan,
  targetId: string
): FloorRect[] {
  const levels = plan.levels ?? [];
  const target = levels.find(level => level.id === targetId);

  if (!target) return [];

  return levels
    .filter(lower =>
      lower.elevation < target.elevation &&
      lower.elevation + lower.height >= target.elevation - 0.15
    )
    .flatMap(lower =>
      (lower.staircases ?? [])
        .filter(stair =>
          stair.visible &&
          stair.destinationLevelId === target.id
        )
        .flatMap(stair => {
          const opening = getStaircaseOpeningRect(stair);
          return opening ? [opening] : [];
        })
    );
}
