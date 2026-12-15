import { describe, expect, it } from "vitest";
import { detectPlanarRooms } from "./planarRooms";
import type { Wall } from "../../types/architecture";

describe("near-coincident wall joins", () => {
  it("detects an enclosed floor when imported endpoints differ by 0.1 mm", () => {
    const points = [
      [{x:0,y:0},{x:5,y:0}],
      [{x:5,y:0},{x:5,y:4}],
      [{x:5,y:4},{x:0,y:4}],
      [{x:0,y:4},{x:0,y:0.0001}],
    ];
    const walls: Wall[] = points.map(([start,end],i) => ({
      id:`wall-${i}`, start, end, thickness:0.2, height:2.8
    }));
    const rooms = detectPlanarRooms(walls);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(20, 2);
  });
});
