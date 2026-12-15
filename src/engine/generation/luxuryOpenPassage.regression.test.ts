import { describe, expect, it } from "vitest";
import { generateLuxuryResidentialHouse } from "./luxuryResidentialGenerator";
import { createBuildingFromFloorPlan } from "../core/architecturalEngine";

describe("Luxury open-passage connectivity regression", () => {
  const generate = () =>
    generateLuxuryResidentialHouse({
      tier: "deluxe",
      bedrooms: 4,
      bathrooms: 3,
      seed: 42,
    });

  const getRooms = (plan: ReturnType<typeof generate>) => {
    const level = createBuildingFromFloorPlan(plan).levels[0];
    const kitchen = level.rooms.find(r => r.name === "Kitchen & Dining");
    const great = level.rooms.find(r => r.name === "Great Room");

    expect(kitchen).toBeDefined();
    expect(great).toBeDefined();

    return { kitchen: kitchen!, great: great! };
  };

  it("connects rooms through an unobstructed open passage", () => {
    const { kitchen, great } = getRooms(generate());

    expect(kitchen.connectedRoomIds).toContain(great.id);
    expect(great.connectedRoomIds).toContain(kitchen.id);
  });

  it("does not connect rooms through a solid partition", () => {
    const plan = generate();
    const spaces = plan.spaces ?? [];

    const kitchen = spaces.find(s => s.name === "Kitchen & Dining");
    const great = spaces.find(s => s.name === "Great Room");

    expect(kitchen).toBeDefined();
    expect(great).toBeDefined();

    const xs = great!.boundary.map(p => p.x);
    const ys = great!.boundary.map(p => p.y);

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const boundaryY = Math.max(...ys);

    const wall = {
      ...plan.walls[0],
      id: "regression-solid-partition",
      start: { x: minX, y: boundaryY },
      end: { x: maxX, y: boundaryY },
    };

    plan.walls = [...plan.walls, wall];

    const { kitchen: k, great: g } = getRooms(plan);

    expect(k.connectedRoomIds).not.toContain(g.id);
    expect(g.connectedRoomIds).not.toContain(k.id);
  });

  it("keeps the entire original luxury residence reachable", () => {
    const building = createBuildingFromFloorPlan(generate());

    expect(building.validation.valid).toBe(true);
    expect(
      building.validation.issues.filter(i => i.severity === "error")
    ).toHaveLength(0);
  });
});
