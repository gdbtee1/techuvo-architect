
import {describe,it,expect} from "vitest";

import type {Wall} from "../../types/architecture";

import {
  resolveWallCornerV35
} from "./wallJunctionGeometryV8016B35";

function wall(
  id:string,
  x:number,
  y:number,
  thickness=0.2
):Wall {
  return {
    id,
    start:{x:0,y:0},
    end:{x,y},
    thickness,
    height:2.7
  };
}

describe("V35 wall junction geometry",()=>{

  it("closes a right-angle exterior corner",()=>{
    const corner = resolveWallCornerV35(
      wall("a",4,0),"start",
      wall("b",0,4),"start"
    );

    expect(corner).not.toBeNull();
    expect(corner?.miter.x).toBeCloseTo(-0.1);
    expect(corner?.miter.y).toBeCloseTo(-0.1);
    expect(corner?.footprint).toHaveLength(4);
  });

  it("handles unequal wall thicknesses",()=>{
    const corner = resolveWallCornerV35(
      wall("a",4,0,0.2),"start",
      wall("b",0,4,0.4),"start"
    );

    expect(corner?.miter.x).toBeCloseTo(-0.2);
    expect(corner?.miter.y).toBeCloseTo(-0.1);
  });

  it("handles reversed wall orientation",()=>{
    const a = wall("a",4,0);

    const reversed = {
      ...a,start:a.end,end:a.start
    };

    const corner = resolveWallCornerV35(
      reversed,"end",
      wall("b",0,4),"start"
    );

    expect(corner?.miter.x).toBeCloseTo(-0.1);
    expect(corner?.miter.y).toBeCloseTo(-0.1);
  });

  it("handles angled corners",()=>{
    for (const angle of [60,120]) {
      const r = angle*Math.PI/180;

      const corner = resolveWallCornerV35(
        wall("a",4,0),"start",
        wall("b",4*Math.cos(r),4*Math.sin(r)),
        "start"
      );

      expect(corner).not.toBeNull();
    }
  });

  it("rejects disconnected endpoints",()=>{
    const b = {
      ...wall("b",0,4),
      start:{x:0.1,y:0}
    };

    expect(resolveWallCornerV35(
      wall("a",4,0),"start",b,"start"
    )).toBeNull();
  });

  it("rejects straight connections",()=>{
    expect(resolveWallCornerV35(
      wall("a",4,0),"start",
      wall("b",-4,0),"start"
    )).toBeNull();
  });

  it("rejects excessive acute miters",()=>{
    expect(resolveWallCornerV35(
      wall("a",4,0),"start",
      wall("b",4,0.3),"start"
    )).toBeNull();
  });

  it("preserves the shared wall height",()=>{
    const b = {
      ...wall("b",0,4),
      height:2.4
    };

    expect(resolveWallCornerV35(
      wall("a",4,0),"start",b,"start"
    )?.height).toBeCloseTo(2.4);
  });

  it("does not approximate curved walls",()=>{
    const b = {
      ...wall("b",0,4),
      curveControl:{x:1,y:2}
    };

    expect(resolveWallCornerV35(
      wall("a",4,0),"start",b,"start"
    )).toBeNull();
  });
});
