import {describe,it,expect} from "vitest";
import {proposePlatformV76,getPlatformSizeV76,updatePlatformV76,type NewPlatformDraftV76} from "./outdoorPlatformsV76";
import type {Wall} from "../../types/architecture";
const walls:Wall[]=[{id:"w",start:{x:0,y:0},end:{x:10,y:0},height:2.7,thickness:0.15}];
const draft:NewPlatformDraftV76={kind:"driveway",side:"south",width:4,depth:8,offset:0,elevation:-0.08,material:"asphalt",covered:false,columns:false};
describe("V80.19 hardscape placement",()=>{
  it("creates measured driveway and walkway rectangles",()=>{
    const d=proposePlatformV76(walls,draft,"d")!;
    expect(getPlatformSizeV76(d).width*getPlatformSizeV76(d).depth).toBe(32);
    expect(d.kind).toBe("driveway");
    const w=proposePlatformV76(walls,{...draft,kind:"walkway",width:1.5,depth:4,material:"brick-pavers"},"w")!;
    expect(getPlatformSizeV76(w).width*getPlatformSizeV76(w).depth).toBe(6);
  });
  it("rejects unsupported timber and elevated driveways",()=>{
    expect(proposePlatformV76(walls,{...draft,material:"wood"},"d")).toBeNull();
    const d=proposePlatformV76(walls,draft,"d")!;
    expect(updatePlatformV76(d,{elevation:2})).toBeNull();
  });
});
