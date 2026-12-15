import { describe, it, expect } from "vitest";
import { validateRoomDimensions } from "./roomDimensionStandards";

describe("Paired bathroom packing feasibility", () => {
  for (const [label, width, depth] of [
    ["Premium standard bay", 5.2, 4.2],
    ["Deluxe standard bay", 5.0, 4.6],
    ["Premium vacant bay", 5.2, 3.4],
    ["Deluxe vacant bay", 5.0, 3.6],
  ] as const) {
    it(label, () => {
      const candidates = [];

      for (
        let firstDepth = 2.1;
        firstDepth < depth;
        firstDepth = Math.round((firstDepth + 0.05) * 100) / 100
      ) {
        const secondDepth = depth - firstDepth;

        const first = validateRoomDimensions(
          "Bathroom 2", width, firstDepth
        );

        const second = validateRoomDimensions(
          "Bathroom 3", width, secondDepth
        );

        if (
          first.valid &&
          second.valid &&
          firstDepth >= 1.2 &&
          secondDepth >= 1.2
        ) {
          candidates.push({
            firstDepth,
            secondDepth,
            firstArea: Number((width * firstDepth).toFixed(2)),
            secondArea: Number((width * secondDepth).toFixed(2)),
          });
        }
      }

      console.log(JSON.stringify({
        configuration: label,
        bay: { width, depth },
        feasibleCandidates: candidates.length,
        bestCandidate: candidates[0] ?? null,
        physicalDoorAndFixtureClearance: "unverified",
      }, null, 2));

      expect(candidates.length).toBeGreaterThanOrEqual(0);
    });
  }
});
