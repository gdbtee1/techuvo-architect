// TECHUVO V64B — SHARED ROOF LEVEL COVERAGE BRIDGE
// Produce a ROOF-ONLY view of walls/spaces. Never mutate saved plan/editor state.
// Existing curated/saved roof spaces remain authoritative; a newly drawn upper
// story with no saved room spaces is derived from exact closed wall faces.
// Does not guess roof coverage for disconnected sketches or add structural slabs.
import type { ArchitecturalSpace, BuildingLevel, FloorPlan, Wall } from "../../types/architecture";
import { detectPlanarRooms } from "./planarRooms";

export type RoofLevelCoverageV64B = {
  levelId: string;
  reason: "wall-derived" | "saved-spaces" | "open-or-incomplete" | "invalid-geometry";
  rooms: number;
};
export type RoofCoverageReportV64B = {
  levels: RoofLevelCoverageV64B[];
  generated: { levelId: string; count: number }[];
};
const MAX_WALLS = 800;
const MAX_ROOMS = 250;
const MAX_ABS = 10000;

const isRoofable = (space: ArchitecturalSpace): boolean =>
  space.boundary?.length >= 3 && (
    (space.visible && (space.kind === "interior" || space.kind === "garage")) ||
    (space.kind === "void" && /stairwell/i.test(space.name))
  );
const isFiniteWall = (w: Wall): boolean => Boolean(
  w && w.start && w.end && w.height > 0 && w.thickness > 0 &&
  [w.start.x, w.start.y, w.end.x, w.end.y, w.height, w.thickness,
    ...(w.curveControl ? [w.curveControl.x, w.curveControl.y] : [])]
    .every(v => Number.isFinite(v) && Math.abs(v) < MAX_ABS)
);
const validBoundary = (points: {x:number;y:number}[]) =>
  points.length >= 3 && points.length <= 256 &&
  points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) &&
    Math.abs(p.x) < MAX_ABS && Math.abs(p.y) < MAX_ABS);

function levelWithRoofRooms(
  level: BuildingLevel, walls: Wall[], originalSpaces: ArchitecturalSpace[]
): { level: BuildingLevel; status: RoofLevelCoverageV64B } {
  // Never overwrite imported room names, finish settings, stair voids or roof zones.
  if (originalSpaces.some(isRoofable)) {
    return { level: { ...level, walls, spaces: originalSpaces },
      status: { levelId: level.id, reason: "saved-spaces", rooms: originalSpaces.filter(isRoofable).length } };
  }
  if (!walls.length || walls.length > MAX_WALLS || walls.some(w => !isFiniteWall(w))) {
    return { level: { ...level, walls, spaces: originalSpaces },
      status: {levelId: level.id, reason: walls.length > MAX_WALLS || walls.some(w=>!isFiniteWall(w))
        ? "invalid-geometry" : "open-or-incomplete", rooms: 0} };
  }
  const detected = detectPlanarRooms(walls);
  if (detected.length > MAX_ROOMS || detected.some(r => !validBoundary(r.points))) {
    return { level: { ...level, walls, spaces: originalSpaces },
      status: { levelId: level.id, reason: "invalid-geometry", rooms: 0 } };
  }
  const rooms = detected.filter(r => r.area >= 1.0);
  if (!rooms.length) {
    return { level: { ...level, walls, spaces: originalSpaces },
      status: { levelId: level.id, reason: "open-or-incomplete", rooms: 0 } };
  }
  const synthetic: ArchitecturalSpace[] = rooms.map((room, i) => ({
    id: `roof-only:${level.id}:${room.id}`,
    name: `Roofable room ${i + 1}`,
    kind: "interior",
    visible: true,
    elevation: level.elevation,
    source: "manual",
    boundary: room.points.map(p => ({ ...p })),
    // Never rendered as a floor finish; required shape for roof compiler only.
    floor: {materialId: "oak-natural", rotation: 0, scale: 1},
  }));
  return {
    level: {...level, walls, spaces: [...originalSpaces, ...synthetic]},
    status: { levelId: level.id, reason: "wall-derived", rooms: synthetic.length },
  };
}

/**
 * Roof input is independent of floor selection: always use each level's own
 * walls, except the active editor whose top-level wall arrays are freshest.
 * The source plan, saved projects, and original room finishes are immutable.
 */
export function prepareRoofInputV64B(plan: FloorPlan): {
  plan: FloorPlan;
  report: RoofCoverageReportV64B;
} {
  const levels = plan.levels ?? [];
  if (!levels.length) return {plan, report: {levels: [], generated: []}};
  const activeId = plan.activeLevelId;
  const statuses: RoofLevelCoverageV64B[] = [];
  let updated = false;
  const derived = levels.map(level => {
    const active = level.id === activeId;
    const currentWalls = active ? plan.walls : level.walls;
    const currentSpaces = (active ? plan.spaces ?? level.spaces : level.spaces) ?? [];
    const item = levelWithRoofRooms(level, currentWalls ?? [], currentSpaces);
    statuses.push(item.status);
    if (item.status.reason === "wall-derived") updated = true;
    return item.level;
  });
  const generated = statuses.filter(s=>s.reason === "wall-derived")
    .map(s=>({levelId:s.levelId,count:s.rooms}));
  // Geometry input lives only in memory. Never write these synthetic spaces back.
  if (!updated) return {plan, report: {levels: statuses, generated}};
  const active = derived.find(l => l.id === activeId);
  return {
    plan: {...plan, levels: derived, spaces: active?.spaces ?? plan.spaces},
    report: {levels: statuses, generated},
  };
}
