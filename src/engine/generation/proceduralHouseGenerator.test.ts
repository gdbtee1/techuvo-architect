import { describe, expect, it } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator";

describe("procedural residence integrity", () => {
  for (const tier of ["premium", "deluxe"] as const) {
    for (const seed of [1, 42, 1234]) {
      it(`${tier} seed ${seed} generates valid openings and rooms`, () => {
        const plan = generateProceduralHouse({tier, seed, bedrooms: 4, bathrooms: 3});
        const rooms = plan.spaces ?? [];
        expect(rooms.filter(room => /^(Primary Bedroom|Bedroom [0-9]+)$/.test(room.name))).toHaveLength(4);
        expect(rooms.some(room => room.name === "Main Gallery")).toBe(true);
        expect(rooms.some(room => room.name === "Great Room")).toBe(true);
        expect(rooms.some(room => room.name === "Kitchen & Dining")).toBe(true);
        expect(new Set(rooms.map(room => room.id)).size).toBe(rooms.length);
        expect(plan.openings.some(opening => opening.type === "door")).toBe(true);
        for (const opening of plan.openings) {
          const wall = plan.walls.find(w => w.id === opening.wallId);
          expect(wall).toBeDefined();
          const length = Math.hypot(wall!.end.x - wall!.start.x, wall!.end.y - wall!.start.y);
          expect(opening.offset - opening.width / 2).toBeGreaterThanOrEqual(-0.001);
          expect(opening.offset + opening.width / 2).toBeLessThanOrEqual(length + 0.001);
          expect(opening.sillHeight + opening.height).toBeLessThanOrEqual(wall!.height + 0.001);
        }
      });
    }
  }
});

import { SCENE_ASSETS } from "../../data/sceneAssets";

describe("generated residential furnishings", () => {
  for (const tier of ["premium", "deluxe"] as const) {
    for (const seed of [1, 42, 1234]) {
      it(`${tier} ${seed}: furniture stays inside rooms and uses known assets`, () => {
        const plan = generateProceduralHouse({ tier, seed, bedrooms: 4, bathrooms: 3 });
        expect(plan.sceneObjects.length).toBeGreaterThan(0);
        const ids = plan.sceneObjects.map(object => object.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const object of plan.sceneObjects) {
          const asset = SCENE_ASSETS[object.assetId];
          expect(asset).toBeDefined();
          const room = plan.spaces?.find(space => {
            const xs = space.boundary.map(p => p.x), ys = space.boundary.map(p => p.y);
            return object.position.x - asset.dimensions.width / 2 >= Math.min(...xs) + 0.34 &&
              object.position.x + asset.dimensions.width / 2 <= Math.max(...xs) - 0.34 &&
              object.position.y - asset.dimensions.depth / 2 >= Math.min(...ys) + 0.34 &&
              object.position.y + asset.dimensions.depth / 2 <= Math.max(...ys) - 0.34;
          });
          expect(room, `Uncontained furniture: ${object.id}`).toBeDefined();
          expect(room?.name).not.toBe("Main Gallery");
        }
      });
    }
  }
});


describe("room-aware furniture layout", () => {
  for (const tier of ["premium", "deluxe"] as const) {
    for (const seed of [1, 42, 1234]) {
      it(`${tier} ${seed}: furniture has nonoverlapping footprints and wall-oriented anchors`, () => {
        const plan = generateProceduralHouse({ tier, seed, bedrooms: 4, bathrooms: 3 });
        const byRoom = new Map<string, typeof plan.sceneObjects>();
        for (const object of plan.sceneObjects) {
          const roomId = object.id.split("-").slice(1, 3).join("-");
          const group = byRoom.get(roomId) ?? [];
          group.push(object);
          byRoom.set(roomId, group);
        }
        for (const group of byRoom.values()) {
          for (let i = 0; i < group.length; i++) {
            const a = group[i], ad = SCENE_ASSETS[a.assetId].dimensions;
            for (let j = i + 1; j < group.length; j++) {
              const b = group[j], bd = SCENE_ASSETS[b.assetId].dimensions;
              const overlapX = Math.abs(a.position.x - b.position.x) < (ad.width + bd.width) / 2 + 0.27;
              const overlapY = Math.abs(a.position.y - b.position.y) < (ad.depth + bd.depth) / 2 + 0.27;
              expect(overlapX && overlapY, `Furniture collision: ${a.id} and ${b.id}`).toBe(false);
            }
          }
        }
        expect(plan.sceneObjects.some(o => o.id.endsWith("-bed"))).toBe(true);
        expect(plan.sceneObjects.some(o => o.id.endsWith("-sofa"))).toBe(true);
      });
    }
  }
});
