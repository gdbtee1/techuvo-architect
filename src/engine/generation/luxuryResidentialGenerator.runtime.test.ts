import { describe, expect, it } from "vitest";
import { generateLuxuryResidentialHouse } from "./luxuryResidentialGenerator";

describe("Spacious luxury residence", () => {
  it("generates a valid open-concept architectural plan", () => {
    const plan = generateLuxuryResidentialHouse({
      tier: "deluxe",
      bedrooms: 4,
      bathrooms: 3,
      seed: 42,
    });

    const spaces = plan.spaces ?? [];
    const great = spaces.find(s => s.name === "Great Room");
    const kitchen = spaces.find(s => s.name === "Kitchen & Dining");

    expect(great).toBeDefined();
    expect(kitchen).toBeDefined();

    const bounds = (points: { x: number; y: number }[]) => ({
      minX: Math.min(...points.map(p => p.x)),
      maxX: Math.max(...points.map(p => p.x)),
      minY: Math.min(...points.map(p => p.y)),
      maxY: Math.max(...points.map(p => p.y)),
    });

    const a = bounds(great!.boundary);
    const b = bounds(kitchen!.boundary);

    const sharedHorizontal =
      Math.abs(a.maxY - b.minY) < 0.001 ||
      Math.abs(b.maxY - a.minY) < 0.001;

    const sharedVertical =
      Math.abs(a.maxX - b.minX) < 0.001 ||
      Math.abs(b.maxX - a.minX) < 0.001;

    const overlapX = Math.max(
      0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX)
    );
    const overlapY = Math.max(
      0, Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY)
    );

    const sharedLength = sharedHorizontal ? overlapX :
      sharedVertical ? overlapY : 0;

    expect(sharedLength).toBeGreaterThanOrEqual(3);

    const obstructingWalls = plan.walls.filter(w => {
      const horizontal =
        Math.abs(w.start.y - w.end.y) < 0.001 &&
        (Math.abs(w.start.y - a.maxY) < 0.001 &&
         Math.abs(w.start.y - b.minY) < 0.001 ||
         Math.abs(w.start.y - b.maxY) < 0.001 &&
         Math.abs(w.start.y - a.minY) < 0.001);

      const vertical =
        Math.abs(w.start.x - w.end.x) < 0.001 &&
        (Math.abs(w.start.x - a.maxX) < 0.001 &&
         Math.abs(w.start.x - b.minX) < 0.001 ||
         Math.abs(w.start.x - b.maxX) < 0.001 &&
         Math.abs(w.start.x - a.minX) < 0.001);

      const overlap = horizontal
        ? Math.max(0, Math.min(w.start.x, w.end.x, a.maxX, b.maxX) -
          Math.max(Math.min(w.start.x, w.end.x), a.minX, b.minX))
        : vertical
        ? Math.max(0, Math.min(w.start.y, w.end.y, a.maxY, b.maxY) -
          Math.max(Math.min(w.start.y, w.end.y), a.minY, b.minY))
        : 0;

      return (horizontal || vertical) && overlap > 0.001;
    });

    expect(obstructingWalls).toHaveLength(0);

    const wallIds = new Set(plan.walls.map(w => w.id));
    for (const opening of plan.openings) {
      expect(wallIds.has(opening.wallId)).toBe(true);
    }

    expect(plan.walls.length).toBeGreaterThan(0);
    expect(plan.walls.every(w => w.height === 3.2)).toBe(true);

    console.log("Luxury rooms:", spaces.length);
    console.log("Luxury walls:", plan.walls.length);
    console.log("Luxury openings:", plan.openings.length);
    console.log("Open-plan boundary:", sharedLength, "meters");
    console.log("Obstructing walls:", obstructingWalls.length);
  });
});
