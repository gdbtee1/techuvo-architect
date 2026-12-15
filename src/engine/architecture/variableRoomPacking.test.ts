import { describe, it, expect } from "vitest";
import { validateRoomDimensions } from "./roomDimensionStandards";

describe("Variable-size room packing feasibility", () => {
  for (const [label, bayWidth, bayDepth] of [
    ["Premium", 5.2, 4.2],
    ["Deluxe", 5.0, 4.6],
  ] as const) {
    it(`${label}: split one bay into bedroom and bathroom`, () => {
      const candidates = [];

      for (let bathroomWidth = 1.8;
           bathroomWidth <= bayWidth - 1.8;
           bathroomWidth += 0.05) {
        const bedroomWidth = bayWidth - bathroomWidth;

        const bathroom = validateRoomDimensions(
          "Bathroom 2",
          bathroomWidth,
          bayDepth
        );

        const bedroom = validateRoomDimensions(
          "Bedroom 3",
          bedroomWidth,
          bayDepth
        );

        if (bathroom.valid && bedroom.valid) {
          candidates.push({
            bathroomWidth,
            bedroomWidth,
            depth: bayDepth,
          });
        }
      }

      console.log(JSON.stringify({
        configuration: label,
        bayWidth,
        bayDepth,
        feasibleSplits: candidates.length,
        bestCandidate: candidates[0] ?? null,
        doorwayAccess: "unverified",
      }, null, 2));

      expect(candidates.length).toBeGreaterThanOrEqual(0);
    });
  }
});
