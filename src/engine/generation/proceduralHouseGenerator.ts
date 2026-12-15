import {openingWithinWallV71,centeredOpeningOffsetV71} from "../geometry/openingPlacementV71";
import {
  validateRoomDimensions,
} from "../architecture/roomDimensionStandards";

import { planPrivateWing } from "../architecture/privateWingPlanner";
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

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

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
  tier: HouseTier,
  bedrooms: number,
  bathrooms: number,
  seed: number
): Room[] {
  const deluxe = tier === "deluxe";
  const random = seeded(seed);

  // Public wing runs horizontally along the front.
  // Private wing extends rearward, creating the L footprint.
  // TECHUVO_DIMENSION_AWARE_ALLOCATION_V1
  const privateWidth = deluxe ? 9.4 : 8.2;
  const hallWidth = deluxe ? 2 : 1.8;
  const publicWidth = deluxe ? 11.5 : 9.2;
  const frontDepth = deluxe ? 12 : 10.5;

  const secondaryBedrooms = Math.max(0, bedrooms - 1);
  const secondaryBathrooms = Math.max(0, bathrooms - 1);



  const suiteDepth = deluxe ? 7.5 : 6.4;

  const privateWingLayout = planPrivateWing(
    secondaryBedrooms,
    secondaryBathrooms,
    deluxe
  );

  // Derive the building depth from real room dimensions.
  // Never compress bedrooms or bathrooms to fill a preset footprint.
  const totalPlannedDepth = privateWingLayout.depth + suiteDepth;
  const rearDepth = totalPlannedDepth - frontDepth;

  const rooms: Room[] = [];

  function add(
    name: string,
    zone: Zone,
    x: number,
    y: number,
    w: number,
    h: number
  ) {
    if (w < 0.8 || h < 0.8) {
      throw new Error(`Invalid dimensions for ${name}`);
    }

    rooms.push({
      id: `room-${rooms.length + 1}`,
      name,
      zone,
      x: round(x),
      y: round(y),
      w: round(w),
      h: round(h),
      material: materialFor(zone),
    });
  }

  const corridorX = privateWidth;
  const publicX = privateWidth + hallWidth;
  const totalDepth = frontDepth + rearDepth;

  // Continuous circulation spine.
  add(
    "Main Gallery",
    "circulation",
    corridorX,
    0,
    hallWidth,
    totalDepth
  );

  // The public wing is deliberately shallow.
  // It faces the entry and future courtyard.
  // Keep both public rooms within a 2:1 aspect ratio.
  const minimumPublicDepth = publicWidth / 2;
  const preferredKitchenDepth = frontDepth * (
    0.48 + random() * 0.04
  );
  const kitchenDepth = Math.max(
    minimumPublicDepth,
    Math.min(frontDepth - minimumPublicDepth, preferredKitchenDepth)
  );

  add(
    "Kitchen & Dining",
    "public",
    publicX,
    0,
    publicWidth,
    kitchenDepth
  );

  add(
    "Great Room",
    "public",
    publicX,
    kitchenDepth,
    publicWidth,
    frontDepth - kitchenDepth
  );

  // Primary suite is at the rear for privacy.
  // Its bedroom, ensuite, and walk-in closet
  // are separate architectural spaces.
  const suiteY = totalDepth - suiteDepth;
  const suiteServiceWidth = deluxe ? 3.3 : 2.9;

  add(
    "Primary Bedroom",
    "private",
    suiteServiceWidth,
    suiteY,
    privateWidth - suiteServiceWidth,
    suiteDepth
  );

  add(
    "Primary Ensuite",
    "service",
    0,
    suiteY,
    suiteServiceWidth,
    suiteDepth * 0.56
  );

  add(
    "Walk-in Closet",
    "private",
    0,
    suiteY + suiteDepth * 0.56,
    suiteServiceWidth,
    suiteDepth * 0.44
  );

  // Remaining private wing is partitioned into
  // secondary bedrooms and bathrooms.
  // TECHUVO_PRIVATE_WING_INTEGRATION_V1
  // Balanced private rooms with dedicated bathroom storage.
  const privatePlan = privateWingLayout;

  // Private-wing rooms retain their original planned dimensions.
  const depthScale = 1;

  for (const room of privatePlan.rooms) {
    const isStorage = room.name.startsWith("Storage ");

    // Keep the bathroom against the circulation gallery.
    // Storage occupies the remaining private-wing width.
    // Preserve bathroom/storage adjacency while filling the wing.
    const isBathroom = room.name.startsWith("Bathroom ");
    const bathroomWidth = deluxe ? 2.8 : 2.5;
    const x = isStorage
      ? 0
      : privateWidth - room.w;

    const width = isStorage
      ? privateWidth - bathroomWidth
      : room.w;

    const storageBoundary = privateWidth - bathroomWidth;

    if (isBathroom && Math.abs(x - storageBoundary) > 0.0001) {
      throw new Error("Bathroom/storage boundary mismatch");
    }

    if (/^Bedroom [2-9][0-9]*$/.test(room.name)) {
      const dressingWidth = privateWidth - room.w;

      add(
        room.name,
        room.zone,
        dressingWidth,
        room.y * depthScale,
        room.w,
        room.h * depthScale
      );

      add(
        room.name.replace("Bedroom", "Dressing Room"),
        "private",
        0,
        room.y * depthScale,
        dressingWidth,
        room.h * depthScale
      );
    } else {
      add(
        room.name,
        room.zone,
        x,
        room.y * depthScale,
        width,
        room.h * depthScale
      );
    }
  }

  // Attached garage is a separate wing adjoining
  // the public volume, rather than part of the
  // conditioned floor-area target.
  const garageWidth = deluxe ? 6.6 : 5.6;
  const garageDepth = deluxe ? 6.8 : 6.2;

  add(
    deluxe ? "Two-Car Garage" : "Attached Garage",
    "garage",
    publicX + publicWidth,
    0,
    garageWidth,
    garageDepth
  );

  return rooms;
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
        height: 2.8,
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
  const gallery = rooms.find(r => r.zone === "circulation");

  if (!gallery) {
    throw new Error("Circulation spine missing");
  }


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
      offset: round(centeredOpeningOffsetV71(length)),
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

  const primary = rooms.find(
    r => r.name === "Primary Bedroom"
  );

  if (!primary) {
    throw new Error("Primary bedroom missing");
  }

  // Preserve private-suite relationships.
  for (const name of [
    "Primary Ensuite",
    "Walk-in Closet"
  ]) {
    const suite = rooms.find(r => r.name === name);

    if (suite && !connectRooms(primary.id, suite.id, 0.8)) {
      throw new Error(`Suite access missing: ${name}`);
    }
  }

  // Dressing rooms are accessible only through their bedrooms.
  for (const dressing of rooms.filter(r =>
    /^Dressing Room [2-9][0-9]*$/.test(r.name)
  )) {
    const number = dressing.name.replace("Dressing Room ", "");
    const bedroom = rooms.find(r => r.name === `Bedroom ${number}`);

    if (!bedroom || !connectRooms(bedroom.id, dressing.id, 0.8)) {
      throw new Error(`Dressing room access missing: ${dressing.name}`);
    }
  }

  // Storage rooms connect through their associated bathrooms.
  for (const storage of rooms.filter(r => r.name.startsWith("Storage "))) {
    const number = storage.name.replace("Storage ", "");
    const bathroom = rooms.find(r => r.name === `Bathroom ${number}`);

    if (!bathroom || !connectRooms(bathroom.id, storage.id, 0.7)) {
      throw new Error("Storage access unavailable: " + storage.name);
    }
  }

  // Give every regular room its own direct gallery entrance.
  // Ensuite and closet remain private to the primary suite.
  for (const room of rooms) {
    if (
      room.id === gallery.id ||
      room.name === "Primary Ensuite" ||
      room.name === "Walk-in Closet" ||
      room.name.startsWith("Storage ") ||
      room.name.startsWith("Dressing Room ") ||
      room.zone === "garage"
    ) continue;

    if (!connectRooms(gallery.id, room.id, room.zone === "service" ? 0.7 : 0.8)) {
      throw new Error("Direct hallway access unavailable: " + room.name);
    }
  }

  // Garage must connect to a public living space.
  for (const garage of rooms.filter(r => r.zone === "garage")) {
    if (!rooms.filter(r => r.zone === "public")
      .some(r => connectRooms(garage.id, r.id, 0.8))) {
      throw new Error("Garage access unavailable: " + garage.name);
    }
  }

  // Front entrance must be an exterior gallery door.
  const entrances = edges
    .filter(e =>
      e.exterior &&
      e.adjacent.includes(gallery.id) &&
      Math.abs(e.wall.start.y) < EPS &&
      Math.abs(e.wall.end.y) < EPS
    )
    .sort((a, b) => wallLength(b.wall) - wallLength(a.wall));

  if (!entrances.some(e => place(e, "door", 1))) {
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
    const t = o.offset / len;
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
    if (room.zone === "circulation" || /closet|gallery|foyer/.test(name)) continue;
    type Box = { x: number; y: number; w: number; d: number };
    const occupied: Box[] = [];
    const placed: Record<string, Box> = {};
    const fits = (x: number, y: number, w: number, d: number): boolean => {
      if (x - w / 2 < room.x + margin - EPS || x + w / 2 > room.x + room.w - margin + EPS ||
          y - d / 2 < room.y + margin - EPS || y + d / 2 > room.y + room.h - margin + EPS) return false;
      // Reserve a 0.9 m radius at every doorway, including those on adjacent walls.
      if (doors.some(door => Math.hypot(Math.max(0, Math.abs(door.x - x) - w / 2),
        Math.max(0, Math.abs(door.y - y) - d / 2)) < 0.9)) return false;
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
      add("kitchen-island", "island", ["center"]);
      add("dining-table", "dining-table", ["south", "north", "east", "west"]);
      add(SCENE_ASSETS["premium.dining_chair_02"] ? "premium.dining_chair_02" : chair, "dining-chair", ["south", "north"]);
    } else if (/bath|ensuite/.test(name)) {
      add("bathroom-vanity", "vanity", ["north", "south", "west", "east"]);
      add(toilet, "toilet", ["south", "north", "east", "west"]);
    } else if (/garage/.test(name)) {
      add("modern-suv", "vehicle", ["center"]);
    }
  }
  return objects;
}

export function generateProceduralHouse(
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

  // Scale conditioned area toward the requested
  // package size. The garage is excluded.
  const conditionedArea = rooms
    .filter(r => r.zone !== "garage")
    .reduce((sum, r) => sum + r.w * r.h, 0);

  const defaultSqFt = deluxe ? 3300 : 2000;
  const minSqFt = deluxe ? 2500 : 1500;
  const maxSqFt = deluxe ? 4500 : 2500;

  const requestedSqFt = Math.max(
    minSqFt,
    Math.min(maxSqFt, options.squareFeet ?? defaultSqFt)
  );

  const targetSquareMeters = requestedSqFt / 10.7639104;

  // Preserve minimum architectural dimensions.
  // Square-footage targets must not shrink the planned footprint.
  const scale = Math.max(
    1,
    Math.sqrt(targetSquareMeters / conditionedArea)
  );

  rooms = rooms.map(r => ({
    ...r,
    x: round(r.x * scale),
    y: round(r.y * scale),
    w: round(r.w * scale),
    h: round(r.h * scale),
  }));

  diagnoseRoomDimensions(rooms);
  validateRooms(rooms);

  const edges = generateTopology(rooms);
  const openings = createOpenings(edges, rooms);

  // Reject openings that extend beyond their supporting wall.
  // This also protects generated layouts from invalid door/window geometry.
  for (const opening of openings) {
    const wall = edges.find(edge => edge.wall.id === opening.wallId)?.wall;
    if (!wall || !openingWithinWallV71(wallLength(wall),wall.height,opening)) {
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
    name: `${deluxe ? "Deluxe" : "Premium"} L-Shaped Residence`,
    units: "meters",
    walls: edges.map(e => e.wall),
    openings,
    spaces,
    sceneObjects: furnishRooms(rooms, openings, edges),
    createdAt: now,
    updatedAt: now,
  };
}
