import type {
  FloorPlan,
  Wall,
  Opening,
  ArchitecturalSpace,
  Point2D,
} from "../types/architecture";

type Material = ArchitecturalSpace["floor"]["materialId"];

type Zone = {
  id: string;
  name: string;
  material: Material;
};

type HomeSpec = {
  name: string;
  xs: number[];
  ys: number[];
  grid: string[][];
  zones: Zone[];
  entrance: { side: "bottom" | "top"; column: number };
};

const PREMIUM: HomeSpec = {
  name: "Premium | Modern Family Residence",
  xs: [0, 3.5, 7, 11, 15],
  ys: [0, 3.5, 7.5, 12],
  grid: [
    ["bed2", "bath", "kitchen", "kitchen"],
    ["bed2", "hall", "living", "living"],
    ["bed3", "hall", "living", "living"],
  ],
  zones: [
    { id: "bed2", name: "Bedroom Two", material: "oak-natural" },
    { id: "bed3", name: "Bedroom Three", material: "oak-natural" },
    { id: "bath", name: "Bathroom", material: "ceramic-tile" },
    { id: "hall", name: "Entrance Hall", material: "oak-natural" },
    { id: "kitchen", name: "Kitchen", material: "ceramic-tile" },
    { id: "living", name: "Open Living & Dining", material: "oak-natural" },
  ],
  entrance: { side: "bottom", column: 1 },
};

const DELUXE: HomeSpec = {
  name: "Deluxe | Contemporary Luxury Residence",
  xs: [0, 3.5, 7, 11, 15.5, 20],
  ys: [0, 4, 8, 12, 16],
  grid: [
    ["office", "foyer", "great", "great", "kitchen"],
    ["guest", "hall", "great", "great", "dining"],
    ["bed2", "hall", "hall", "hall", "primary"],
    ["bed3", "bath", "laundry", "bath2", "primary"],
  ],
  zones: [
    { id: "office", name: "Private Office", material: "oak-dark" },
    { id: "foyer", name: "Entrance Foyer", material: "marble-white" },
    { id: "great", name: "Grand Living Room", material: "oak-natural" },
    { id: "kitchen", name: "Chef's Kitchen", material: "marble-white" },
    { id: "guest", name: "Guest Suite", material: "oak-natural" },
    { id: "hall", name: "Central Gallery", material: "oak-natural" },
    { id: "dining", name: "Formal Dining", material: "oak-natural" },
    { id: "bed2", name: "Bedroom Two", material: "oak-natural" },
    { id: "bed3", name: "Bedroom Three", material: "oak-natural" },
    { id: "primary", name: "Primary Suite", material: "oak-dark" },
    { id: "bath", name: "Guest Bathroom", material: "marble-white" },
    { id: "bath2", name: "Primary Bathroom", material: "marble-white" },
    { id: "laundry", name: "Laundry & Utility", material: "ceramic-tile" },
  ],
  entrance: { side: "bottom", column: 1 },
};

function p(x: number, y: number): Point2D {
  return { x, y };
}

function key(x: number, y: number): string {
  return `${x},${y}`;
}

function buildHome(spec: HomeSpec): FloorPlan {
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const spaces: ArchitecturalSpace[] = [];

  const rows = spec.grid.length;
  const cols = spec.grid[0].length;

  if (
    spec.xs.length !== cols + 1 ||
    spec.ys.length !== rows + 1 ||
    spec.grid.some(row => row.length !== cols)
  ) {
    throw new Error("Invalid residential layout dimensions.");
  }

  const zoneMap = new Map(spec.zones.map(zone => [zone.id, zone]));

  type Segment = {
    start: Point2D;
    end: Point2D;
    left: string;
    right: string;
    exterior: boolean;
  };

  const segments: Segment[] = [];

  function addSegment(
    start: Point2D,
    end: Point2D,
    left: string,
    right: string,
  ) {
    if (left === right) return;

    segments.push({
      start,
      end,
      left,
      right,
      exterior: left === "outside" || right === "outside",
    });
  }

  // Create boundaries only between different spaces.
  // Adjacent cells in the same space have no dividing wall.
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const current = spec.grid[row][col];

      if (!zoneMap.has(current)) {
        throw new Error(`Unknown residential zone: ${current}`);
      }

      const x0 = spec.xs[col];
      const x1 = spec.xs[col + 1];
      const y0 = spec.ys[row];
      const y1 = spec.ys[row + 1];

      if (row === 0) {
        addSegment(
          p(x0, y0),
          p(x1, y0),
          "outside",
          current,
        );
      }

      if (col === 0) {
        addSegment(
          p(x0, y0),
          p(x0, y1),
          "outside",
          current,
        );
      }

      const right = col + 1 < cols
        ? spec.grid[row][col + 1]
        : "outside";

      const below = row + 1 < rows
        ? spec.grid[row + 1][col]
        : "outside";

      addSegment(
        p(x1, y0),
        p(x1, y1),
        current,
        right,
      );

      addSegment(
        p(x0, y1),
        p(x1, y1),
        current,
        below,
      );
    }
  }

  // Merge adjacent collinear segments that separate the same zones.
  // This creates longer architectural walls instead of a cell grid.
  const grouped = new Map<string, Segment[]>();

  for (const segment of segments) {
    const horizontal = segment.start.y === segment.end.y;
    const axis = horizontal ? "h" : "v";
    const coordinate = horizontal
      ? segment.start.y
      : segment.start.x;

    const pair = [segment.left, segment.right].sort().join("|");
    const groupKey = `${axis}:${coordinate}:${pair}`;

    const group = grouped.get(groupKey) ?? [];
    group.push(segment);
    grouped.set(groupKey, group);
  }

  const merged: Segment[] = [];

  for (const group of grouped.values()) {
    const horizontal = group[0].start.y === group[0].end.y;

    group.sort((a, b) =>
      horizontal
        ? a.start.x - b.start.x
        : a.start.y - b.start.y
    );

    let current = { ...group[0] };

    for (const next of group.slice(1)) {
      const continuous = horizontal
        ? Math.abs(current.end.x - next.start.x) < 0.001
        : Math.abs(current.end.y - next.start.y) < 0.001;

      if (continuous) {
        current.end = next.end;
      } else {
        merged.push(current);
        current = { ...next };
      }
    }

    merged.push(current);
  }

  function addOpening(
    wall: Wall,
    type: "door" | "window",
    requestedWidth: number,
  ) {
    const length = Math.hypot(
      wall.end.x - wall.start.x,
      wall.end.y - wall.start.y,
    );

    const width = Math.min(requestedWidth, length - 0.8);

    if (width < 0.65) return;

    openings.push({
      id: crypto.randomUUID(),
      wallId: wall.id,
      type,
      offset: (length - width) / 2,
      width,
      height: type === "door" ? 2.2 : 1.55,
      sillHeight: type === "door" ? 0 : 0.8,
    });
  }

  // Create actual wall objects from merged zone boundaries.
  const boundaryWalls: {
    wall: Wall;
    segment: Segment;
  }[] = [];

  for (const segment of merged) {
    const wall: Wall = {
      id: crypto.randomUUID(),
      start: segment.start,
      end: segment.end,
      thickness: segment.exterior ? 0.24 : 0.13,
      height: 3.05,
    };

    walls.push(wall);
    boundaryWalls.push({ wall, segment });
  }

  // Connect rooms through shared partitions.
  // Exterior boundaries receive glazing instead.
  for (const item of boundaryWalls) {
    if (!item.segment.exterior) {
      addOpening(item.wall, "door", 0.95);
    } else {
      addOpening(item.wall, "window", 1.8);
    }
  }

  // Replace the selected exterior window with the main entrance.
  const entranceX0 = spec.xs[spec.entrance.column];
  const entranceX1 = spec.xs[spec.entrance.column + 1];
  const entranceY = spec.entrance.side === "bottom"
    ? spec.ys[rows]
    : spec.ys[0];

  const entrance = boundaryWalls.find(({ segment }) => {
    if (!segment.exterior) return false;

    const horizontal = segment.start.y === segment.end.y;

    if (!horizontal) return false;
    if (Math.abs(segment.start.y - entranceY) > 0.001) return false;

    return segment.start.x <= entranceX0 + 0.001 &&
      segment.end.x >= entranceX1 - 0.001;
  });

  if (entrance) {
    const index = openings.findIndex(
      opening => opening.wallId === entrance.wall.id,
    );

    if (index >= 0) openings.splice(index, 1);

    addOpening(entrance.wall, "door", 1.35);
  }

  // Trace every room's perimeter from its occupied cells.
  // This also supports L-shaped halls and irregular room boundaries.
  for (const zone of spec.zones) {
    const edges: { a: Point2D; b: Point2D }[] = [];

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (spec.grid[row][col] !== zone.id) continue;

        const x0 = spec.xs[col];
        const x1 = spec.xs[col + 1];
        const y0 = spec.ys[row];
        const y1 = spec.ys[row + 1];

        const above = row > 0 ? spec.grid[row - 1][col] : null;
        const below = row + 1 < rows ? spec.grid[row + 1][col] : null;
        const left = col > 0 ? spec.grid[row][col - 1] : null;
        const right = col + 1 < cols ? spec.grid[row][col + 1] : null;

        if (above !== zone.id) edges.push({ a: p(x0,y0), b: p(x1,y0) });
        if (right !== zone.id) edges.push({ a: p(x1,y0), b: p(x1,y1) });
        if (below !== zone.id) edges.push({ a: p(x1,y1), b: p(x0,y1) });
        if (left !== zone.id) edges.push({ a: p(x0,y1), b: p(x0,y0) });
      }
    }

    if (!edges.length) continue;

    const boundary: Point2D[] = [edges[0].a];
    let cursor = edges[0].b;
    const remaining = edges.slice(1);
    let guard = 0;

    while (
      key(cursor.x, cursor.y) !== key(boundary[0].x, boundary[0].y) &&
      guard++ < 100
    ) {
      boundary.push(cursor);

      const index = remaining.findIndex(edge =>
        key(edge.a.x, edge.a.y) === key(cursor.x, cursor.y)
      );

      if (index < 0) {
        throw new Error(`Incomplete boundary for ${zone.name}`);
      }

      cursor = remaining[index].b;
      remaining.splice(index, 1);
    }

    if (guard >= 100) {
      throw new Error(`Boundary traversal failed for ${zone.name}`);
    }

    // Remove unnecessary points on straight edges.
    const simplified = boundary.filter((point, index) => {
      const previous = boundary[
        (index - 1 + boundary.length) % boundary.length
      ];
      const next = boundary[(index + 1) % boundary.length];

      const cross =
        (point.x - previous.x) * (next.y - point.y) -
        (point.y - previous.y) * (next.x - point.x);

      return Math.abs(cross) > 0.0001;
    });

    spaces.push({
      id: crypto.randomUUID(),
      name: zone.name,
      kind: "interior",
      boundary: simplified,
      floor: {
        materialId: zone.material,
        rotation: 0,
        scale: 1,
      },
      elevation: 0,
      visible: true,
      source: "imported",
      confidence: 1,
    });
  }

  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    name: spec.name,
    units: "meters",
    walls,
    openings,
    spaces,
    sceneObjects: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createCompleteHomePlan(
  id: "family" | "estate",
): FloorPlan {
  return buildHome(id === "family" ? PREMIUM : DELUXE);
}
