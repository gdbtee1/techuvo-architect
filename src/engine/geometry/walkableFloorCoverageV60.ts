// TECHUVO_V60_UNIVERSAL_WALKABLE_FLOORS
// The same room-coverage decision is used by the visible fallback floor and
// its Rapier collider. Keep this independent of templates and saved room names.
import type { ArchitecturalSpace, Point2D } from "../../types/architecture";
import type { PlanarRoom } from "./planarRooms";
import { isFloorVoidV73B } from "./levelCutoutParityV53";

function inside(p: Point2D, boundary: readonly Point2D[]): boolean {
  let hit = false;
  for (let i = 0, j = boundary.length - 1; i < boundary.length; j = i++) {
    const a = boundary[i], b = boundary[j];
    if ((a.y > p.y) !== (b.y > p.y) &&
        p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

export function uncoveredWalkableRoomsV60(
  detected: readonly PlanarRoom[],
  spaces: readonly ArchitecturalSpace[],
): PlanarRoom[] {
  return detected.filter(room => {
    if (room.points.length < 3 || room.area < 0.04) return false;
    const center = room.points.reduce(
      (sum, p) => ({ x: sum.x + p.x, y: sum.y + p.y }),
      { x: 0, y: 0 },
    );
    center.x /= room.points.length;
    center.y /= room.points.length;
    // An explicit vertical void is never auto-filled by room detection.
    if (spaces.some(s => s.visible && s.boundary.length >= 3 &&
        isFloorVoidV73B(s) && inside(center, s.boundary))) return false;
    return !spaces.some(s =>
      s.visible && (s.kind === "interior" || s.kind === "garage") &&
      s.boundary.length >= 3 && !isFloorVoidV73B(s) &&
      inside(center, s.boundary)
    );
  });
}
