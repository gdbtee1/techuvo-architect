import {
  validateRoomDimensions,
} from "../architecture/roomDimensionStandards";

import { SCENE_ASSETS } from "../../data/sceneAssets";
import type { SceneObject } from "../../types/sceneObjects";
import type {
  FloorPlan,
  Point2D,
  Wall,
  Opening,
  ArchitecturalSpace,
  FloorMaterialId,
} from "../../types/architecture";

export type HouseTier = "premium" | "deluxe";

export interface HouseGeneratorOptions {
  tier: HouseTier;
  seed?: number;
  bedrooms?: number;
  bathrooms?: number;
  squareFeet?: number;
}

type Zone = "public" | "private" | "service" | "circulation" | "garage";

interface Room {
  id: string;
  name: string;
  zone: Zone;
  x: number;
  y: number;
  w: number;
  h: number;
  material: FloorMaterialId;
}

interface Edge {
  wall: Wall;
  adjacent: string[];
  exterior: boolean;
}

const EPS = 0.00001;

const materialFor = (zone: Zone): FloorMaterialId =>
  zone === "service" ? "ceramic-tile" :
  zone === "garage" ? "concrete-polished" :
  "oak-natural";

const round = (n: number) => Math.round(n * 10000) / 10000;

const pt = (x: number, y: number): Point2D => ({
  x: round(x),
  y: round(y),
});


function rect(room: Room): Point2D[] {
  return [
    pt(room.x, room.y),
    pt(room.x + room.w, room.y),
    pt(room.x + room.w, room.y + room.h),
    pt(room.x, room.y + room.h),
  ];
}

function contains(room: Room, x: number, y: number) {
  return x > room.x + EPS &&
    x < room.x + room.w - EPS &&
    y > room.y + EPS &&
    y < room.y + room.h - EPS;
}

function planRooms(
  _tier: HouseTier,
  bedrooms: number,
  bathrooms: number,
  _seed: number
): Room[] {
  if (bedrooms !== 4 || bathrooms !== 3) {
    throw new Error("Curated residence currently supports exactly 4 bedrooms and 3 bathrooms");
  }

  // Fixed architectural concept, in meters.
  // Front of house is at y=0.
  // Room coordinates share exact boundaries for wall generation.
  const specifications: Array<{
    name: string;
    zone: Zone;
    x: number;
    y: number;
    w: number;
    h: number;
  }> = [
    { name: "Primary Bedroom", zone: "private", x: 0, y: 0, w: 6, h: 6 },
    { name: "Primary Ensuite", zone: "service", x: 0, y: 6, w: 3.5, h: 3.75 },
    { name: "Walk-in Closet", zone: "private", x: 3.5, y: 6, w: 2.5, h: 3.75 },

    { name: "Great Room", zone: "public", x: 6, y: 0, w: 7.75, h: 6.25 },
    { name: "Kitchen & Dining", zone: "public", x: 6, y: 6.25, w: 7.75, h: 6.25 },

    { name: "Bedroom 2", zone: "private", x: 13.75, y: 0, w: 5, h: 4.375 },
    { name: "Bedroom 3", zone: "private", x: 18.75, y: 0, w: 5, h: 4.375 },
    { name: "Bedroom 4", zone: "private", x: 18.75, y: 6.875, w: 5, h: 5 },

    { name: "Bedroom Hall", zone: "circulation", x: 13.75, y: 4.375, w: 10, h: 2.5 },
    { name: "Bathroom 2", zone: "service", x: 13.75, y: 6.875, w: 2.625, h: 3.75 },
    { name: "Bathroom 3", zone: "service", x: 16.375, y: 6.875, w: 2.375, h: 3.75 },

    { name: "Foyer", zone: "circulation", x: 6, y: 12.5, w: 3.75, h: 3.125 },
    { name: "Mudroom", zone: "service", x: 9.75, y: 12.5, w: 4, h: 3.125 },
    { name: "Two-Car Garage", zone: "garage", x: 13.75, y: 11.875, w: 8.125, h: 8.125 },
  ];

  return specifications.map((r, index) => ({
    id: `room-${index + 1}`,
    name: r.name,
    zone: r.zone,
    x: r.x,
    y: r.y,
    w: r.w,
    h: r.h,
    material: materialFor(r.zone),
  }));
}

function generateTopology(rooms: Room[]) {
  // Global subdivision of every room boundary.
  // This prevents long walls from passing through
  // intersections with shorter partition walls.
  const xs = [...new Set(
    rooms.flatMap(r => [round(r.x), round(r.x + r.w)])
  )].sort((a, b) => a - b);

  const ys = [...new Set(
    rooms.flatMap(r => [round(r.y), round(r.y + r.h)])
  )].sort((a, b) => a - b);

  const edges: Edge[] = [];

  function owner(x: number, y: number) {
    return rooms.find(r => contains(r, x, y));
  }

  function addEdge(
    a: Point2D,
    b: Point2D,
    left?: Room,
    right?: Room
  ) {
    if (left?.id === right?.id) return;
    if (!left && !right) return;

    // Ignore numerical fragments created by boundary subdivision.
    // These are not usable architectural wall segments.
    const segmentLength = Math.hypot(
      b.x - a.x,
      b.y - a.y
    );

    if (segmentLength < 0.01) return;

    const exterior = !left || !right;

    edges.push({
      wall: {
        id: `wall-${edges.length + 1}`,
        start: a,
        end: b,
        thickness: exterior ? 0.24 : 0.12,
        height: 3.2,
      },
      adjacent: [left?.id, right?.id].filter(
        (id): id is string => Boolean(id)
      ),
      exterior,
    });
  }

  // Vertical cell boundaries.
  for (const x of xs) {
    for (let i = 0; i < ys.length - 1; i++) {
      const y1 = ys[i];
      const y2 = ys[i + 1];
      const mid = (y1 + y2) / 2;

      const left = owner(x - 0.001, mid);
      const right = owner(x + 0.001, mid);

      addEdge(pt(x, y1), pt(x, y2), left, right);
    }
  }

  // Horizontal cell boundaries.
  for (const y of ys) {
    for (let i = 0; i < xs.length - 1; i++) {
      const x1 = xs[i];
      const x2 = xs[i + 1];
      const mid = (x1 + x2) / 2;

      const above = owner(mid, y - 0.001);
      const below = owner(mid, y + 0.001);

      addEdge(pt(x1, y), pt(x2, y), above, below);
    }
  }

  // Merge collinear neighboring segments only when they
  // separate the exact same rooms. Preserve true junctions.
  const merged: Edge[] = [];

  for (const edge of edges) {
    const a = edge.wall.start;
    const b = edge.wall.end;
    const vertical = Math.abs(a.x - b.x) < EPS;

    const previous = merged.find(candidate => {
      const p = candidate.wall.start;
      const q = candidate.wall.end;
      const sameOrientation = vertical
        ? Math.abs(p.x - q.x) < EPS
        : Math.abs(p.y - q.y) < EPS;

      const sameRooms =
        candidate.adjacent.length === edge.adjacent.length &&
        candidate.adjacent.every(id => edge.adjacent.includes(id));

      const sameProperties =
        candidate.exterior === edge.exterior &&
        candidate.wall.thickness === edge.wall.thickness &&
        candidate.wall.height === edge.wall.height;

      const continuous = vertical
        ? Math.abs(p.x - a.x) < EPS &&
          Math.abs(q.y - a.y) < EPS
        : Math.abs(p.y - a.y) < EPS &&
          Math.abs(q.x - a.x) < EPS;

      return sameOrientation && sameRooms &&
        sameProperties && continuous;
    });

    if (previous) {
      previous.wall.end = { ...b };
    } else {
      merged.push({
        ...edge,
        wall: {
          ...edge.wall,
          start: { ...a },
          end: { ...b }
        },
        adjacent: [...edge.adjacent]
      });
    }
  }

  return merged.map((edge, index) => ({
    ...edge,
    wall: {
      ...edge.wall,
      id: `wall-${index + 1}`
    }
  }));
}

function wallLength(w: Wall) {
  return Math.hypot(
    w.end.x - w.start.x,
    w.end.y - w.start.y
  );
}


function createOpenings(
  edges: Edge[],
  rooms: Room[]
): Opening[] {
  const openings: Opening[] = [];
  const used = new Set<string>();
  const byName = new Map(rooms.map(room => [room.name, room]));

  const connections = new Map<string, Set<string>>(
    rooms.map(r => [r.id, new Set<string>()])
  );

  function connect(a: string, b: string) {
    connections.get(a)!.add(b);
    connections.get(b)!.add(a);
  }

  function place(
    edge: Edge,
    type: "door" | "window",
    width: number
  ): boolean {
    const length = wallLength(edge.wall);

    if (
      used.has(edge.wall.id) ||
      length < width + 0.3
    ) {
      return false;
    }

    used.add(edge.wall.id);

    openings.push({
      id: `${type}-${openings.length + 1}`,
      wallId: edge.wall.id,
      type,
      offset: round((length - width) / 2),
      width,
      height: type === "door" ? 2.1 : 1.3,
      sillHeight: type === "door" ? 0 : 0.9,
    });

    return true;
  }

  const internalEdges = edges
    .filter(e => !e.exterior && e.adjacent.length === 2)
    .sort((a, b) => wallLength(b.wall) - wallLength(a.wall));

  function findShared(
    a: string,
    b: string
  ): Edge[] {
    return internalEdges.filter(e =>
      e.adjacent.includes(a) &&
      e.adjacent.includes(b)
    );
  }

  function connectRooms(
    a: string,
    b: string,
    width = 0.9
  ): boolean {
    if (connections.get(a)?.has(b)) return true;

    for (const edge of findShared(a, b)) {
      if (place(edge, "door", width)) {
        connect(a, b);
        return true;
      }
    }

    return false;
  }

  // Curated circulation: connections are architectural requirements.
  const requiredConnections: Array<[string, string, number]> = [
    ["Foyer", "Kitchen & Dining", 1.0],

    ["Great Room", "Primary Bedroom", 0.9],
    ["Great Room", "Bedroom Hall", 0.9],
    ["Bedroom Hall", "Bedroom 2", 0.9],
    ["Bedroom Hall", "Bedroom 3", 0.9],
    ["Bedroom Hall", "Bedroom 4", 0.9],
    ["Bedroom Hall", "Bathroom 2", 0.8],
    ["Bedroom Hall", "Bathroom 3", 0.8],
    ["Primary Bedroom", "Primary Ensuite", 0.8],
    ["Primary Bedroom", "Walk-in Closet", 0.8],
    ["Kitchen & Dining", "Mudroom", 0.9],
    ["Mudroom", "Two-Car Garage", 0.9],
  ];

  for (const [first, second, width] of requiredConnections) {
    const a = byName.get(first);
    const b = byName.get(second);

    if (!a || !b || !connectRooms(a.id, b.id, width)) {
      if (a && b) {
        console.error("[Curated Door Diagnostic]", {
          from: first,
          to: second,
          requestedWidth: width,
          sharedWalls: findShared(a.id, b.id).map(edge => ({
            wallId: edge.wall.id,
            start: edge.wall.start,
            end: edge.wall.end,
            length: wallLength(edge.wall),
            alreadyUsed: used.has(edge.wall.id),
          })),
        });
      }

      throw new Error(`Required architectural connection missing: ${first} -> ${second}`);
    }
  }

  // Front entrance: south-facing exterior wall of the foyer.
  const foyer = byName.get("Foyer");

  if (!foyer) throw new Error("Foyer missing");

  const entrances = edges.filter(edge =>
    edge.exterior &&
    edge.adjacent.includes(foyer.id) &&
    Math.abs(edge.wall.start.y - (foyer.y + foyer.h)) < EPS &&
    Math.abs(edge.wall.end.y - (foyer.y + foyer.h)) < EPS
  );

  if (!entrances.some(edge => place(edge, "door", 1.0))) {
    throw new Error("Unable to create front entrance");
  }

  // Add exterior windows after door routes are established.
  for (const room of rooms) {
    if (
      room.zone === "circulation" ||
      room.zone === "garage"
    ) {
      continue;
    }

    const candidates = edges
      .filter(e =>
        e.exterior &&
        e.adjacent.includes(room.id) &&
        !used.has(e.wall.id)
      )
      .sort((a, b) => wallLength(b.wall) - wallLength(a.wall));

    for (const edge of candidates) {
      if (place(edge, "window", 1.3)) break;
    }
  }

  return openings;
}

// TECHUVO_REAL_WORLD_DIMENSION_DIAGNOSTICS_V1
function diagnoseRoomDimensions(rooms: Room[]): void {
  const failures = rooms
    .map(room =>
      validateRoomDimensions(room.name, room.w, room.h)
    )
    .filter(result => !result.valid);

  if (failures.length === 0) {
    console.info(
      "[Techuvo Architect] All generated rooms meet planning dimensions."
    );
    return;
  }

  console.group(
    `[Techuvo Architect] ${failures.length} rooms fail dimensional planning standards`
  );

  for (const result of failures) {
    console.warn({
      room: result.roomName,
      widthMeters: result.width,
      depthMeters: result.depth,
      areaSquareFeet: Math.round(result.areaSquareFeet),
      violations: result.violations,
    });
  }

  console.groupEnd();
}

function validateRooms(rooms: Room[]) {
  for (const room of rooms) {
    if (room.w < 0.8 || room.h < 0.8) {
      throw new Error(`Undersized space: ${room.name}`);
    }
  }

  // Axis-aligned room overlap validation.
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i];
      const b = rooms[j];

      const overlapX = Math.min(
        a.x + a.w,
        b.x + b.w
      ) - Math.max(a.x, b.x);

      const overlapY = Math.min(
        a.y + a.h,
        b.y + b.h
      ) - Math.max(a.y, b.y);

      if (overlapX > 0.001 && overlapY > 0.001) {
        throw new Error(
          `Room overlap: ${a.name} / ${b.name}`
        );
      }
    }
  }
}

/** Deterministic, room-aware layouts. Keep the central circulation zone clear. */
function furnishRooms(rooms: Room[], openings: Opening[], edges: Edge[]): SceneObject[] {
  const objects: SceneObject[] = [];
  const wallById = new Map(edges.map(edge => [edge.wall.id, edge.wall]));
  const doors = openings.filter(o => o.type === "door").flatMap(o => {
    const wall = wallById.get(o.wallId);
    if (!wall) return [];
    const len = wallLength(wall);
    if (len < EPS) return [];
    const t = (o.offset + o.width / 2) / len;
    return [{ x: wall.start.x + (wall.end.x - wall.start.x) * t,
      y: wall.start.y + (wall.end.y - wall.start.y) * t }];
  });
  const margin = 0.35;
  const spacing = 0.28;
  const assetFor = (pattern: RegExp): string | undefined =>
    Object.values(SCENE_ASSETS).find(a => pattern.test(a.name.toLowerCase()) && !!a.modelUrl)?.id;
  const sideTable = SCENE_ASSETS["premium.ClassicNightstand_01"] ? "premium.ClassicNightstand_01" : assetFor(/side table|bedside|nightstand/);
  const toilet = assetFor(/^(?:toilet|toilet square)$/);
  const chair = SCENE_ASSETS["premium.modern_arm_chair_01"] ? "premium.modern_arm_chair_01" : assetFor(/arm chair/);
  const coffee = SCENE_ASSETS["premium.modern_coffee_table_01"] ? "premium.modern_coffee_table_01" : assetFor(/coffee table/);
  const plant = SCENE_ASSETS["premium.potted_plant_02"] ? "premium.potted_plant_02" : assetFor(/potted plant/);

  for (const room of rooms) {
    const name = room.name.toLowerCase();
    if ((room.zone === "circulation" && !/foyer/.test(name)) || /gallery/.test(name)) continue;
    type Box = { x: number; y: number; w: number; d: number };
    const occupied: Box[] = [];
    const placed: Record<string, Box> = {};
    const fits = (x: number, y: number, w: number, d: number): boolean => {
      // Built-in bathroom fixtures are installed near walls.
      // Other furniture retains the standard perimeter margin.
      const wallMargin = /bath|ensuite/.test(name) ? 0.05 : margin;

      if (x - w / 2 < room.x + wallMargin - EPS || x + w / 2 > room.x + room.w - wallMargin + EPS ||
          y - d / 2 < room.y + wallMargin - EPS || y + d / 2 > room.y + room.h - wallMargin + EPS) return false;
      // Only doors on this room's boundary constrain its furniture.
      const roomDoors = doors.filter(door =>
        door.x >= room.x - EPS &&
        door.x <= room.x + room.w + EPS &&
        door.y >= room.y - EPS &&
        door.y <= room.y + room.h + EPS &&
        (
          Math.abs(door.x - room.x) < EPS ||
          Math.abs(door.x - (room.x + room.w)) < EPS ||
          Math.abs(door.y - room.y) < EPS ||
          Math.abs(door.y - (room.y + room.h)) < EPS
        )
      );

      if (roomDoors.some(door =>
        Math.hypot(
          Math.max(0, Math.abs(door.x - x) - w / 2),
          Math.max(0, Math.abs(door.y - y) - d / 2)
        ) < 0.9
      )) return false;
      return !occupied.some(other =>
        Math.abs(other.x - x) < (other.w + w) / 2 + spacing &&
        Math.abs(other.y - y) < (other.d + d) / 2 + spacing);
    };
    const place = (assetId: string | undefined, label: string, candidates: Array<[number, number]>): boolean => {
      if (!assetId) return false;
      const asset = SCENE_ASSETS[assetId];
      if (!asset) return false;
      const { width: w, depth: d } = asset.dimensions;
      for (const [x, y] of candidates) {
        if (!fits(x, y, w, d)) continue;
        objects.push({ id: `furn-${room.id}-${label}`, assetId,
          position: { x: round(x), y: round(y) }, rotation: 0,
          scale: { x: 1, y: 1, z: 1 } });
        const box = { x, y, w, d };
        occupied.push(box);
        placed[label] = box;
        return true;
      }
      return false;
    };
    const candidates = (w: number, d: number, mode: "north" | "south" | "west" | "east" | "center"): Array<[number, number]> => {
      const cx = room.x + room.w / 2, cy = room.y + room.h / 2;
      const left = room.x + margin + w / 2, right = room.x + room.w - margin - w / 2;
      const top = room.y + margin + d / 2, bottom = room.y + room.h - margin - d / 2;
      if (mode === "north") return [[cx, top], [room.x + room.w * 0.35, top], [room.x + room.w * 0.65, top]];
      if (mode === "south") return [[cx, bottom], [room.x + room.w * 0.35, bottom], [room.x + room.w * 0.65, bottom]];
      if (mode === "west") return [[left, cy], [left, room.y + room.h * 0.35], [left, room.y + room.h * 0.65]];
      if (mode === "east") return [[right, cy], [right, room.y + room.h * 0.35], [right, room.y + room.h * 0.65]];
      return [[cx, cy], [room.x + room.w * 0.35, cy], [room.x + room.w * 0.65, cy]];
    };
    const add = (id: string | undefined, label: string, modes: Array<"north" | "south" | "west" | "east" | "center">) => {
      if (!id || !SCENE_ASSETS[id]) return;
      const { width, depth } = SCENE_ASSETS[id].dimensions;
      place(id, label, modes.flatMap(mode => candidates(width, depth, mode)));
    };

    if (/bedroom/.test(name)) {
      add("queen-bed", "bed", ["north", "south", "west", "east"]);
      const bed = placed.bed;
      if (bed && sideTable && SCENE_ASSETS[sideTable]) {
        const a = SCENE_ASSETS[sideTable];
        const delta = bed.w / 2 + a.dimensions.width / 2 + spacing + 0.05;
        place(sideTable, "nightstand-left", [[bed.x - delta, bed.y], [bed.x - delta, bed.y - 0.4]]);
        place(sideTable, "nightstand-right", [[bed.x + delta, bed.y], [bed.x + delta, bed.y - 0.4]]);
      }
      add(plant, "plant", ["south", "east"]);
    } else if (/great room|living/.test(name)) {
      add("modern-sofa", "sofa", ["north", "south", "west", "east"]);
      const sofa = placed.sofa;
      if (sofa && coffee && SCENE_ASSETS[coffee]) {
        const a = SCENE_ASSETS[coffee];
        const distance = sofa.d / 2 + a.dimensions.depth / 2 + 0.5;
        place(coffee, "coffee-table", [[sofa.x, sofa.y + distance], [sofa.x, sofa.y - distance]]);
      }
      add(chair, "armchair", ["east", "west", "south"]);
      add(plant, "plant", ["south", "north"]);
    } else if (/kitchen/.test(name)) {

      // Search the dining zone instead of relying on four fixed positions.
      const diningAsset = SCENE_ASSETS["dining-table"];
      if (!diningAsset) {
        throw new Error("Required dining table asset is missing");
      }

      const { width: dw, depth: dd } = diningAsset.dimensions;
      const diningPositions: Array<[number, number]> = [];

      for (
        let y = room.y + room.h - margin - dd / 2;
        y >= room.y + margin + dd / 2 - EPS;
        y -= 0.2
      ) {
        for (
          let x = room.x + margin + dw / 2;
          x <= room.x + room.w - margin - dw / 2 + EPS;
          x += 0.2
        ) {
          diningPositions.push([round(x), round(y)]);
        }
      }

        // Search for a complete table-and-chair arrangement.
        const diningChairId = SCENE_ASSETS["premium.dining_chair_02"]
          ? "premium.dining_chair_02"
          : chair;

        if (!diningChairId || !SCENE_ASSETS[diningChairId]) {
          throw new Error("Dining chair asset unavailable");
        }

        const chairAsset = SCENE_ASSETS[diningChairId];
        const cw = chairAsset.dimensions.width;
        const cd = chairAsset.dimensions.depth;
        const seatGap = spacing + 0.08;

        let diningPlaced = false;

        // Try the island in different kitchen zones before committing.
        const islandAsset = SCENE_ASSETS["kitchen-island"];
        if (!islandAsset) {
          throw new Error("Required kitchen island asset is missing");
        }

        const islandCandidates = [
          ...candidates(islandAsset.dimensions.width, islandAsset.dimensions.depth, "north"),
          ...candidates(islandAsset.dimensions.width, islandAsset.dimensions.depth, "west"),
          ...candidates(islandAsset.dimensions.width, islandAsset.dimensions.depth, "east"),
          ...candidates(islandAsset.dimensions.width, islandAsset.dimensions.depth, "south"),
          ...candidates(islandAsset.dimensions.width, islandAsset.dimensions.depth, "center"),
        ];

        for (const [ix, iy] of islandCandidates) {
          const initialObjects = objects.length;
          const initialOccupied = occupied.length;

          if (!place("kitchen-island", "island", [[ix, iy]])) continue;

          for (const [x, y] of diningPositions) {
            if (!fits(x, y, dw, dd)) continue;

            const seats: Array<[string, number, number]> = [
              ["north", x, y - dd / 2 - cd / 2 - seatGap],
              ["south", x, y + dd / 2 + cd / 2 + seatGap],
              ["west", x - dw / 2 - cw / 2 - seatGap, y],
              ["east", x + dw / 2 + cw / 2 + seatGap, y],
            ];

            occupied.push({ x, y, w: dw, d: dd });
            const validSeats = seats.filter(([, sx, sy]) =>
              fits(sx, sy, cw, cd)
            );
            occupied.pop();

            if (validSeats.length < 2) continue;

            const objectCount = objects.length;
            const occupiedCount = occupied.length;

            if (!place("dining-table", "dining-table", [[x, y]])) continue;

            let chairCount = 0;
            for (const [label, sx, sy] of validSeats) {
              if (place(diningChairId, "dining-chair-" + label, [[sx, sy]])) {
                chairCount++;
              }
            }

            if (chairCount >= 2) {
              diningPlaced = true;
              break;
            }

            objects.length = objectCount;
            occupied.length = occupiedCount;
            delete placed["dining-table"];
            for (const [label] of seats) {
              delete placed["dining-chair-" + label];
            }
          }

          if (diningPlaced) break;

          objects.length = initialObjects;
          occupied.length = initialOccupied;
          delete placed.island;
        }

        if (!diningPlaced) {
          throw new Error(
            "No dining table arrangement accommodates two chairs: " +
            room.name
          );
        }
    } else if (/bath|ensuite/.test(name)) {
      const bathingAsset = /primary ensuite/.test(name)
        ? "library.kenney.furniture.bathtub"
        : /bathroom 2/.test(name)
          ? "library.kenney.furniture.shower"
          : "library.kenney.furniture.showerround";

      const fixtureIds = [
        bathingAsset,
        "bathroom-vanity",
        toilet,
      ];

      if (fixtureIds.some(id => !id || !SCENE_ASSETS[id])) {
        throw new Error("Missing bathroom fixture asset: " + room.name);
      }

      const labels = ["bathing", "vanity", "toilet"];

      const fixturePositions = (id: string): Array<[number, number]> => {
        const asset = SCENE_ASSETS[id];
        const { width: w, depth: d } = asset.dimensions;
        const positions: Array<[number, number]> = [];

        // Bathroom fixtures may be installed close to room walls.
        // Keep this consistent with the bathroom-specific fits() rule.
        const fixtureMargin = 0.05;
        const minX = room.x + fixtureMargin + w / 2;
        const maxX = room.x + room.w - fixtureMargin - w / 2;
        const minY = room.y + fixtureMargin + d / 2;
        const maxY = room.y + room.h - fixtureMargin - d / 2;

        // Try wall-adjacent positions before interior positions.
        for (let y = minY; y <= maxY + EPS; y += 0.15) {
          for (let x = minX; x <= maxX + EPS; x += 0.15) {
            positions.push([round(x), round(y)]);
          }
        }

        return positions.sort((a, b) => {
          const wallDistance = ([x, y]: [number, number]) =>
            Math.min(
              x - w / 2 - room.x,
              room.x + room.w - x - w / 2,
              y - d / 2 - room.y,
              room.y + room.h - y - d / 2
            );
          return wallDistance(a) - wallDistance(b);
        });
      };

      const initialObjectCount = objects.length;

      const search = (index: number): boolean => {
        if (index === fixtureIds.length) return true;

        const id = fixtureIds[index]!;
        const label = labels[index];
        const positions = fixturePositions(id);

        for (const [x, y] of positions) {
          if (!place(id, label, [[x, y]])) continue;

          if (search(index + 1)) return true;

          // Undo unsuccessful placement and try another position.
          objects.pop();
          occupied.pop();
          delete placed[label];
        }

        return false;
      };

      if (!search(0)) {
        if (objects.length !== initialObjectCount || occupied.length) {
          throw new Error("Bathroom placement rollback failed");
        }
        throw new Error(
          "No collision-free three-fixture bathroom layout: " + room.name
        );
      }
    } else if (/walk-in closet/.test(name)) {
      add("premium.Shelf_01", "closet-shelf", ["north", "south", "west", "east"]);
    } else if (/mudroom/.test(name)) {
      add("library.kenney.furniture.benchcushion", "mudroom-bench", ["north", "south", "west", "east"]);
    } else if (/garage/.test(name)) {
      add("modern-suv", "vehicle", ["center"]);
    }
  }
  return objects;
}

export function generateLuxuryResidentialHouse(
  options: HouseGeneratorOptions
): FloorPlan {
  const deluxe = options.tier === "deluxe";
  const seed = options.seed ?? 42;

  const bedrooms = Math.max(
    1,
    Math.min(
      deluxe ? 6 : 4,
      options.bedrooms ?? (deluxe ? 5 : 3)
    )
  );

  const bathrooms = Math.max(
    1,
    Math.min(
      deluxe ? 5 : 3,
      options.bathrooms ?? (deluxe ? 3 : 2)
    )
  );

  let rooms = planRooms(
    options.tier,
    bedrooms,
    bathrooms,
    seed
  );

  // Curated blueprints preserve their designed dimensions.
  // Do not independently scale room coordinates or wall boundaries.
  // Future size variations will use separately validated layouts.

  diagnoseRoomDimensions(rooms);
  const dimensionFailures = rooms.map(r => validateRoomDimensions(r.name, r.w, r.h)).filter(r => !r.valid);
  if (dimensionFailures.length) throw new Error("Invalid room dimensions: " + dimensionFailures.map(r => r.roomName + " (" + r.violations.join(", ") + ")").join("; "));
  validateRooms(rooms);

  const edges = generateTopology(rooms);

  // TECHUVO_LUXURY_OPEN_PLAN_V1
  // Keep the two architectural spaces independently editable,
  // but remove their shared full-height partition.
  const greatRoom = rooms.find(r => r.name === "Great Room");
  const kitchen = rooms.find(r => r.name === "Kitchen & Dining");

  if (!greatRoom || !kitchen) {
    throw new Error("Luxury open-plan spaces missing");
  }

  // TECHUVO_LUXURY_OPEN_CONNECTION_V2
  // The public spaces share an unobstructed boundary.
  // Their connection does not require a door.
  const sharedOpenEdges = edges.filter(edge =>
    !edge.exterior &&
    edge.adjacent.includes(greatRoom.id) &&
    edge.adjacent.includes(kitchen.id)
  );

  if (
    sharedOpenEdges.length === 0 ||
    sharedOpenEdges.reduce(
      (total, edge) => total + wallLength(edge.wall), 0
    ) < 3
  ) {
    throw new Error(
      "Luxury great room and kitchen must share a substantial open boundary"
    );
  }

  const openPlanEdges = edges.filter(edge =>
    !sharedOpenEdges.includes(edge)
  );

  // The opening generator must receive only the remaining walls.
  const openings = createOpenings(openPlanEdges, rooms);

  // Reject openings that extend beyond their supporting wall.
  // This also protects generated layouts from invalid door/window geometry.
  for (const opening of openings) {
    const wall = edges.find(edge => edge.wall.id === opening.wallId)?.wall;
    if (!wall || opening.offset < 0 ||
        opening.offset + opening.width > (wall ? wallLength(wall) : 0) + 0.001) {
      throw new Error(`Generated opening outside wall: ${opening.id}`);
    }
  }

  const spaces: ArchitecturalSpace[] = rooms.map(r => ({
    id: r.id,
    name: r.name,
    kind: r.zone === "garage" ? "garage" : "interior",
    boundary: rect(r),
    floor: {
      materialId: r.material,
      rotation: 0,
      scale: 1,
    },
    elevation: 0,
    visible: true,
    source: "manual",
    confidence: 1,
  }));

  const now = new Date().toISOString();

  return {
    id: `architect-v3-${options.tier}-${seed}`,
    name: `${deluxe ? "Deluxe" : "Premium"} Spacious Luxury Residence`,
    units: "meters",
    walls: openPlanEdges.map(e => e.wall),
    openings,
    spaces,
    sceneObjects: furnishRooms(rooms, openings, openPlanEdges),
    createdAt: now,
    updatedAt: now,
  };
}
