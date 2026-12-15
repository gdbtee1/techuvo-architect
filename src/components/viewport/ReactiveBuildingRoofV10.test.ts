import {describe,expect,it} from "vitest";
import {buildRoofGeometryV10} from "./ReactiveBuildingRoofV10";
import type {FloorPlan} from "../../types/architecture";
const square=(x0:number,y0:number,x1:number,y1:number)=>[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
function plan(style:"flat"|"gable"|"hip"|"shed"):FloorPlan {
 const room=(id:string,boundary:ReturnType<typeof square>,elevation:number)=>({id,name:id,kind:"interior" as const,boundary,elevation,visible:true,floor:{materialId:"oak-natural" as const,rotation:0,scale:1}});
 const levels=[{id:"ground",name:"Ground",index:0,elevation:0,height:3.6,walls:[],openings:[],sceneObjects:[],spaces:[room("a",square(0,0,8,5),0),room("b",square(0,5,8,10),0)]},
 {id:"upper",name:"Second",index:1,elevation:3.6,height:3,walls:[],openings:[],sceneObjects:[],spaces:[room("c",square(0,0,5,10),3.6)]}];
 return {id:"p",name:"Home",units:"meters",walls:[],openings:[],sceneObjects:[],levels,activeLevelId:"ground",createdAt:"",updatedAt:"",roof:{style,pitch:30,overhang:0.7,ridgeDirection:"auto",finish:"metal-black"}};
}
describe("live roof conforms to current floor polygons",()=>{
 it("updates heights when roof style changes",()=>{
   const flat=buildRoofGeometryV10(plan("flat"))!;
   const hip=buildRoofGeometryV10(plan("hip"))!;
   const a=flat.getAttribute("position"),b=hip.getAttribute("position");
   expect(a.count).toBeGreaterThan(0);expect(b.count).toBeGreaterThan(0);
   expect(Array.from({length:a.count},(_,i)=>a.getY(i)).some(y=>y>6.71)).toBe(false);
   expect(Array.from({length:b.count},(_,i)=>b.getY(i)).some(y=>y>6.71)).toBe(true);
   flat.dispose();hip.dispose();
 });
 it("does not cover an exposed lower wing at upper elevation",()=>{
   const roof=buildRoofGeometryV10(plan("flat"))!;
   const p=roof.getAttribute("position");
   let lower=false,upper=false;
   for(let i=0;i<p.count;i++){
     if(p.getX(i)>5.5 && p.getY(i)<4.2) lower=true;
     if(p.getX(i)<4.5 && p.getY(i)>6.6) upper=true;
   }
   expect(lower).toBe(true);expect(upper).toBe(true);
   roof.dispose();
 });
});
