import type {
  BuildingLevel,
  FloorPlan,
  Point2D,
} from "../types/architecture";

export type BuildingFloorGeometry = {
  levelId: string;
  name: string;
  elevation: number;
  wallHeight: number;
  slabThickness: number;
  slabBottom: number;
  slabTop: number;
  footprint: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    depth: number;
  } | null;
};

export const DEFAULT_SLAB_THICKNESS = 0.25;

function calculateFootprint(
  points: Point2D[],
): BuildingFloorGeometry["footprint"] {
  if (!points.length) return null;

  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    depth: maxY - minY,
  };
}

export function getBuildingFloorGeometry(
  plan: FloorPlan,
  slabThickness = DEFAULT_SLAB_THICKNESS,
): BuildingFloorGeometry[] {
  const levels: BuildingLevel[] =
    plan.levels?.length
      ? plan.levels
      : [{
          id: plan.id,
          name: "Ground Floor",
          index: 0,
          elevation: 0,
          height: 2.8,
          walls: plan.walls,
          openings: plan.openings,
          sceneObjects: plan.sceneObjects ?? [],
        }];

  return [...levels]
    .sort((a, b) => a.elevation - b.elevation)
    .map((level) => {
      const active = level.id === plan.activeLevelId;

      const walls = active ? plan.walls : level.walls;

      const points = walls.flatMap((wall) => [
        wall.start,
        wall.end,
      ]);

      return {
        levelId: level.id,
        name: level.name,
        elevation: level.elevation,
        wallHeight: Math.max(
          0,
          level.height - slabThickness,
        ),
        slabThickness,
        slabBottom: level.elevation - slabThickness,
        slabTop: level.elevation,
        footprint: calculateFootprint(points),
      };
    });
}
