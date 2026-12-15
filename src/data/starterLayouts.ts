import { generateProceduralHouse } from "../engine/generation/proceduralHouseGenerator";
import type { FloorPlan, Wall, Opening } from "../types/architecture";

export type StarterLayoutId =
  | "compact"
  | "family"
  | "estate";

export type StarterLayout = {
  id: StarterLayoutId;
  name: string;
  description: string;
  bedrooms: number;
  approximateArea: number;
  walls: Omit<Wall, "id">[];
  openings?: Array<
    Omit<Opening, "id" | "wallId"> & {
      wallIndex: number;
    }
  >;
};

function rectangle(
  x: number,
  y: number,
  width: number,
  depth: number,
  thickness = 0.15,
): Omit<Wall, "id">[] {
  const points = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + depth },
    { x, y: y + depth },
  ];

  return points.map((start, index) => ({
    start,
    end: points[(index + 1) % points.length],
    thickness,
    height: 2.7,
  }));
}

export const starterLayouts: StarterLayout[] = [
  {
    id: "compact",
    name: "Compact Residence",
    description: "A simple one-bedroom home to make your own.",
    bedrooms: 1,
    approximateArea: 48,
    walls: [
      ...rectangle(0, 0, 8, 6),

      // Main partition: separates living space
      // from the bedroom and bathroom.
      {
        start: { x: 5.5, y: 0 },
        end: { x: 5.5, y: 6 },
        thickness: 0.12,
        height: 2.7,
      },

      // Divides the private side into two rooms.
      {
        start: { x: 5.5, y: 3 },
        end: { x: 8, y: 3 },
        thickness: 0.12,
        height: 2.7,
      },
    ],
    openings: [
      // Main entrance along the bottom wall.
      {
        wallIndex: 0,
        type: "door",
        offset: 2.2,
        width: 0.9,
        height: 2.1,
        sillHeight: 0,
      },

      // Bedroom entrance from the living area.
      {
        wallIndex: 4,
        type: "door",
        offset: 1.5,
        width: 0.9,
        height: 2.1,
        sillHeight: 0,
      },

      // Bathroom entrance from the living area.
      {
        wallIndex: 4,
        type: "door",
        offset: 4.5,
        width: 0.9,
        height: 2.1,
        sillHeight: 0,
      },

      // Living room window.
      {
        wallIndex: 3,
        type: "window",
        offset: 3,
        width: 1.2,
        height: 1.2,
        sillHeight: 0.9,
      },

      // Bedroom window.
      {
        wallIndex: 1,
        type: "window",
        offset: 1.5,
        width: 1.2,
        height: 1.2,
        sillHeight: 0.9,
      },

      // Bathroom window.
      {
        wallIndex: 1,
        type: "window",
        offset: 4.5,
        width: 1.2,
        height: 1.2,
        sillHeight: 0.9,
      },
    ],
  },
  {
    id: "family",
    name: "Modern Family Home",
    description: "A spacious starting point for everyday living.",
    bedrooms: 2,
    approximateArea: 96,
    walls: rectangle(0, 0, 12, 8),
  },
  {
    id: "estate",
    name: "Luxury Residence",
    description: "A larger footprint with room to explore possibilities.",
    bedrooms: 4,
    approximateArea: 240,
    walls: rectangle(0, 0, 20, 12),
  },
];

export function createPlanFromLayout(
  layoutId: StarterLayoutId,
): FloorPlan {
  if (layoutId === "family" || layoutId === "estate") {
    const tier = layoutId === "family" ? "premium" : "deluxe";

    let bedrooms = tier === "premium" ? 3 : 5;
    let bathrooms = tier === "premium" ? 2 : 3;
    let seed = tier === "premium" ? 42 : 84;

    try {
      const raw = localStorage.getItem(
        "techuvo-home-configuration-v1"
      );

      if (raw) {
        const config = JSON.parse(raw) as {
          packageId?: string;
          bedrooms?: number;
          bathrooms?: number;
          seed?: number;
        };

        if (config.packageId === tier) {
          if (Number.isInteger(config.bedrooms)) {
            bedrooms = config.bedrooms!;
          }

          if (Number.isInteger(config.bathrooms)) {
            bathrooms = config.bathrooms!;
          }

          if (Number.isInteger(config.seed)) {
            seed = config.seed!;
          }
        }
      }
    } catch {
      console.warn(
        "Invalid saved home configuration; using defaults."
      );
    }

    return generateProceduralHouse({
      tier,
      bedrooms,
      bathrooms,
      seed,
    });
  }

  const layout = starterLayouts.find(
    (item) => item.id === layoutId,
  );

  if (!layout) {
    throw new Error(`Unknown starter layout: ${layoutId}`);
  }

  const now = new Date().toISOString();

  const wallIds = layout.walls.map(() => crypto.randomUUID());

  return {
    sceneObjects: [],
    id: crypto.randomUUID(),
    name: layout.name,
    units: "meters",
    walls: layout.walls.map((wall, index) => ({
      ...wall,
      id: wallIds[index],
    })),
    openings: (layout.openings ?? []).map((opening) => {
      const { wallIndex, ...properties } = opening;

      const wall = layout.walls[wallIndex];

      if (!wall) {
        throw new Error(
          `Invalid wall index ${wallIndex} in ${layout.id}`
        );
      }

      return {
        ...properties,
        id: crypto.randomUUID(),
        wallId: wallIds[wallIndex],
      };
    }),
    createdAt: now,
    updatedAt: now,
  };
}
