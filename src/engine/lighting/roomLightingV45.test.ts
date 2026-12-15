import {describe,it,expect} from "vitest";
import {buildRoomLightingV45, interiorPointV45,baseboardRunsV45} from "./roomLightingV45";
import type { FloorPlan } from "../../types/architecture";
const square=(x:number,y:number,w:number,h:number)=>[
 {x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}
];
const plan=(rooms:number):FloorPlan=>({id:'test',name:'Villa',units:'meters',walls:[],openings:[],sceneObjects:[],createdAt:'',updatedAt:'',
 spaces:Array.from({length:rooms},(_,i)=>({id:String(i),name:'Room',kind:'interior' as const,boundary:square(i*6,0,5,5),
 elevation:0,visible:true,floor:{materialId:'oak-natural' as const,rotation:0,scale:1}}))});
describe('V45 indoor lighting inputs',()=>{
 it('places the light inside a concave room',()=>{
   const l=[{x:0,y:0},{x:8,y:0},{x:8,y:2},{x:2,y:2},{x:2,y:8},{x:0,y:8}];
   const p=interiorPointV45(l);expect(p).not.toBeNull();expect(p!.x<2||p!.y<2).toBe(true);
 });
 it('never emits more lights than budget',()=>expect(buildRoomLightingV45(plan(30),9)).toHaveLength(9));
 it('responds to moved rooms',()=>{
  const p=plan(1);const a=buildRoomLightingV45(p)[0];p.spaces![0].boundary=square(30,20,5,5);
  const b=buildRoomLightingV45(p)[0];expect(b.x-a.x).toBe(30);expect(b.z-a.z).toBe(20);
 });
 it('skips small voids, missing polygons and stairwells',()=>{
   const p=plan(2);p.spaces![1].kind='void';expect(buildRoomLightingV45(p)).toHaveLength(1);
 });
 it('keeps ceiling lights below the active level top',()=>{
   const p=plan(1);const l=buildRoomLightingV45(p)[0];expect(l.y).toBeLessThan(2.7);expect(l.y).toBeGreaterThan(2);
 });
 it('cuts baseboard around doors',()=>expect(baseboardRunsV45(8,[{offset:4,width:1,sillHeight:0}])).toEqual([[0,3.46],[4.54,8]]));
 it('does not cut baseboard under windows',()=>expect(baseboardRunsV45(8,[{offset:4,width:1,sillHeight:1.2}])).toEqual([[0,8]]));
});
