import { describe, it } from "vitest";
import { generateLuxuryResidentialHouse } from "./luxuryResidentialGenerator";
import {
  createBuildingFromFloorPlan,
  detectExteriorEntranceRooms,
} from "../core/architecturalEngine";

describe("Luxury residence connectivity audit", () => {
  it("reports room connections and exterior entrances", () => {
    const plan = generateLuxuryResidentialHouse({
      tier: "deluxe",
      bedrooms: 4,
      bathrooms: 3,
      seed: 42,
    });

    const building = createBuildingFromFloorPlan(plan);
    const level = building.levels[0];
    const entrances = new Set(detectExteriorEntranceRooms(level));

    console.log("\n===== ROOM CONNECTIVITY =====");

    for (const room of level.rooms) {
      const names = (ids: string[]) =>
        ids.map(id => level.rooms.find(r => r.id === id)?.name ?? id);

      console.log(JSON.stringify({
        room: room.name,
        exteriorEntrance: entrances.has(room.id),
        connectedByDoors: names(room.connectedRoomIds),
        adjacentRooms: names(room.adjacentRoomIds),
      }));
    }

    console.log("\nExterior entrance rooms:",
      level.rooms.filter(r => entrances.has(r.id)).map(r => r.name)
    );

    console.log("\nValidation errors:",
      building.validation.issues.filter(i => i.severity === "error").length
    );
  });
});
