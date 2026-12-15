// TECHUVO_V60_UNIVERSAL_EXPLORE_SPAWN
// Human-scale spawn across templates, arbitrary custom layouts, and incomplete
// properties. The visible terrain is at -0.08 m; never spawn at the default
// Three camera origin or inside walls/stair flights.
import type {
  ArchitecturalSpace,
  ArchitecturalStaircase,
  BuildingLevel,
  FloorPlan,
  Point2D,
  Wall,
} from "../../types/architecture";
import { detectPlanarRooms } from "../geometry/planarRooms";
import { uncoveredWalkableRoomsV60 } from "../geometry/walkableFloorCoverageV60";

export type WalkthroughSpawn = {
  x: number;
  z: number;
  elevation: number;
  yaw: number;
  roomId: string;
  roomName: string;
  nearestWallMeters: number;
};

type Area = Pick<ArchitecturalSpace, "id" | "name" | "kind" | "boundary" | "visible">;
const TERRAIN_SURFACE = -0.08;

function pointInside(p: Point2D, polygon: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.y > p.y) !== (b.y > p.y) &&
        p.x < a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y)) inside = !inside;
  }
  return inside;
}

function wallDistance(p: Point2D, wall: Wall): number {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const denom = dx * dx + dy * dy;
  if (denom < 1e-10) return Math.hypot(p.x - wall.start.x, p.y - wall.start.y);
  const t = Math.max(0, Math.min(1,
    ((p.x - wall.start.x) * dx + (p.y - wall.start.y) * dy) / denom));
  return Math.hypot(p.x - (wall.start.x + dx * t), p.y - (wall.start.y + dy * t));
}

export function outsideAllStairClearances(
  p: Point2D,
  stairs: ArchitecturalStaircase[],
  horizontalMargin = 0.9,
  endMargin = 1.45,
): boolean {
  return stairs.every(stair => {
    if (!stair.visible) return true;
    const angle = stair.rotation * Math.PI / 180;
    const dx = p.x - stair.position.x;
    const dz = p.y - stair.position.y;
    const localX = Math.cos(angle) * dx + Math.sin(angle) * dz;
    const localZ = -Math.sin(angle) * dx + Math.cos(angle) * dz;
    const halfWidth = Math.max(stair.width, 0.8) / 2 + horizontalMargin;
    const halfRun = Math.max(stair.length, stair.width) / 2 + endMargin;
    return Math.abs(localX) > halfWidth || Math.abs(localZ) > halfRun;
  });
}

function roomPriority(name: string): number {
  const n = name.toLowerCase();
  if (/foyer|entry|entrance|lobby|reception/.test(n)) return 100;
  if (/great room|living|family|lounge/.test(n)) return 40;
  if (/gallery|hall|circulation/.test(n)) return 15;
  if (/study|office|dining/.test(n)) return 10;
  if (/bath|closet|mechanical|utility|crop|storage|garage/.test(n)) return -20;
  return 0;
}

function centroid(points: readonly Point2D[]): Point2D {
  const n = Math.max(1, points.length);
  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / n,
    y: points.reduce((sum, p) => sum + p.y, 0) / n,
  };
}

function exteriorSpawn(walls: Wall[], stairs: ArchitecturalStaircase[]): WalkthroughSpawn {
  // Place the player outside the building footprint, but close enough to find
  // the design. Works for 0, 1, or N open wall segments as well as narrow rooms.
  const endpoints = walls.flatMap(w => [w.start, w.end])
    .filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
  const minX = endpoints.length ? Math.min(...endpoints.map(p => p.x)) : 0;
  const maxX = endpoints.length ? Math.max(...endpoints.map(p => p.x)) : 0;
  const minZ = endpoints.length ? Math.min(...endpoints.map(p => p.y)) : 0;
  const maxZ = endpoints.length ? Math.max(...endpoints.map(p => p.y)) : 0;
  const x = (minX + maxX) / 2;
  const z = (minZ + maxZ) / 2;
  const margin = 3.2;
  const candidates: Point2D[] = [
    { x, y: minZ - margin }, { x: minX - margin, y: z },
    { x: maxX + margin, y: z }, { x, y: maxZ + margin },
    { x: minX - margin, y: minZ - margin },
    { x: maxX + margin, y: maxZ + margin },
    { x: x + margin, y: z - margin },
    { x: x - margin, y: z + margin },
  ];
  const distance = (point: Point2D) => walls.reduce(
    (closest, wall) => Math.min(closest, wallDistance(point, wall)), Infinity);
  const p = candidates.find(candidate =>
    distance(candidate) >= 1.15 && outsideAllStairClearances(candidate, stairs))
    ?? { x: minX - 10, y: minZ - 10 };
  const dx = x - p.x, dz = z - p.y;
  return {
    x: p.x, z: p.y, elevation: TERRAIN_SURFACE,
    yaw: Math.hypot(dx, dz) > 0.01 ? Math.atan2(-dx, -dz) : 0,
    roomId: "exterior-ground", roomName: "Exterior Ground",
    nearestWallMeters: distance(p),
  };
}

export function pickWalkthroughSpawn(
  plan: FloorPlan,
  fallbackWalls: Wall[] = [],
): WalkthroughSpawn {
  const level: BuildingLevel | undefined = plan.levels?.find(
    value => value.id === plan.activeLevelId,
  ) ?? plan.levels?.[0];
  const walls = level
    ? (level.id === plan.activeLevelId ? plan.walls : level.walls)
    : (fallbackWalls.length ? fallbackWalls : plan.walls);
  const savedSpaces = level
    ? (level.id === plan.activeLevelId ? (plan.spaces ?? level.spaces ?? []) : (level.spaces ?? []))
    : (plan.spaces ?? []);
  const spaces: Area[] = savedSpaces
    .filter(space => space.visible &&
      (space.kind === "interior" || space.kind === "garage") &&
      space.boundary.length >= 3 &&
      !/shaft|void|atrium|stairwell|open.to.below/i.test(space.name));
  // A customer can create a real room without painting/assigning a floor.
  // These detected boundaries use the same shared fallback as the renderer
  // and active/inactive Rapier floor colliders.
  uncoveredWalkableRoomsV60(detectPlanarRooms(walls), savedSpaces).forEach(room => {
    spaces.push({id: room.id, name: room.id.replace("room-", "Room "),
      kind: "interior", visible: true, boundary: room.points});
  });
  const stairs = (level?.staircases ?? []).filter(stair => stair.visible);
  let best: {point: Point2D; room: Area; clearance: number; score: number} | null = null;
  const steps = 17;
  for (const room of spaces) {
    const xs = room.boundary.map(p => p.x);
    const ys = room.boundary.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const middle = centroid(room.boundary);
    const candidates: Point2D[] = [middle];
    for (let ix = 0; ix < steps; ix++) for (let iz = 0; iz < steps; iz++) {
      candidates.push({
        x: minX + (maxX - minX) * (ix + 0.5) / steps,
        y: minY + (maxY - minY) * (iz + 0.5) / steps,
      });
    }
    for (const p of candidates) {
      if (!pointInside(p, room.boundary)) continue;
      if (!outsideAllStairClearances(p, stairs)) continue;
      const clearance = walls.reduce((minimum, wall) =>
        Math.min(minimum, wallDistance(p, wall)), Infinity);
      if (clearance < 0.85) continue;
      const score = roomPriority(room.name) * 100 +
        Math.min(clearance, 3) * 2 - Math.hypot(p.x - middle.x, p.y - middle.y) * 0.1;
      if (!best || score > best.score) best = {point: p, room, clearance, score};
    }
  }

  if (!best) return exteriorSpawn(walls, stairs);
  const living = spaces.find(room => /great room|living|lounge|gallery/i.test(room.name));
  const target = living && living.id !== best.room.id
    ? centroid(living.boundary)
    : centroid(spaces.find(room => /gallery|circulation|hall/i.test(room.name))?.boundary ?? best.room.boundary);
  const dx = target.x - best.point.x;
  const dz = target.y - best.point.y;
  const yaw = Math.hypot(dx, dz) > 0.1 ? Math.atan2(-dx, -dz) : 0;
  return {
    x: best.point.x,
    z: best.point.y,
    elevation: level?.elevation ?? 0,
    yaw,
    roomId: best.room.id,
    roomName: best.room.name,
    nearestWallMeters: best.clearance,
  };
}
