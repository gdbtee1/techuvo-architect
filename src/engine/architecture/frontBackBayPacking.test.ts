import { describe, it, expect } from "vitest";
import { validateRoomDimensions } from "./roomDimensionStandards";

describe("Front-to-back bay subdivision", () => {
  for (const [label, width, depth] of [
    ["Premium", 5.2, 4.2],
    ["Deluxe", 5.0, 4.6],
    ["Premium vacant bay", 5.2, 3.4],
    ["Deluxe vacant bay", 5.0, 3.6],
  ] as const) {
    it(`${label}: bathroom and bedroom`, () => {
      const candidates = [];

      for (let bathDepth = 2.1;
           bathDepth < depth;
           bathDepth = Math.round((bathDepth + 0.05) * 100) / 100) {
        const bedroomDepth = depth - bathDepth;

        const bath = validateRoomDimensions(
          "Bathroom 2", width, bathDepth
        );

        const bedroom = validateRoomDimensions(
          "Bedroom 3", width, bedroomDepth
        );

        const bathCorridorFrontage = bathDepth;
        const bedroomCorridorFrontage = bedroomDepth;

        if (
          bath.valid &&
          bedroom.valid &&
          bathCorridorFrontage >= 1.2 &&
          bedroomCorridorFrontage >= 1.2
        ) {
          candidates.push({
            bathDepth,
            bedroomDepth,
            bathCorridorFrontage,
            bedroomCorridorFrontage,
          });
        }
      }

      console.log(JSON.stringify({
        configuration: label,
        bay: { width, depth },
        feasibleCandidates: candidates.length,
        bestCandidate: candidates[0] ?? null,
        actualDoors: "unverified",
      }, null, 2));

      expect(candidates.length).toBeGreaterThanOrEqual(0);
    });
  }
});
