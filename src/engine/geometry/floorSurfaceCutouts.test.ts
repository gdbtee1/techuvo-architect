
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { subtractFloorSurfaceOpenings } from "./floorSurfaceCutouts";

function floor() {
  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([
      0,0,0, 10,0,0, 10,0,10,
      0,0,0, 10,0,10, 0,0,10,
    ], 3)
  );

  return geometry;
}

function area(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position");
  let sum = 0;

  for (let i = 0; i + 2 < p.count; i += 3) {
    const ax = p.getX(i);
    const az = p.getZ(i);
    const bx = p.getX(i+1);
    const bz = p.getZ(i+1);
    const cx = p.getX(i+2);
    const cz = p.getZ(i+2);

    sum += Math.abs(
      (bx-ax)*(cz-az)-(bz-az)*(cx-ax)
    ) / 2;
  }

  return sum;
}

describe("floor surface opening subtraction", () => {
  it("removes an interior staircase opening", () => {
    const result = subtractFloorSurfaceOpenings(floor(), [
      {minX:3,maxX:7,minZ:3,maxZ:7},
    ]);

    expect(area(result)).toBeCloseTo(84, 4);
  });

  it("clips openings crossing the floor boundary", () => {
    const result = subtractFloorSurfaceOpenings(floor(), [
      {minX:8,maxX:12,minZ:2,maxZ:6},
    ]);

    expect(area(result)).toBeCloseTo(92, 4);
  });

  it("supports multiple independent openings", () => {
    const result = subtractFloorSurfaceOpenings(floor(), [
      {minX:2,maxX:3,minZ:2,maxZ:3},
      {minX:6,maxX:7,minZ:6,maxZ:7},
    ]);

    expect(area(result)).toBeCloseTo(98, 4);
  });

  it("preserves the original floor when no openings exist", () => {
    const result = subtractFloorSurfaceOpenings(floor(), []);
    expect(area(result)).toBeCloseTo(100, 4);
  });
});
