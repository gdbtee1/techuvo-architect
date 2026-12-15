import { openingWithinWallV71 } from "../geometry/openingPlacementV71";
import type {
  FloorPlan,
  Point2D,
  Wall,
  Opening,
  ArchitecturalSpace,
} from "../../types/architecture";

export type BuildingSource =
  | "prebuilt"
  | "blueprint-ai"
  | "manual";

export type BuildingRoom = {
  id: string;
  name: string;
  boundary: Point2D[];
  area: number;
  connectedRoomIds: string[];
  adjacentRoomIds: string[];
  space: ArchitecturalSpace;
};

export type BuildingLevel = {
  id: string;
  name: string;
  elevation: number;
  walls: Wall[];
  openings: Opening[];
  rooms: BuildingRoom[];
};

export type BuildingModel = {
  id: string;
  name: string;
  source: BuildingSource;
  levels: BuildingLevel[];
  validation: BuildingValidation;
};

export type BuildingIssue = {
  severity: "error" | "warning";
  code: string;
  message: string;
  elementId?: string;
};

export type BuildingValidation = {
  valid: boolean;
  issues: BuildingIssue[];
  totalArea: number;
  roomCount: number;
  wallCount: number;
};

function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function polygonArea(points: Point2D[]): number {
  if (points.length < 3) return 0;

  let sum = 0;

  for (let i = 0; i < points.length; i++) {
    const next = points[(i + 1) % points.length];
    sum += points[i].x * next.y - next.x * points[i].y;
  }

  return Math.abs(sum) / 2;
}

function pointToSegmentDistance(
  p: Point2D,
  a: Point2D,
  b: Point2D
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared < 1e-10) return distance(p, a);

  const t = Math.max(
    0,
    Math.min(
      1,
      ((p.x - a.x) * dx + (p.y - a.y) * dy) /
        lengthSquared
    )
  );

  return distance(p, {
    x: a.x + t * dx,
    y: a.y + t * dy,
  });
}

function roomsShareBoundary(
  a: Point2D[],
  b: Point2D[],
  tolerance = 0.12
): boolean {
  if (a.length < 3 || b.length < 3) return false;

  for (let i = 0; i < a.length; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % a.length];

    for (let j = 0; j < b.length; j++) {
      const b1 = b[j];
      const b2 = b[(j + 1) % b.length];

      const aLength = distance(a1, a2);
      const bLength = distance(b1, b2);

      if (aLength < 0.2 || bLength < 0.2) continue;

      const cross =
        (a2.x - a1.x) * (b2.y - b1.y) -
        (a2.y - a1.y) * (b2.x - b1.x);

      if (Math.abs(cross) / (aLength * bLength) > 0.02) {
        continue;
      }

      const close =
        pointToSegmentDistance(a1, b1, b2) <= tolerance ||
        pointToSegmentDistance(a2, b1, b2) <= tolerance ||
        pointToSegmentDistance(b1, a1, a2) <= tolerance ||
        pointToSegmentDistance(b2, a1, a2) <= tolerance;

      if (!close) continue;

      const ux = (a2.x - a1.x) / aLength;
      const uy = (a2.y - a1.y) / aLength;

      const aMin = 0;
      const aMax = aLength;

      const p1 =
        (b1.x - a1.x) * ux + (b1.y - a1.y) * uy;
      const p2 =
        (b2.x - a1.x) * ux + (b2.y - a1.y) * uy;

      const overlap =
        Math.min(aMax, Math.max(p1, p2)) -
        Math.max(aMin, Math.min(p1, p2));

      if (overlap >= 0.3) return true;
    }
  }

  return false;
}


// TECHUVO_DOOR_AWARE_CONNECTIVITY_V1
function pointInsidePolygon(
  point: Point2D,
  polygon: Point2D[]
): boolean {
  let inside = false;

  for (
    let i = 0, j = polygon.length - 1;
    i < polygon.length;
    j = i++
  ) {
    const a = polygon[i];
    const b = polygon[j];

    if (
      (a.y > point.y) !== (b.y > point.y) &&
      point.x <
        ((b.x - a.x) * (point.y - a.y)) /
          (b.y - a.y) +
          a.x
    ) {
      inside = !inside;
    }
  }

  return inside;
}

function roomsAtDoor(
  wall: Wall,
  opening: Opening,
  rooms: BuildingRoom[]
): BuildingRoom[] {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const length = Math.hypot(dx, dy);

  if (
    !Number.isFinite(length) ||
    length < 0.05 ||
    !openingWithinWallV71(length, wall.height, opening)
  ) {
    return [];
  }

  const ux = dx / length;
  const uy = dy / length;

  const center = {
    x: wall.start.x + ux * opening.offset,
    y: wall.start.y + uy * opening.offset,
  };

  const normal = {
    x: -uy,
    y: ux,
  };

  // Sample beyond the wall thickness on both sides.
  const distanceFromCenter = Math.max(
    wall.thickness / 2 + 0.08,
    0.12
  );

  const sides = [1, -1].map(sign => ({
    x: center.x + normal.x * distanceFromCenter * sign,
    y: center.y + normal.y * distanceFromCenter * sign,
  }));

  const matching = sides.map(point =>
    rooms.filter(room =>
      pointInsidePolygon(point, room.boundary)
    )
  );

  if (
    matching[0].length !== 1 ||
    matching[1].length !== 1 ||
    matching[0][0].id === matching[1][0].id
  ) {
    return [];
  }

  return [matching[0][0], matching[1][0]];
}

export function validateBuilding(
  levels: BuildingLevel[]
): BuildingValidation {
  const issues: BuildingIssue[] = [];
  let totalArea = 0;
  let roomCount = 0;
  let wallCount = 0;

  for (const level of levels) {
    wallCount += level.walls.length;
    roomCount += level.rooms.length;

    const wallIds = new Set(level.walls.map(w => w.id));

    for (const wall of level.walls) {
      if (
        !Number.isFinite(wall.start.x) ||
        !Number.isFinite(wall.start.y) ||
        !Number.isFinite(wall.end.x) ||
        !Number.isFinite(wall.end.y) ||
        distance(wall.start, wall.end) < 0.05
      ) {
        issues.push({
          severity: "error",
          code: "INVALID_WALL",
          message: `Wall ${wall.id} has invalid geometry.`,
          elementId: wall.id,
        });
      }
    }

    for (const opening of level.openings) {
      if (!wallIds.has(opening.wallId)) {
        issues.push({
          severity: "error",
          code: "ORPHAN_OPENING",
          message: `Opening ${opening.id} has no matching wall.`,
          elementId: opening.id,
        });
      }
    }

    for (const room of level.rooms) {
      totalArea += room.area;

      if (
        room.boundary.length < 3 ||
        room.area < 0.5 ||
        room.boundary.some(
          p => !Number.isFinite(p.x) ||
               !Number.isFinite(p.y)
        )
      ) {
        issues.push({
          severity: "error",
          code: "INVALID_ROOM",
          message: `Room ${room.name} has invalid geometry.`,
          elementId: room.id,
        });
      }
    }
  }


  // TECHUVO_LIVE_CONNECTIVITY_VALIDATION_V1
  // Analyze door-based accessibility for every modeled level.
  for (const level of levels) {
    if (level.rooms.length === 0) continue;

    const access = analyzeBuildingAccessibility(level);

    if (access.entranceRoomIds.length === 0) {
      issues.push({
        severity: "warning",
        code: "NO_EXTERIOR_ENTRANCE",
        message:
          `Level ${level.name} has no detected exterior entrance.`,
        elementId: level.id,
      });

      // Without an entrance, individual rooms cannot be
      // meaningfully classified as disconnected from one.
      continue;
    }

    for (const roomId of access.unreachableRoomIds) {
      const room = level.rooms.find(
        candidate => candidate.id === roomId
      );

      issues.push({
        severity: "error",
        code: "UNREACHABLE_ROOM",
        message:
          `${room?.name ?? roomId} cannot be reached from an exterior entrance.`,
        elementId: roomId,
      });
    }
  }

  return {
    valid: !issues.some(issue => issue.severity === "error"),
    issues,
    totalArea,
    roomCount,
    wallCount,
  };
}


// TECHUVO_ACCESSIBILITY_GRAPH_V1

export type RoomAccessibilityReport = {
  entranceRoomIds: string[];
  reachableRoomIds: string[];
  unreachableRoomIds: string[];
  roomCount: number;
  fullyConnected: boolean;
};

export function analyzeRoomAccessibility(
  level: BuildingLevel,
  entranceRoomIds: string[]
): RoomAccessibilityReport {
  const roomsById = new Map(
    level.rooms.map(room => [room.id, room])
  );

  const validEntrances = [
    ...new Set(entranceRoomIds)
  ].filter(id => roomsById.has(id));

  const visited = new Set<string>();
  const queue = [...validEntrances];

  for (let index = 0; index < queue.length; index++) {
    const currentId = queue[index];

    if (visited.has(currentId)) continue;

    const room = roomsById.get(currentId);
    if (!room) continue;

    visited.add(currentId);

    for (const neighborId of room.connectedRoomIds) {
      const neighbor = roomsById.get(neighborId);

      if (
        neighbor &&
        neighbor.connectedRoomIds.includes(currentId) &&
        !visited.has(neighborId)
      ) {
        queue.push(neighborId);
      }
    }
  }

  const unreachableRoomIds = level.rooms
    .filter(room => !visited.has(room.id))
    .map(room => room.id);

  return {
    entranceRoomIds: validEntrances,
    reachableRoomIds: [...visited],
    unreachableRoomIds,
    roomCount: level.rooms.length,
    fullyConnected:
      validEntrances.length > 0 &&
      unreachableRoomIds.length === 0,
  };
}


// TECHUVO_EXTERIOR_ENTRANCE_ACCESSIBILITY_V1

export function detectExteriorEntranceRooms(
  level: BuildingLevel
): string[] {
  const entrances = new Set<string>();
  const walls = new Map(
    level.walls.map(wall => [wall.id, wall])
  );

  for (const opening of level.openings) {
    if (
      opening.type !== "door" ||
      opening.sillHeight > 0.05
    ) continue;

    const wall = walls.get(opening.wallId);
    if (!wall) continue;

    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const length = Math.hypot(dx, dy);

    if (
      !Number.isFinite(length) ||
      length < 0.05 ||
      !openingWithinWallV71(length, wall.height, opening)
    ) continue;

    const ux = dx / length;
    const uy = dy / length;

    const center = {
      x: wall.start.x + ux * opening.offset,
      y: wall.start.y + uy * opening.offset,
    };

    const normal = { x: -uy, y: ux };

    const sampleDistance = Math.max(
      wall.thickness / 2 + 0.08,
      0.12
    );

    const sides = [1, -1].map(sign => ({
      x: center.x + normal.x * sampleDistance * sign,
      y: center.y + normal.y * sampleDistance * sign,
    }));

    const matches = sides.map(point =>
      level.rooms.filter(room =>
        pointInsidePolygon(point, room.boundary)
      )
    );

    if (
      matches[0].length === 1 &&
      matches[1].length === 0
    ) {
      entrances.add(matches[0][0].id);
    }

    if (
      matches[1].length === 1 &&
      matches[0].length === 0
    ) {
      entrances.add(matches[1][0].id);
    }
  }

  return [...entrances];
}

export function analyzeBuildingAccessibility(
  level: BuildingLevel
): RoomAccessibilityReport {
  return analyzeRoomAccessibility(
    level,
    detectExteriorEntranceRooms(level)
  );
}


// TECHUVO_OPEN_PASSAGE_CONNECTIVITY_V1
function roomsHaveOpenPassage(
  first: BuildingRoom,
  second: BuildingRoom,
  walls: Wall[]
): boolean {
  const a = first.boundary;
  const b = second.boundary;

  for (let i = 0; i < a.length; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % a.length];

    const dx = a2.x - a1.x;
    const dy = a2.y - a1.y;
    const length = Math.hypot(dx, dy);

    if (length < 0.9) continue;

    const ux = dx / length;
    const uy = dy / length;

    for (let j = 0; j < b.length; j++) {
      const b1 = b[j];
      const b2 = b[(j + 1) % b.length];

      const cross =
        dx * (b2.y - b1.y) -
        dy * (b2.x - b1.x);

      const bLength = distance(b1, b2);

      if (bLength < 0.9) continue;
      if (Math.abs(cross) / (length * bLength) > 0.002) continue;
      if (pointToSegmentDistance(b1, a1, a2) > 0.03 &&
          pointToSegmentDistance(b2, a1, a2) > 0.03 &&
          pointToSegmentDistance(a1, b1, b2) > 0.03 &&
          pointToSegmentDistance(a2, b1, b2) > 0.03) continue;

      const p1 = (b1.x - a1.x) * ux + (b1.y - a1.y) * uy;
      const p2 = (b2.x - a1.x) * ux + (b2.y - a1.y) * uy;

      const start = Math.max(0, Math.min(p1, p2));
      const end = Math.min(length, Math.max(p1, p2));

      if (end - start < 0.9) continue;

      const intervals: [number, number][] = [];

      for (const wall of walls) {
        const wx = wall.end.x - wall.start.x;
        const wy = wall.end.y - wall.start.y;
        const wallLength = Math.hypot(wx, wy);

        if (wallLength < 0.05) continue;

        const wallCross = dx * wy - dy * wx;

        if (Math.abs(wallCross) / (length * wallLength) > 0.002)
          continue;

        if (
          pointToSegmentDistance(wall.start, a1, a2) > 0.05 ||
          pointToSegmentDistance(wall.end, a1, a2) > 0.05
        ) continue;

        const w1 =
          (wall.start.x - a1.x) * ux +
          (wall.start.y - a1.y) * uy;

        const w2 =
          (wall.end.x - a1.x) * ux +
          (wall.end.y - a1.y) * uy;

        const lo = Math.max(start, Math.min(w1, w2));
        const hi = Math.min(end, Math.max(w1, w2));

        if (hi > lo) intervals.push([lo, hi]);
      }

      intervals.sort((x, y) => x[0] - y[0]);

      let cursor = start;

      for (const [lo, hi] of intervals) {
        if (lo - cursor >= 0.9) return true;
        cursor = Math.max(cursor, hi);
      }

      if (end - cursor >= 0.9) return true;
    }
  }

  return false;
}

export function createBuildingFromFloorPlan(
  plan: FloorPlan,
  source: BuildingSource = "manual"
): BuildingModel {
  const spaces = plan.spaces ?? [];

  const rooms: BuildingRoom[] = spaces.map(space => ({
    id: space.id,
    name: space.name,
    boundary: space.boundary,
    area: polygonArea(space.boundary),
    connectedRoomIds: [],
    adjacentRoomIds: [],
    space,
  }));

  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      if (
        roomsShareBoundary(
          rooms[i].boundary,
          rooms[j].boundary
        )
      ) {
        rooms[i].adjacentRoomIds.push(rooms[j].id);
        rooms[j].adjacentRoomIds.push(rooms[i].id);
      }
    }
  }


  const wallsById = new Map(
    plan.walls.map(wall => [wall.id, wall])
  );

  for (const opening of plan.openings) {
    if (opening.type !== "door") continue;

    const wall = wallsById.get(opening.wallId);

    if (!wall) continue;

    const connected = roomsAtDoor(wall, opening, rooms);

    if (connected.length !== 2) continue;

    const [first, second] = connected;

    if (!first.connectedRoomIds.includes(second.id)) {
      first.connectedRoomIds.push(second.id);
    }

    if (!second.connectedRoomIds.includes(first.id)) {
      second.connectedRoomIds.push(first.id);
    }
  }


  // Recognize genuinely open passages without inventing doors.
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const first = rooms[i];
      const second = rooms[j];

      if (!first.adjacentRoomIds.includes(second.id)) continue;
      if (!roomsHaveOpenPassage(first, second, plan.walls)) continue;

      if (!first.connectedRoomIds.includes(second.id)) {
        first.connectedRoomIds.push(second.id);
      }

      if (!second.connectedRoomIds.includes(first.id)) {
        second.connectedRoomIds.push(first.id);
      }
    }
  }

  const level: BuildingLevel = {
    id: "level-1",
    name: "Ground Floor",
    elevation: 0,
    walls: plan.walls,
    openings: plan.openings,
    rooms,
  };

  const levels = [level];

  return {
    id: plan.id,
    name: plan.name,
    source,
    levels,
    validation: validateBuilding(levels),
  };
}
