import { describe, expect, it } from "vitest";
import { starterLayouts } from "./starterLayouts";
import { detectPlanarRooms } from "../engine/geometry/planarRooms";
import { validateWalls } from "../engine/geometry/validateWalls";
import type { Wall } from "../types/architecture";

describe("starter residential layouts", () => {
  it("contains three starter designs", () => {
    expect(starterLayouts).toHaveLength(3);
  });

  it("has valid geometry for every design", () => {
    for (const layout of starterLayouts) {
      const walls: Wall[] = layout.walls.map((wall, index) => ({
        ...wall,
        id: `${layout.id}-${index}`,
      }));

      expect(validateWalls(walls)).toEqual([]);
    }
  });

  it("detects three rooms in Compact Residence", () => {
    const compact = starterLayouts.find(
      (layout) => layout.id === "compact",
    );

    expect(compact).toBeDefined();

    const walls: Wall[] = compact!.walls.map((wall, index) => ({
      ...wall,
      id: `compact-${index}`,
    }));

    const rooms = detectPlanarRooms(walls);

    expect(rooms).toHaveLength(3);

    const areas = rooms
      .map((room) => room.area)
      .sort((a, b) => a - b);

    expect(areas[0]).toBeCloseTo(7.5);
    expect(areas[1]).toBeCloseTo(7.5);
    expect(areas[2]).toBeCloseTo(33);

    expect(
      areas.reduce((sum, area) => sum + area, 0),
    ).toBeCloseTo(48);
  });
});
