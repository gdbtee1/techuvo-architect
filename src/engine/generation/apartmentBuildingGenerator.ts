import type {
  FloorPlan,
  Wall,
  Opening,
  BuildingLevel,
} from "../../types/architecture";

type Point = { x: number; y: number };

type Room = {
  id: string;
  name: string;
  level: number;
  bounds: { x: number; y: number; width: number; depth: number };
};

type ApartmentSpecification = {
  plan: FloorPlan;
  rooms: Room[];
  issues: string[];
};

const uid = () => crypto.randomUUID();

function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function makeWall(
  start: Point,
  end: Point,
  height = 3,
  thickness = 0.18
): Wall {
  return {
    id: uid(),
    start,
    end,
    height,
    thickness,
  };
}

function makeOpening(
  wall: Wall,
  type: "door" | "window",
  offset: number,
  width: number,
  height: number,
  sillHeight = 0
): Opening {
  return {
    id: uid(),
    wallId: wall.id,
    type,
    offset,
    width,
    height,
    sillHeight,
  };
}

function rectangle(
  walls: Wall[],
  x: number,
  y: number,
  width: number,
  depth: number,
  height = 3
): [Wall, Wall, Wall, Wall] {
  const result: [Wall, Wall, Wall, Wall] = [
    makeWall({ x, y }, { x: x + width, y }, height),
    makeWall(
      { x: x + width, y },
      { x: x + width, y: y + depth },
      height
    ),
    makeWall(
      { x: x + width, y: y + depth },
      { x, y: y + depth },
      height
    ),
    makeWall({ x, y: y + depth }, { x, y }, height),
  ];

  walls.push(...result);
  return result;
}

function generateLevel(index: number) {
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  const buildingWidth = 24;
  const buildingDepth = 14;
  const floorHeight = 3.2;

  const exterior = rectangle(
    walls,
    0,
    0,
    buildingWidth,
    buildingDepth,
    floorHeight
  );

  // Shared central corridor, 2.4 meters wide.
  const corridorSouth = makeWall(
    { x: 0, y: 5.8 },
    { x: 24, y: 5.8 },
    floorHeight,
    0.15
  );

  const corridorNorth = makeWall(
    { x: 0, y: 8.2 },
    { x: 24, y: 8.2 },
    floorHeight,
    0.15
  );

  walls.push(corridorSouth, corridorNorth);

  // Divide the building into two apartment wings.
  const centerSouth = makeWall(
    { x: 12, y: 0 },
    { x: 12, y: 5.8 }
  );

  const centerNorth = makeWall(
    { x: 12, y: 8.2 },
    { x: 12, y: 14 }
  );

  walls.push(centerSouth, centerNorth);

  // Interior apartment partitions.
  const partitions = [
    makeWall({ x: 5, y: 0 }, { x: 5, y: 5.8 }),
    makeWall({ x: 19, y: 0 }, { x: 19, y: 5.8 }),
    makeWall({ x: 5, y: 8.2 }, { x: 5, y: 14 }),
    makeWall({ x: 19, y: 8.2 }, { x: 19, y: 14 }),
  ];

  walls.push(...partitions);

  // Four room zones on each side of the corridor.
  const zones = [
    { name: "Southwest Living", x: 0, y: 0, w: 5, d: 5.8 },
    { name: "Southwest Bedroom", x: 5, y: 0, w: 7, d: 5.8 },
    { name: "Southeast Bedroom", x: 12, y: 0, w: 7, d: 5.8 },
    { name: "Southeast Living", x: 19, y: 0, w: 5, d: 5.8 },
    { name: "Northwest Living", x: 0, y: 8.2, w: 5, d: 5.8 },
    { name: "Northwest Bedroom", x: 5, y: 8.2, w: 7, d: 5.8 },
    { name: "Northeast Bedroom", x: 12, y: 8.2, w: 7, d: 5.8 },
    { name: "Northeast Living", x: 19, y: 8.2, w: 5, d: 5.8 },
  ];

  for (const zone of zones) {
    rooms.push({
      id: uid(),
      name: zone.name,
      level: index,
      bounds: {
        x: zone.x,
        y: zone.y,
        width: zone.w,
        depth: zone.d,
      },
    });
  }

  rooms.push({
    id: uid(),
    name: "Shared Corridor",
    level: index,
    bounds: {
      x: 0,
      y: 5.8,
      width: 24,
      depth: 2.4,
    },
  });

  // Apartment entrances from the common corridor.
  openings.push(
    makeOpening(corridorSouth, "door", 2.1, 1, 2.2),
    makeOpening(corridorSouth, "door", 20.8, 1, 2.2),
    makeOpening(corridorNorth, "door", 2.1, 1, 2.2),
    makeOpening(corridorNorth, "door", 20.8, 1, 2.2)
  );

  // Interior doors between living and sleeping zones.
  for (const wall of partitions) {
    openings.push(makeOpening(wall, "door", 2.4, 0.9, 2.1));
  }

  // Exterior glazing on opposite facades.
  openings.push(
    makeOpening(exterior[0], "window", 2, 2, 1.5, 0.9),
    makeOpening(exterior[0], "window", 8, 2, 1.5, 0.9),
    makeOpening(exterior[0], "window", 15, 2, 1.5, 0.9),
    makeOpening(exterior[0], "window", 20, 2, 1.5, 0.9),
    makeOpening(exterior[2], "window", 2, 2, 1.5, 0.9),
    makeOpening(exterior[2], "window", 8, 2, 1.5, 0.9),
    makeOpening(exterior[2], "window", 15, 2, 1.5, 0.9),
    makeOpening(exterior[2], "window", 20, 2, 1.5, 0.9)
  );

  // Main building entrance at ground level.
  if (index === 0) {
    openings.push(
      makeOpening(exterior[3], "door", 5.8, 1.5, 2.4)
    );
  }

  const level: BuildingLevel = {
    id: uid(),
    name: `Level ${String(index + 1).padStart(2, "0")}`,
    index,
    elevation: index * floorHeight,
    height: floorHeight,
    walls,
    openings,
    sceneObjects: [],
  };

  return { level, rooms };
}

function validateLevels(levels: BuildingLevel[]): string[] {
  const issues: string[] = [];

  for (const level of levels) {
    const wallIds = new Set(level.walls.map((wall) => wall.id));

    for (const wall of level.walls) {
      if (distance(wall.start, wall.end) < 0.2) {
        issues.push(`${level.name}: zero-length or short wall`);
      }
    }

    for (const opening of level.openings) {
      const wall = level.walls.find(
        (candidate) => candidate.id === opening.wallId
      );

      if (!wall || !wallIds.has(opening.wallId)) {
        issues.push(`${level.name}: opening without a valid wall`);
        continue;
      }

      if (
        opening.offset < 0 ||
        opening.offset + opening.width > distance(wall.start, wall.end)
      ) {
        issues.push(`${level.name}: opening exceeds wall length`);
      }

      if (opening.sillHeight + opening.height > wall.height) {
        issues.push(`${level.name}: opening exceeds wall height`);
      }
    }
  }

  return issues;
}

export function generateApartmentBuilding(): ApartmentSpecification {
  const generated = [0, 1, 2].map(generateLevel);
  const levels = generated.map((item) => item.level);
  const rooms = generated.flatMap((item) => item.rooms);
  const ground = levels[0];
  const now = new Date().toISOString();

  const plan: FloorPlan = {
    id: uid(),
    name: "Modern Three-Story Apartment Building",
    units: "meters",
    walls: ground.walls,
    openings: ground.openings,
    sceneObjects: ground.sceneObjects,
    levels,
    activeLevelId: ground.id,
    createdAt: now,
    updatedAt: now,
  };

  return {
    plan,
    rooms,
    issues: validateLevels(levels),
  };
}
