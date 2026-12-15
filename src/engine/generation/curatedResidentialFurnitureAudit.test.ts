import { describe, expect, it } from "vitest";
import { generateProceduralHouse } from "./curatedResidentialGenerator";
import { SCENE_ASSETS } from "../../data/sceneAssets";

describe("Curated residence independent furniture geometry audit", () => {
  it("keeps furniture inside rooms, separated, and clear of doors", () => {
    const plan = generateProceduralHouse({
      tier: "deluxe",
      bedrooms: 4,
      bathrooms: 3,
    });

    const rooms = plan.spaces ?? [];
    const failures: string[] = [];
    const wallById = new Map(plan.walls.map(w => [w.id, w]));

    const doors = plan.openings
      .filter(o => o.type === "door")
      .flatMap(o => {
        const wall = wallById.get(o.wallId);
        if (!wall) return [];

        const length = Math.hypot(
          wall.end.x - wall.start.x,
          wall.end.y - wall.start.y
        );
        if (length < 0.00001) return [];

        const t = (o.offset + o.width / 2) / length;

        return [{
          x: wall.start.x + (wall.end.x - wall.start.x) * t,
          y: wall.start.y + (wall.end.y - wall.start.y) * t,
        }];
      });

    for (const room of rooms) {
      const xs = room.boundary.map(p => p.x);
      const ys = room.boundary.map(p => p.y);

      const bounds = {
        minX: Math.min(...xs),
        maxX: Math.max(...xs),
        minY: Math.min(...ys),
        maxY: Math.max(...ys),
      };

      const furniture = plan.sceneObjects.filter(obj =>
        obj.position.x > bounds.minX &&
        obj.position.x < bounds.maxX &&
        obj.position.y > bounds.minY &&
        obj.position.y < bounds.maxY
      );

      const footprints = furniture.flatMap(obj => {
        const asset = SCENE_ASSETS[obj.assetId];

        if (!asset) {
          failures.push(`${room.name}: missing asset ${obj.assetId}`);
          return [];
        }

        const w = asset.dimensions.width * obj.scale.x;
        const d = asset.dimensions.depth * obj.scale.y;
        const x = obj.position.x;
        const y = obj.position.y;

        if (
          x - w / 2 < bounds.minX - 0.001 ||
          x + w / 2 > bounds.maxX + 0.001 ||
          y - d / 2 < bounds.minY - 0.001 ||
          y + d / 2 > bounds.maxY + 0.001
        ) {
          failures.push(`${room.name}: ${obj.assetId} extends outside room`);
        }

        const roomDoors = doors.filter(door =>
          door.x >= bounds.minX - 0.001 &&
          door.x <= bounds.maxX + 0.001 &&
          door.y >= bounds.minY - 0.001 &&
          door.y <= bounds.maxY + 0.001 &&
          (
            Math.abs(door.x - bounds.minX) < 0.001 ||
            Math.abs(door.x - bounds.maxX) < 0.001 ||
            Math.abs(door.y - bounds.minY) < 0.001 ||
            Math.abs(door.y - bounds.maxY) < 0.001
          )
        );

        for (const door of roomDoors) {
          const distance = Math.hypot(
            Math.max(0, Math.abs(door.x - x) - w / 2),
            Math.max(0, Math.abs(door.y - y) - d / 2)
          );

          if (distance < 0.9 - 0.001) {
            failures.push(`${room.name}: ${obj.assetId} obstructs doorway`);
          }
        }

        return [{ id: obj.id, x, y, w, d }];
      });

      for (let i = 0; i < footprints.length; i++) {
        for (let j = i + 1; j < footprints.length; j++) {
          const a = footprints[i];
          const b = footprints[j];

          const overlapX = Math.abs(a.x - b.x) <
            (a.w + b.w) / 2 - 0.001;
          const overlapY = Math.abs(a.y - b.y) <
            (a.d + b.d) / 2 - 0.001;

          if (overlapX && overlapY) {
            failures.push(
              `${room.name}: ${a.id} overlaps ${b.id}`
            );
          }
        }
      }
    }

    console.log("Furniture geometry audit:", failures.length, "violations");
    if (failures.length) console.log(failures.join("\\n"));

    expect(failures).toEqual([]);
  });
});
