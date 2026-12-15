import { describe, it, expect } from "vitest";
import { generateProceduralHouse } from "./curatedResidentialGenerator";

describe("Curated 4BR/3BA residence", () => {
  it("generates a complete architectural plan", () => {
    const plan = generateProceduralHouse({
      tier: "deluxe",
      bedrooms: 4,
      bathrooms: 3,
    });

    console.log("\n=== CURATED RESIDENCE ===");
    console.log("Rooms:", plan.spaces?.length);
    console.log("Walls:", plan.walls.length);
    console.log("Doors:", plan.openings.filter(o => o.type === "door").length);
    console.log("Windows:", plan.openings.filter(o => o.type === "window").length);
    console.log("Furniture:", plan.sceneObjects.length);
    console.log("Room names:", plan.spaces?.map(s => s.name).join(", "));

    expect(plan.spaces?.length).toBe(14);
    expect(plan.walls.length).toBeGreaterThan(0);
    expect(plan.openings.filter(o => o.type === "door").length).toBeGreaterThanOrEqual(14);
  });
});

describe("Curated residence accessibility", () => {
  it("connects every room through actual doors", () => {
    const plan = generateProceduralHouse({
      tier: "deluxe",
      bedrooms: 4,
      bathrooms: 3,
    });

    const spaces = plan.spaces ?? [];
    const graph = new Map<string, Set<string>>(
      spaces.map(s => [s.id, new Set<string>()])
    );

    const contains = (
      space: (typeof spaces)[number],
      x: number,
      y: number
    ) => {
      const xs = space.boundary.map(p => p.x);
      const ys = space.boundary.map(p => p.y);

      return (
        x > Math.min(...xs) + 0.001 &&
        x < Math.max(...xs) - 0.001 &&
        y > Math.min(...ys) + 0.001 &&
        y < Math.max(...ys) - 0.001
      );
    };

    for (const opening of plan.openings.filter(o => o.type === "door")) {
      const wall = plan.walls.find(w => w.id === opening.wallId);
      expect(wall, `Missing wall for ${opening.id}`).toBeDefined();
      if (!wall) continue;

      const length = Math.hypot(
        wall.end.x - wall.start.x,
        wall.end.y - wall.start.y
      );

      expect(opening.offset).toBeGreaterThanOrEqual(0);
      expect(opening.offset + opening.width).toBeLessThanOrEqual(length + 0.001);

      const t = (opening.offset + opening.width / 2) / length;
      const x = wall.start.x + (wall.end.x - wall.start.x) * t;
      const y = wall.start.y + (wall.end.y - wall.start.y) * t;

      const dx = (wall.end.x - wall.start.x) / length;
      const dy = (wall.end.y - wall.start.y) / length;

      const sideA = spaces.find(s =>
        contains(s, x - dy * 0.05, y + dx * 0.05)
      );

      const sideB = spaces.find(s =>
        contains(s, x + dy * 0.05, y - dx * 0.05)
      );

      if (sideA && sideB && sideA.id !== sideB.id) {
        graph.get(sideA.id)?.add(sideB.id);
        graph.get(sideB.id)?.add(sideA.id);
      }
    }

    const foyer = spaces.find(s => s.name === "Foyer");
    expect(foyer).toBeDefined();
    if (!foyer) return;

    const visited = new Set<string>();
    const queue = [foyer.id];

    while (queue.length) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;

      visited.add(current);

      for (const neighbor of graph.get(current) ?? []) {
        if (!visited.has(neighbor)) queue.push(neighbor);
      }
    }

    const unreachable = spaces
      .filter(s => !visited.has(s.id))
      .map(s => s.name);

    console.log("Reachable rooms:", visited.size, "/", spaces.length);
    console.log("Unreachable rooms:", unreachable);

    expect(unreachable).toEqual([]);
  });
});

// TECHUVO_FURNITURE_INVENTORY_AUDIT
describe("Curated residence furniture inventory", () => {
  it("reports furniture assigned to every room", () => {
    const plan = generateProceduralHouse({
      tier: "deluxe",
      bedrooms: 4,
      bathrooms: 3,
    });

    const rows = (plan.spaces ?? []).map(space => {
      const xs = space.boundary.map(p => p.x);
      const ys = space.boundary.map(p => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);

      const objects = plan.sceneObjects.filter(obj =>
        obj.position.x >= minX &&
        obj.position.x <= maxX &&
        obj.position.y >= minY &&
        obj.position.y <= maxY
      );

      return {
        room: space.name,
        furnitureCount: objects.length,
        assets: objects.map(obj => obj.assetId).join(", ") || "NONE",
      };
    });

    console.table(rows);

    expect(rows.length).toBe(14);
  });
});
