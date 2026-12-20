import { describe, it, expect } from "vitest";
import * as THREE from "three";

import {
  geometryAreaV67,
  measureAndDisposeV67
} from "./geometryAreaV8016B67";

import {
  createStairFloorFinishV26
} from "../geometry/stairFloorFinishV26";

describe("B67 geometry material quantities", () => {

  it("measures an indexed plane", () => {
    const geometry = new THREE.PlaneGeometry(4, 3);

    expect(
      measureAndDisposeV67(geometry)
    ).toBeCloseTo(12, 6);
  });

  it("measures non-indexed geometry", () => {
    const indexed = new THREE.PlaneGeometry(4, 3);
    const geometry = indexed.toNonIndexed();

    indexed.dispose();

    expect(
      measureAndDisposeV67(geometry)
    ).toBeCloseTo(12, 6);
  });

  it("subtracts a shaped wall opening", () => {

    const shape = new THREE.Shape();

    shape.moveTo(0, 0);
    shape.lineTo(4, 0);
    shape.lineTo(4, 3);
    shape.lineTo(0, 3);
    shape.closePath();

    const hole = new THREE.Path();

    hole.moveTo(1, 1);
    hole.lineTo(1, 2);
    hole.lineTo(3, 2);
    hole.lineTo(3, 1);
    hole.closePath();

    shape.holes.push(hole);

    expect(
      measureAndDisposeV67(
        new THREE.ShapeGeometry(shape)
      )
    ).toBeCloseTo(10, 6);
  });

  it("deducts a wall mask from the actual floor finish", () => {

    const boundary = [
      {x:0,y:0},
      {x:2,y:0},
      {x:2,y:2},
      {x:0,y:2}
    ];

    const mask = [
      {x:0,y:0},
      {x:.5,y:0},
      {x:.5,y:2},
      {x:0,y:2}
    ];

    const geometry = createStairFloorFinishV26(
      boundary,
      [],
      [],
      1,
      [mask]
    );

    expect(
      measureAndDisposeV67(geometry)
    ).toBeCloseTo(3, 5);
  });

  it("handles an empty surface", () => {

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([], 3)
    );

    expect(geometryAreaV67(geometry)).toBe(0);

    geometry.dispose();
  });

});
