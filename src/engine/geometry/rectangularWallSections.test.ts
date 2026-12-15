import { describe, expect, it } from "vitest";
import { rectangularWallSections } from "./rectangularWallSections";
import type { Wall, Opening } from "../../types/architecture";

const wall = {
  id: "wall-1",
  start: { x: 0, y: 0 },
  end: { x: 5, y: 0 },
  height: 3,
  thickness: 0.2
} as Wall;

function opening(
  id: string,
  offset: number,
  width: number,
  sillHeight: number,
  height: number
): Opening {
  return {
    id,
    wallId: wall.id,
    offset,
    width,
    sillHeight,
    height,
    type: sillHeight === 0 ? "door" : "window"
  } as Opening;
}

describe("Rectangular wall sections", () => {
  it("creates one solid rectangular wall", () => {
    const sections = rectangularWallSections(wall, []);

    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({
      x: 0,
      y: 1.5,
      width: 5,
      height: 3,
      thickness: 0.2
    });
  });

  it("creates a door opening with a header", () => {
    const sections = rectangularWallSections(
      wall,
      [opening("door-1", 2.5, 1, 0, 2.1)]
    );

    expect(sections).toHaveLength(3);
    expect(sections.some(section =>
      Math.abs(section.width - 1) < 0.001 &&
      Math.abs(section.height - 0.9) < 0.001
    )).toBe(true);
  });

  it("creates wall sections above and below windows", () => {
    const sections = rectangularWallSections(
      wall,
      [opening("window-1", 2.5, 1.2, 0.9, 1.2)]
    );

    expect(sections).toHaveLength(4);
    expect(sections.some(section =>
      Math.abs(section.height - 0.9) < 0.001
    )).toBe(true);
  });

  it("does not create overlapping wall sections", () => {
    const sections = rectangularWallSections(wall, [
      opening("door-1", 2, 1.2, 0, 2.1),
      opening("door-2", 2.5, 1.2, 0, 2.1)
    ]);

    expect(sections.every(section =>
      section.width > 0 && section.height > 0
    )).toBe(true);

    expect(sections).toHaveLength(3);
  });
});
