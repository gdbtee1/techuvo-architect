import { describe, expect, it } from "vitest";
import { generateProceduralHouse } from "./proceduralHouseGenerator";
import { validateRoomDimensions } from "../architecture/roomDimensionStandards";

const tiers = ["premium", "deluxe"] as const;
const seeds = [1, 42, 1234];

describe("residential architectural quality", () => {
  for (const tier of tiers) {
    for (const seed of seeds) {
      it(`${tier} seed ${seed}: all rooms meet dimensional standards`, () => {
        const plan = generateProceduralHouse({
          tier,
          seed,
          bedrooms: 4,
          bathrooms: 3,
        });

        const violations: string[] = [];

        for (const room of plan.spaces ?? []) {
          const xs = room.boundary.map(point => point.x);
          const ys = room.boundary.map(point => point.y);

          const width = Math.max(...xs) - Math.min(...xs);
          const depth = Math.max(...ys) - Math.min(...ys);

          const result = validateRoomDimensions(
            room.name,
            width,
            depth
          );

          if (!result.valid) {
            violations.push(
              `${room.name}: ${result.violations.join("; ")}`
            );
          }
        }

        expect(
          violations,
          `Architectural violations:\n${violations.join("\n")}`
        ).toEqual([]);
      });
    }
  }
});


describe("residential private-wing coverage", () => {
  for (const tier of tiers) {
    for (const seed of seeds) {
      it(`${tier} seed ${seed}: secondary bedroom rows have no unassigned space`, () => {
        const plan = generateProceduralHouse({
          tier,
          seed,
          bedrooms: 4,
          bathrooms: 3,
        });

        const spaces = plan.spaces ?? [];
        const gallery = spaces.find(s => s.name === "Main Gallery");
        expect(gallery).toBeDefined();

        function bounds(space: (typeof spaces)[number]) {
          const xs = space.boundary.map(p => p.x);
          const ys = space.boundary.map(p => p.y);
          return {
            left: Math.min(...xs),
            right: Math.max(...xs),
            top: Math.min(...ys),
            bottom: Math.max(...ys),
          };
        }

        const galleryLeft = bounds(gallery!).left;
        const bedrooms = spaces.filter(s => /^Bedroom [2-9][0-9]*$/.test(s.name));

        expect(bedrooms).toHaveLength(3);

        for (const bedroom of bedrooms) {
          const b = bounds(bedroom);
          const sampleY = (b.top + b.bottom) / 2;

          const intervals = spaces
            .filter(s => {
              const r = bounds(s);
              return r.top < sampleY && r.bottom > sampleY &&
                r.left < galleryLeft && r.right > 0;
            })
            .map(s => {
              const r = bounds(s);
              return [Math.max(0, r.left), Math.min(galleryLeft, r.right)] as const;
            })
            .sort((a, b) => a[0] - b[0]);

          let coveredUntil = 0;
          for (const [left, right] of intervals) {
            expect(
              left - coveredUntil,
              `Unassigned space beside ${bedroom.name}`
            ).toBeLessThanOrEqual(0.01);
            coveredUntil = Math.max(coveredUntil, right);
          }

          expect(
            galleryLeft - coveredUntil,
            `Private wing incomplete beside ${bedroom.name}`
          ).toBeLessThanOrEqual(0.01);
        }
      });
    }
  }
});
