import type { Wall, Opening } from "../../types/architecture";
import { openingWithinWallV71 } from "./openingPlacementV71";

export interface RectangularWallSection {
  x: number;
  y: number;
  width: number;
  height: number;
  thickness: number;
}

export function rectangularWallSections(
  wall: Wall,
  openings: Opening[]
): RectangularWallSection[] {
  const length = Math.hypot(
    wall.end.x - wall.start.x,
    wall.end.y - wall.start.y
  );

  if (length < 0.01) return [];

  const sections: RectangularWallSection[] = [];

  const add = (
    start: number,
    end: number,
    bottom: number,
    top: number
  ) => {
    if (end - start <= 0.005 || top - bottom <= 0.005) {
      return;
    }

    sections.push({
      x: (start + end) / 2 - length / 2,
      y: (bottom + top) / 2,
      width: end - start,
      height: top - bottom,
      thickness: wall.thickness
    });
  };

  const cuts = openings
    .filter(opening =>
      opening.wallId === wall.id &&
      openingWithinWallV71(length,wall.height,opening)
    )
    .sort((a, b) => a.offset - b.offset);

  let cursor = 0;

  for (const opening of cuts) {
    const left = opening.offset - opening.width / 2;
    const right = opening.offset + opening.width / 2;

    if (left < cursor - 0.001) continue;

    add(cursor, left, 0, wall.height);
    add(left, right, 0, opening.sillHeight);
    add(
      left,
      right,
      opening.sillHeight + opening.height,
      wall.height
    );

    cursor = right;
  }

  add(cursor, length, 0, wall.height);

  return sections;
}
