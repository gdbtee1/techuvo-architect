import { describe, expect, it } from "vitest";
import type { FloorPlan, ArchitecturalSpace } from "../../types/architecture";
import { createBuildingFromFloorPlan, detectExteriorEntranceRooms, analyzeBuildingAccessibility } from "./architecturalEngine";

const space = (id:string, x0:number,x1:number):ArchitecturalSpace => ({
  id,name:id,kind:"interior",boundary:[{x:x0,y:0},{x:x1,y:0},{x:x1,y:4},{x:x0,y:4}],
  elevation:0, visible:true, floor:{materialId:"oak-natural",rotation:0,scale:1}
});
function makePlan():FloorPlan {
  return {
    id:"contract-house",name:"Two-room doorway fixture",units:"meters",
    createdAt:"2026-01-01",updatedAt:"2026-01-01",sceneObjects:[],
    spaces:[space("gallery",0,4),space("bedroom",4,8)],
    walls:[
      {id:"exterior",start:{x:0,y:0},end:{x:0,y:4},thickness:0.24,height:2.8},
      {id:"partition",start:{x:4,y:0},end:{x:4,y:4},thickness:0.12,height:2.8},
    ],
    openings:[
      {id:"exterior-door",wallId:"exterior",type:"door",offset:2.5,width:1,height:2.1,sillHeight:0},
      {id:"interior-door",wallId:"partition",type:"door",offset:1.25,width:0.9,height:2.1,sillHeight:0},
    ]
  };
}
describe("V71 centered opening geometry and accessibility share coordinates",()=>{
  it("finds an off-center exterior entrance and reaches the adjoining room",()=>{
    const level=createBuildingFromFloorPlan(makePlan()).levels[0];
    expect(detectExteriorEntranceRooms(level)).toContain("gallery");
    expect(analyzeBuildingAccessibility(level).fullyConnected).toBe(true);
  });
  it("marks a bedroom unreachable when its connecting doorway is removed",()=>{
    const plan=makePlan();
    const level=createBuildingFromFloorPlan({...plan,openings:plan.openings.filter(o=>o.id!=="interior-door")}).levels[0];
    const result=analyzeBuildingAccessibility(level);
    expect(result.entranceRoomIds).toContain("gallery");
    expect(result.unreachableRoomIds).toContain("bedroom");
    expect(result.fullyConnected).toBe(false);
  });
  it("rejects a center-based doorway extending beyond its host wall",()=>{
    const plan=makePlan();
    const level=createBuildingFromFloorPlan({...plan,openings:plan.openings.map(o=>o.id==="exterior-door"?{...o,offset:0.2}:o)}).levels[0];
    expect(detectExteriorEntranceRooms(level)).toEqual([]);
  });
});
