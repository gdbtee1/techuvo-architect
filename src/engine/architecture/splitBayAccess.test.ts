import { describe, it, expect } from "vitest";
import { validateRoomDimensions } from "./roomDimensionStandards";

describe("Split-bay independent corridor access", () => {
  for (const [label, bayWidth, bayDepth] of [
    ["Premium", 5.2, 4.2],
    ["Deluxe", 5.0, 4.6],
  ] as const) {
    it(`${label} independent room access`, () => {
      const results = [];

      for (let bathWidth = 1.8; bathWidth < bayWidth; bathWidth += 0.05) {
        const bedroomWidth = bayWidth - bathWidth;

        if (
          !validateRoomDimensions("Bathroom 2", bathWidth, bayDepth).valid ||
          !validateRoomDimensions("Bedroom 3", bedroomWidth, bayDepth).valid
        ) continue;

        const bathroom = {
          x: 0,
          y: 0,
          w: bathWidth,
          h: bayDepth,
        };

        const bedroom = {
          x: bathWidth,
          y: 0,
          w: bedroomWidth,
          h: bayDepth,
        };

        const corridor = {
          x: -1.5,
          y: 0,
          w: 1.5,
          h: bayDepth,
        };

        const sharedVerticalWall = (a: typeof bathroom) =>
          Math.abs(a.x - (corridor.x + corridor.w)) < 0.001
            ? Math.max(0,
                Math.min(a.y + a.h, corridor.y + corridor.h) -
                Math.max(a.y, corridor.y)
              )
            : 0;

        const bathroomAccess = sharedVerticalWall(bathroom) >= 1.2;
        const bedroomAccess = sharedVerticalWall(bedroom) >= 1.2;

        results.push({
          bathroomWidth: Number(bathWidth.toFixed(2)),
          bedroomWidth: Number(bedroomWidth.toFixed(2)),
          bathroomAccess,
          bedroomAccess,
          independentlyAccessible: bathroomAccess && bedroomAccess,
        });
      }

      console.log(JSON.stringify({
        configuration: label,
        dimensionallyValidSplits: results.length,
        independentlyAccessibleSplits:
          results.filter(r => r.independentlyAccessible).length,
        examples: results.slice(0, 3),
        conclusion:
          results.some(r => r.independentlyAccessible)
            ? "Potential direct corridor access"
            : "Side-by-side split cannot independently access corridor",
      }, null, 2));

      expect(
        results.every(r => !r.independentlyAccessible)
      ).toBe(true);
    });
  }
});
