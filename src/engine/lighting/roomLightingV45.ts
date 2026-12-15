import type { FloorPlan, Point2D, ArchitecturalSpace } from "../../types/architecture";
import { detectPlanarRooms } from "../geometry/planarRooms";

export type RoomLightV45 = {
  id: string;
  levelId: string;
  x: number;
  y: number;
  z: number;
  range: number;
  intensity: number;
};

function polygonArea(poly: Point2D[]): number {
  let twice = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}
function contains(poly: Point2D[], point: Point2D): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > point.y) !== (b.y > point.y) &&
      point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
/** Bounding-box midpoint can be outside an L-shaped room; always place a light inside. */
export function interiorPointV45(poly: Point2D[]): Point2D | null {
  if (poly.length < 3 || polygonArea(poly) < .01) return null;
  const x0 = Math.min(...poly.map(p => p.x)), x1 = Math.max(...poly.map(p => p.x));
  const y0 = Math.min(...poly.map(p => p.y)), y1 = Math.max(...poly.map(p => p.y));
  const midpoint = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  if (contains(poly, midpoint)) return midpoint;
  // Deterministic interior search: no dependency on template or room name.
  for (const count of [5, 11, 21]) {
    for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) {
      const candidate = { x: x0 + (i + .5) * (x1 - x0) / count,
        y: y0 + (j + .5) * (y1 - y0) / count };
      if (contains(poly, candidate)) return candidate;
    }
  }
  return null;
}
const usable = (s: ArchitecturalSpace) =>
  s.visible && (s.kind === 'interior' || s.kind === 'garage') &&
  !/atrium|void|stairwell|shaft|uncovered|open.to.above/i.test(s.name);

/** Compute bounded, edit-responsive non-shadow-casting fill lights; no plan mutation. */
export function buildRoomLightingV45(plan: FloorPlan, maxLights = 16): RoomLightV45[] {
  const levels = plan.levels?.length ? plan.levels : [{
    id: plan.activeLevelId ?? 'ground', elevation: 0, height: 2.7,
    walls: plan.walls, spaces: plan.spaces,
  }];
  const budget = Math.max(0, Math.floor(Math.min(24, maxLights)));
  const result: RoomLightV45[] = [];
  for (const level of [...levels].sort((a,b) => a.elevation - b.elevation)) {
    // Prefer saved enclosed spaces where available; room detection handles imported plans.
    const spaces = (level.spaces ?? []).filter(usable);
    const polygons = spaces.length ? spaces.map(s => ({ id: s.id, points: s.boundary })) :
      detectPlanarRooms(level.walls).map(r => ({ id: r.id, points: r.points }));
    const valid = polygons.map(({id,points}) => {
      const area = polygonArea(points);
      return { id, point: interiorPointV45(points), area };
    }).filter(entry => entry.point !== null && entry.area >= 5 && entry.area < 1000)
      .sort((a,b) => b.area - a.area);
    const perLevel = Math.min(valid.length, Math.max(1, Math.ceil(budget / levels.length)));
    for (const room of valid.slice(0, perLevel)) {
      if (result.length >= budget) break;
      const point = room.point!;
      const h = Number.isFinite(level.height) && level.height > 1.8 ? level.height : 2.7;
      result.push({ id:`${level.id}/${room.id}`, levelId:level.id,
        x:point.x, y:level.elevation + h - .24, z:point.y,
        range:Math.max(4.2,Math.min(10,2.6*Math.sqrt(room.area))),
        intensity: Math.max(1.8, Math.min(3.7, 1.8 + room.area / 70)) });
    }
    if (result.length >= budget) break;
  }
  return result;
}

/** Split baseboards at floor-level doors so trim never bridges a doorway. */
export function baseboardRunsV45(length: number, doors: Array<{offset:number;width:number;sillHeight:number}>): Array<[number,number]> {
  if (!(length > .2)) return [];
  const cuts = doors.filter(d => d.sillHeight < .12 && d.width > .2)
    .map(d => [Math.max(0,d.offset-d.width/2-.04),Math.min(length,d.offset+d.width/2+.04)] as [number,number])
    .filter(([a,b]) => b>a).sort((a,b)=>a[0]-b[0]);
  const result:Array<[number,number]> = [];
  let cursor=0;
  for(const [a,b] of cuts) {
    if(a-cursor>.18) result.push([cursor,a]);
    cursor=Math.max(cursor,b);
  }
  if(length-cursor>.18)result.push([cursor,length]);
  return result;
}
