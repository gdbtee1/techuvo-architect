import type { Opening, Point2D, Wall } from "../../types/architecture";

export type OpeningHandleV42 = "move" | "width" | "height" | "sill";
export type OpeningDimensionsV42 = Pick<Opening, "offset" | "width" | "height" | "sillHeight">;

export function wallLengthV42(wall: Wall): number {
  return Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
}

export function positionAlongWallV42(wall: Wall, point: Point2D): number {
  const length = wallLengthV42(wall);
  if (length < 1e-6) return 0;
  return ((point.x - wall.start.x) * (wall.end.x - wall.start.x) +
    (point.y - wall.start.y) * (wall.end.y - wall.start.y)) / length;
}

export function openingDragCandidateV42(
  opening: Opening,
  handle: OpeningHandleV42,
  along: number,
  elevation: number,
): OpeningDimensionsV42 {
  const dimensions: OpeningDimensionsV42 = {
    offset: opening.offset,
    width: opening.width,
    height: opening.height,
    sillHeight: opening.sillHeight,
  };
  if (handle === "move") dimensions.offset = along;
  if (handle === "width") dimensions.width = Math.max(0.3, 2 * Math.abs(along - opening.offset));
  if (handle === "height") dimensions.height = Math.max(0.3, elevation - opening.sillHeight);
  if (handle === "sill" && opening.type === "window") dimensions.sillHeight = Math.max(0, elevation);
  return dimensions;
}

export function validOpeningCandidateV42(
  wall: Wall,
  opening: Opening,
  dimensions: OpeningDimensionsV42,
  siblings: Opening[],
): boolean {
  const len = wallLengthV42(wall);
  const { offset, width, height, sillHeight } = dimensions;
  if (wall.curveControl || ![offset, width, height, sillHeight].every(Number.isFinite)) return false;
  if (width < 0.3 || height < 0.3 || sillHeight < 0 || (opening.type === "door" && sillHeight !== 0)) return false;
  if (offset - width / 2 < 0.15 - 1e-6 || offset + width / 2 > len - 0.15 + 1e-6) return false;
  if (sillHeight + height > wall.height + 1e-6) return false;
  return !siblings.some(other => other.id !== opening.id && other.wallId === wall.id &&
    offset - width / 2 < other.offset + other.width / 2 + 0.15 &&
    offset + width / 2 > other.offset - other.width / 2 - 0.15);
}

export function wallResizeCandidateV42(wall: Wall, endAlong: number, openings: Opening[]): Wall | null {
  const len = wallLengthV42(wall);
  if (wall.curveControl || len < 0.1 || endAlong < 0.3 || endAlong > 1000 || !Number.isFinite(endAlong)) return null;
  if (openings.some(o => o.wallId === wall.id && o.offset + o.width / 2 + 0.15 > endAlong)) return null;
  return { ...wall, end: {
    x: wall.start.x + ((wall.end.x - wall.start.x) / len) * endAlong,
    y: wall.start.y + ((wall.end.y - wall.start.y) / len) * endAlong,
  } };
}
