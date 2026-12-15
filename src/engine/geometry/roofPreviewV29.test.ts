import { describe, it, expect } from "vitest";
import { buildRoofPreviewV29 } from "./roofPreviewV29";
import type { FloorPlan } from "../../types/architecture";
function plan():FloorPlan{
 const square=(x:number,y:number,n=6)=>[{x,y},{x:x+n,y},{x:x+n,y:y+n},{x,y:y+n}];
 const space={id:"room",name:"Room",kind:"interior" as const,
   visible:true,elevation:0,boundary:square(0,0),
   floor:{materialId:"oak-natural" as const,rotation:0,scale:1}};
 return {id:"test",name:"Test",units:"meters",walls:[],openings:[],sceneObjects:[],
   activeLevelId:"one",createdAt:"",updatedAt:"",
   levels:[{id:"one",name:"One",index:0,elevation:0,height:3.2,
     walls:[],openings:[],sceneObjects:[],spaces:[space]}],
   roof:{style:"hip",pitch:24,overhang:.5,ridgeDirection:"auto",finish:"metal-black"}};
}
describe("V29 isolated roof preview (never production default)",()=>{
 it("generates a closed and finite roof candidate",()=>{
   const g=buildRoofPreviewV29(plan());expect(g).not.toBeNull();
   expect(g!.userData.techuvoRoofPreviewV29).toBe(true);
   expect(g!.userData.stats.nonManifoldEdges).toBe(0);
   expect(g!.getAttribute("position").count).toBeGreaterThan(6);
   g!.dispose();
 });
 it("reacts to roof parameters",()=>{
   const p=plan(),a=buildRoofPreviewV29(p)!;
   p.roof!.pitch=35;p.roof!.overhang=1.1;
   const b=buildRoofPreviewV29(p)!;
   expect(a.userData.stats.maxHeight).not.toBe(b.userData.stats.maxHeight);
   expect(a.userData.stats.roofArea2D).not.toBe(b.userData.stats.roofArea2D);
   a.dispose();b.dispose();
 });
 it("handles an empty upper level without inventing roof areas",()=>{
   const p=plan();
   // Some levels omit spaces entirely (legacy or unfinished editor levels).
   p.levels!.push({ ...p.levels![0], id:"empty-upper", name:"Empty upper", index:1,
     elevation:3.2, spaces:undefined });
   const g=buildRoofPreviewV29(p);
   expect(g).not.toBeNull();
   expect(g!.userData.stats.levels).toBe(1);
   g!.dispose();
 });
 it("falls back cleanly when no level contains roofable spaces",()=>{
   const p=plan(); p.levels![0].spaces=undefined;
   expect(buildRoofPreviewV29(p)).toBeNull();
 });
 it("does not modify saved source plan",()=>{
   const p=plan();const before=JSON.stringify(p);
   buildRoofPreviewV29(p)?.dispose();expect(JSON.stringify(p)).toBe(before);
 });
});
