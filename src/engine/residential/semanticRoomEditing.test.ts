import { describe, it, expect } from "vitest";
import { setRoomFloorMaterial } from "./semanticRoomEditing";
import type { FloorPlan, ArchitecturalSpace } from "../../types/architecture";
const room = (id: string, name: string): ArchitecturalSpace => ({
 id,name,kind:"interior",boundary:[{x:0,y:0},{x:2,y:0},{x:2,y:2}],floor:{materialId:"oak-natural",rotation:0,scale:1},elevation:0,visible:true
});
const plan: FloorPlan = {id:"test",name:"Test",units:"meters",walls:[],openings:[],sceneObjects:[],spaces:[room("b1","Bedroom 1"),room("b2","Bedroom 2")],createdAt:"2026-01-01",updatedAt:"2026-01-01"};
describe("semantic room material editing", () => {
 it("edits only the targeted room immutably", () => {
  const result=setRoomFloorMaterial(plan,{action:"set_room_floor_material",room:"Bedroom 1",materialId:"library:carpet-beige"});
  expect(result.plan.spaces?.[0].floor.materialId).toBe("library:carpet-beige");
  expect(result.plan.spaces?.[1].floor.materialId).toBe("oak-natural");
  expect(plan.spaces?.[0].floor.materialId).toBe("oak-natural");
 });
 it("rejects missing rooms",()=>expect(()=>setRoomFloorMaterial(plan,{action:"set_room_floor_material",room:"Bedroom 9",materialId:"oak-dark"})).toThrow("Room not found"));
 it("rejects unsupported material ids",()=>expect(()=>setRoomFloorMaterial(plan,{action:"set_room_floor_material",room:"Bedroom 1",materialId:"unknown" as never})).toThrow("Unknown material"));
 it("requires level disambiguation",()=>{
  const multi={...plan,spaces:[],levels:[{id:"a",name:"First",index:0,elevation:0,height:3,walls:[],openings:[],sceneObjects:[],spaces:[room("a1","Bedroom 1")]},{id:"b",name:"Second",index:1,elevation:3,height:3,walls:[],openings:[],sceneObjects:[],spaces:[room("b1","Bedroom 1")]}]};
  expect(()=>setRoomFloorMaterial(multi,{action:"set_room_floor_material",room:"Bedroom 1",materialId:"oak-dark"})).toThrow("Ambiguous");
  expect(setRoomFloorMaterial(multi,{action:"set_room_floor_material",room:"Bedroom 1",levelId:"b",materialId:"oak-dark"}).plan.levels?.[1].spaces?.[0].floor.materialId).toBe("oak-dark");
 });
});
