
import { describe, expect, it } from "vitest";
import {
  createBuildingFromFloorPlan,
  detectExteriorEntranceRooms,
  analyzeBuildingAccessibility,
} from "./architecturalEngine";
import { generateProceduralHouse } from "../generation/proceduralHouseGenerator";

function makeHouse() {
  return generateProceduralHouse({
    tier: "premium",
    bedrooms: 3,
    bathrooms: 2,
    seed: 42,
    squareFeet: 2500,
  });
}

describe("automatic exterior entrance detection", () => {
  it("identifies the main gallery entrance", () => {
    const building = createBuildingFromFloorPlan(
      makeHouse(),
      "prebuilt"
    );

    const level = building.levels[0];

    const gallery = level.rooms.find(
      room => room.name === "Main Gallery"
    );

    expect(gallery).toBeDefined();

    expect(
      detectExteriorEntranceRooms(level)
    ).toContain(gallery!.id);
  });

  it("finds all rooms reachable from outside", () => {
    const building = createBuildingFromFloorPlan(
      makeHouse(),
      "prebuilt"
    );

    const result = analyzeBuildingAccessibility(
      building.levels[0]
    );

    expect(result.fullyConnected).toBe(true);
    expect(result.unreachableRoomIds).toEqual([]);
  });

  it("detects a missing exterior entrance", () => {
    const plan = makeHouse();

    const building = createBuildingFromFloorPlan({
      ...plan,
      openings: plan.openings.filter(opening => {
        if (opening.type !== "door") return true;

        const wall = plan.walls.find(
          wall => wall.id === opening.wallId
        );

        if (!wall) return true;

        const onFrontEdge =
          Math.abs(wall.start.y) < 0.00001 &&
          Math.abs(wall.end.y) < 0.00001;

        return !onFrontEdge;
      }),
    }, "prebuilt");

    const result = analyzeBuildingAccessibility(
      building.levels[0]
    );

    expect(result.entranceRoomIds).toEqual([]);
    expect(result.fullyConnected).toBe(false);
  });

  it("detects a disconnected bedroom", () => {
    const plan = makeHouse();

    const bedroom = plan.spaces?.find(
      space => space.name === "Bedroom 2"
    );

    expect(bedroom).toBeDefined();

    const building = createBuildingFromFloorPlan({
      ...plan,
      openings: plan.openings.filter(opening => {
        if (opening.type !== "door") return true;

        const wall = plan.walls.find(
          wall => wall.id === opening.wallId
        );

        if (!wall) return true;

        const midpoint = {
          x: (wall.start.x + wall.end.x) / 2,
          y: (wall.start.y + wall.end.y) / 2,
        };

        const bounds = bedroom!.boundary;

        const minX = Math.min(...bounds.map(p => p.x));
        const maxX = Math.max(...bounds.map(p => p.x));
        const minY = Math.min(...bounds.map(p => p.y));
        const maxY = Math.max(...bounds.map(p => p.y));

        const touchesBedroom =
          midpoint.x >= minX - 0.01 &&
          midpoint.x <= maxX + 0.01 &&
          midpoint.y >= minY - 0.01 &&
          midpoint.y <= maxY + 0.01;

        return !touchesBedroom;
      }),
    }, "prebuilt");

    const result = analyzeBuildingAccessibility(
      building.levels[0]
    );

    const room = building.levels[0].rooms.find(
      room => room.name === "Bedroom 2"
    );

    expect(room).toBeDefined();

    expect(
      result.unreachableRoomIds
    ).toContain(room!.id);
  });
});
