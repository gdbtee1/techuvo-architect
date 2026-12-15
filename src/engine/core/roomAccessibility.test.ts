
import { describe, expect, it } from "vitest";
import {
  analyzeRoomAccessibility,
  type BuildingLevel,
} from "./architecturalEngine";

type TestRoom = BuildingLevel["rooms"][number];

function makeLevel(
  connections: Record<string, string[]>
): BuildingLevel {
  const rooms = Object.entries(connections).map(
    ([id, neighbors]) => ({
      id,
      name: id,
      connectedRoomIds: neighbors,
    } as TestRoom)
  );

  return { rooms } as BuildingLevel;
}

describe("room accessibility graph", () => {
  it("finds reachable rooms through connected doors", () => {
    const level = makeLevel({
      gallery: ["kitchen"],
      kitchen: ["gallery", "bedroom"],
      bedroom: ["kitchen"],
    });

    const result = analyzeRoomAccessibility(
      level,
      ["gallery"]
    );

    expect(result.fullyConnected).toBe(true);
    expect(result.reachableRoomIds).toHaveLength(3);
  });

  it("detects an inaccessible bedroom", () => {
    const level = makeLevel({
      gallery: ["kitchen"],
      kitchen: ["gallery"],
      bedroom: [],
    });

    const result = analyzeRoomAccessibility(
      level,
      ["gallery"]
    );

    expect(result.fullyConnected).toBe(false);
    expect(result.unreachableRoomIds).toContain("bedroom");
  });

  it("rejects one-way connections", () => {
    const level = makeLevel({
      gallery: ["bedroom"],
      bedroom: [],
    });

    const result = analyzeRoomAccessibility(
      level,
      ["gallery"]
    );

    expect(result.unreachableRoomIds).toContain("bedroom");
  });

  it("rejects missing entrance rooms", () => {
    const level = makeLevel({
      gallery: [],
    });

    const result = analyzeRoomAccessibility(
      level,
      ["missing"]
    );

    expect(result.fullyConnected).toBe(false);
  });
});
