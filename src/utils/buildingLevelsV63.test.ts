import {describe,it,expect} from "vitest";
import {addBuildingLevel,exteriorWallsV63,normalizeBuildingPlan} from "./buildingLevels";
import type {FloorPlan,Wall} from "../types/architecture";
const pts=[{x:0,y:0},{x:6,y:0},{x:6,y:4},{x:0,y:4}];
const perimeter:Wall[]=pts.map((p,i)=>({id:`w${i}`,start:p,end:pts[(i+1)%4],thickness:.15,height:2.7}));
const divider:Wall={id:"partition",start:{x:0,y:2},end:{x:6,y:2},thickness:.15,height:2.7};
const plan=()=>normalizeBuildingPlan({
  id:"property",name:"Regression House",units:"meters",createdAt:"2026-01-01",updatedAt:"2026-01-01",
  walls:[...perimeter,divider],sceneObjects:[],openings:[{
    id:"door1",wallId:"w0",type:"door",width:.9,height:2.1,offset:2,sillHeight:0,
  }],spaces:[],
} as FloorPlan);
describe("V63 multi-story construction",()=>{
  it("recognizes perimeter walls without copying partitions",()=>{
    expect(exteriorWallsV63([...perimeter,divider]).map(w=>w.id)).toEqual(["w0","w1","w2","w3"]);
  });
  it("clones exterior onto a new correctly elevated level with independent IDs",()=>{
    const source=plan();const original=JSON.stringify(source);const result=addBuildingLevel(source,"exterior");
    expect(result.levels).toHaveLength(2);expect(result.walls).toHaveLength(4);
    expect(result.openings).toHaveLength(1);expect(result.levels?.[1].elevation).toBe(2.8);
    expect(result.openings[0].wallId).toBe(result.walls[0].id);
    expect(result.walls[0].id).not.toBe(source.walls[0].id);
    expect(JSON.stringify(source)).toBe(original);
  });
  it("copies all walls and openings, or creates a blank floor",()=>{
    expect(addBuildingLevel(plan(),"all").walls).toHaveLength(5);
    const blank=addBuildingLevel(plan(),"blank");
    expect(blank.walls).toHaveLength(0);expect(blank.levels).toHaveLength(2);
  });
  it("does not invent exterior walls from an unfinished footprint",()=>{
    const source=plan();const broken={...source,walls:source.walls.slice(0,2),
      levels:source.levels?.map(level=>({...level,walls:level.walls.slice(0,2)}))};
    expect(addBuildingLevel(broken,"exterior").levels).toHaveLength(1);
  });
});
