import { describe, it, expect } from "vitest";
import { planCompactSuiteWing } from "./compactSuiteWingPlanner";

describe("Paired bathroom door feasibility", () => {
  for (const [bedrooms, bathrooms] of [
    [4, 3],
    [5, 4],
  ] as const) {
    it(`${bedrooms}BR/${bathrooms}BA`, () => {
      const original = planCompactSuiteWing(
        bedrooms - 1, bathrooms - 1, true
      );

      const rightX = original.corridor.x + original.corridor.w;
      const primaryDepth =
        original.primary.bedroom.h +
        original.primary.ensuite.h;

      const bedroomsToPlace = original.rooms.filter(
        r => r.name.startsWith("Bedroom")
      );

      const bathroomsToPlace = original.rooms.filter(
        r => r.name.startsWith("Bathroom")
      );

      const rooms = [];
      let leftY = primaryDepth;
      let rightY = 0;

      for (const bedroom of bedroomsToPlace) {
        if (rightY <= leftY - 4.6) {
          rooms.push({ ...bedroom, x: rightX, y: rightY });
          rightY += bedroom.h;
        } else {
          rooms.push({ ...bedroom, x: 0, y: leftY });
          leftY += bedroom.h;
        }
      }

      for (let i = 0; i < bathroomsToPlace.length; i += 2) {
        const first = bathroomsToPlace[i];
        const second = bathroomsToPlace[i + 1];
        const x = rightY <= leftY ? rightX : 0;
        const y = x === rightX ? rightY : leftY;

        rooms.push({
          ...first, x, y, w: 5,
          h: second ? 2.3 : 3.2,
        });

        if (second) {
          rooms.push({
            ...second, x, y: y + 2.3,
            w: 5, h: 2.3,
          });
        }

        if (x === rightX) rightY += second ? 4.6 : 3.2;
        else leftY += second ? 4.6 : 3.2;
      }

      const corridorStart = original.corridor.x;
      const corridorEnd = corridorStart + original.corridor.w;
      const corridorDepth = Math.max(primaryDepth, leftY, rightY);

      const results = rooms.map(room => {
        const touchesCorridor =
          Math.abs(room.x + room.w - corridorStart) < 0.001 ||
          Math.abs(room.x - corridorEnd) < 0.001;

        const frontage = touchesCorridor
          ? Math.max(0,
              Math.min(room.y + room.h, corridorDepth) -
              Math.max(room.y, 0)
            )
          : 0;

        const proposedDoorWidth = 0.9;
        const endClearance = 0.15;
        const requiredFrontage =
          proposedDoorWidth + 2 * endClearance;

        return {
          room: room.name,
          frontage,
          requiredFrontage,
          potentialDoorFits:
            touchesCorridor &&
            frontage + 0.000001 >= requiredFrontage,
        };
      });

      console.log(JSON.stringify({
        configuration: `${bedrooms}BR/${bathrooms}BA`,
        corridorDepth,
        rooms: results,
        allPotentialDoorsFit:
          results.every(r => r.potentialDoorFits),
        actualDoorGeneration: "unverified",
        furnitureAndDoorSwingClearance: "unverified",
      }, null, 2));

      expect(results.every(r => r.potentialDoorFits)).toBe(true);
    });
  }
});
