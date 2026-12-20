import {describe,it,expect} from "vitest";
import {rectangleRoomV8021} from "./rectangleRoomV8021";
describe("V80.21 rectangular room dimensions",()=>{
  it("converts a 150 ft², 10 ft wide room to meters",()=>{
    const p=rectangleRoomV8021({x:2,y:3},150,10)!;
    expect(p[1].x-p[0].x).toBeCloseTo(3.048);
    expect(p[2].y-p[1].y).toBeCloseTo(4.572);
    expect((p[2].x-p[0].x)*(p[2].y-p[0].y)/.09290304).toBeCloseTo(150);
  });
  it("rejects invalid and too-small dimensions",()=>{
    for(const [area,width] of [[-1,10],[100,0],[10,10],[Infinity,10],[100,NaN]])
      expect(rectangleRoomV8021({x:0,y:0},area,width)).toBeNull();
  });
  it("rejects invalid placement",()=>expect(rectangleRoomV8021({x:NaN,y:0},100,10)).toBeNull());
});
