
import {describe,it,expect} from "vitest";

import {
  wallUVAxisV40,
  wallUVCenterV40,
  physicalWallUVV40
} from "./wallTextureUVV8016B40";

describe("V40 physical wall UV",()=>{

  const a={x:0,y:0};
  const b={x:10,y:0};

  it("uses physical dimensions",()=>{
    const p=physicalWallUVV40(2,1,0,0);
    expect(p).toEqual([2,1]);
  });

  it("aligns adjacent wall sections",()=>{
    const left=wallUVCenterV40(a,b,-2,1);
    const right=wallUVCenterV40(a,b,2,1);

    expect(
      physicalWallUVV40(2,0,left.u,left.v)
    ).toEqual(
      physicalWallUVV40(-2,0,right.u,right.v)
    );
  });

  it("aligns vertically separated sections",()=>{
    expect(
      physicalWallUVV40(0,0.5,2,0.5)
    ).toEqual(
      physicalWallUVV40(0,-0.5,2,1.5)
    );
  });

  it("preserves reversed wall direction",()=>{
    const original=wallUVAxisV40(a,b);
    const reversed=wallUVAxisV40(b,a);

    expect(original.x).toBeCloseTo(reversed.x);
    expect(original.y).toBeCloseTo(reversed.y);
    expect(original.direction).toBe(
      -reversed.direction
    );
  });

  it("supports diagonal wall coordinates",()=>{
    const axis=wallUVAxisV40(
      {x:0,y:0},{x:4,y:4}
    );

    expect(Math.hypot(axis.x,axis.y))
      .toBeCloseTo(1);
  });

  it("does not generate invalid UV for zero length",()=>{
    const axis=wallUVAxisV40(a,a);
    expect(Number.isFinite(axis.x)).toBe(true);
  });
});
