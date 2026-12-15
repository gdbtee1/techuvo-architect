
import { describe, expect, it } from "vitest";
import { createBuildingFromFloorPlan } from "./architecturalEngine";
import { generateProceduralHouse } from "../generation/proceduralHouseGenerator";

function makePlan() {
  return generateProceduralHouse({
    tier: "premium",
    bedrooms: 3,
    bathrooms: 2,
    seed: 42,
    squareFeet: 2500,
  });
}

describe("automatic building connectivity validation", () => {
  it("accepts a fully connected procedural house", () => {
    const building = createBuildingFromFloorPlan(
      makePlan(),
      "prebuilt"
    );

    expect(building.validation.valid).toBe(true);

    expect(
      building.validation.issues.some(
        issue => issue.code === "UNREACHABLE_ROOM"
      )
    ).toBe(false);
  });

  it("detects an inaccessible bedroom after door removal", () => {
    const plan = makePlan();

    const originalBuilding = createBuildingFromFloorPlan(
      plan,
      "prebuilt"
    );

    const bedroom = originalBuilding.levels[0].rooms.find(
      room => room.name === "Bedroom 2"
    );

    expect(bedroom).toBeDefined();

    // Remove every interior doorway associated with Bedroom 2.
    const modifiedOpenings = plan.openings.filter(opening => {
      if (opening.type !== "door") return true;

      const wall = plan.walls.find(
        wall => wall.id === opening.wallId
      );

      if (!wall) return true;

      const bounds = bedroom!.boundary;

      const minX = Math.min(...bounds.map(p => p.x));
      const maxX = Math.max(...bounds.map(p => p.x));
      const minY = Math.min(...bounds.map(p => p.y));
      const maxY = Math.max(...bounds.map(p => p.y));

      const midpoint = {
        x: (wall.start.x + wall.end.x) / 2,
        y: (wall.start.y + wall.end.y) / 2,
      };

      const touchesBedroom =
        midpoint.x >= minX - 0.01 &&
        midpoint.x <= maxX + 0.01 &&
        midpoint.y >= minY - 0.01 &&
        midpoint.y <= maxY + 0.01;

      return !touchesBedroom;
    });

    const modifiedBuilding = createBuildingFromFloorPlan(
      {
        ...plan,
        openings: modifiedOpenings,
      },
      "prebuilt"
    );

    expect(modifiedBuilding.validation.valid).toBe(false);

    expect(
      modifiedBuilding.validation.issues.some(
        issue =>
          issue.code === "UNREACHABLE_ROOM" &&
          issue.elementId === bedroom!.id
      )
    ).toBe(true);
  });

  it("warns when the exterior entrance is removed", () => {
    const plan = makePlan();

    const modifiedBuilding = createBuildingFromFloorPlan(
      {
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
      },
      "prebuilt"
    );

    expect(
      modifiedBuilding.validation.issues.some(
        issue => issue.code === "NO_EXTERIOR_ENTRANCE"
      )
    ).toBe(true);
  });
});
