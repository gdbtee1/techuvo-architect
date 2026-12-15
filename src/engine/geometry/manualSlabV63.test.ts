import {describe,it,expect} from "vitest";
import {slabArea,validateManualSlabV63} from "./manualSlabV63";
const rectangle=[{x:0,y:0},{x:6,y:0},{x:6,y:4},{x:0,y:4}];
describe("V63 manually authored floor slabs",()=>{
  it("accepts real-world closed floor footprints",()=>{
    expect(validateManualSlabV63(rectangle)).toEqual({valid:true,area:24});
    expect(slabArea(rectangle)).toBe(24);
  });
  it("rejects open, tiny, duplicate-edge and self-crossing footprints",()=>{
    expect(validateManualSlabV63(rectangle.slice(0,2)).valid).toBe(false);
    expect(validateManualSlabV63([{x:0,y:0},{x:.05,y:0},{x:.05,y:.05}]).valid).toBe(false);
    expect(validateManualSlabV63([...rectangle,rectangle[0]]).valid).toBe(false);
    expect(validateManualSlabV63([{x:0,y:0},{x:3,y:3},{x:0,y:3},{x:3,y:0}]).valid).toBe(false);
  });
  it("rejects invalid coordinates",()=>{
    expect(validateManualSlabV63([{x:0,y:0},{x:Infinity,y:0},{x:2,y:2}]).valid).toBe(false);
  });
});
