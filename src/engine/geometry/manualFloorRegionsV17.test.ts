import { describe,expect,it } from "vitest";
import {reconcileManualFloorRegions} from "./manualFloorRegionsV17";
import type { Wall, FloorPlan, ArchitecturalSpace } from "../../types/architecture";
const wall=(id:string,x:number,y:number,a:number,b:number):Wall=>({id,start:{x,y},end:{x:a,y:b},height:3,thickness:0.15});
const outer=[wall('a',0,0,10,0),wall('b',10,0,10,6),wall('c',10,6,0,6),wall('d',0,6,0,0)];
const left:ArchitecturalSpace={id:'room-floor-left',name:'Open living',kind:'interior',source:'manual',boundary:[{x:0,y:0},{x:5,y:0},{x:5,y:6},{x:0,y:6}],floor:{materialId:'oak-natural',rotation:0,scale:1},visible:true,elevation:0};
const right:ArchitecturalSpace={...left,id:'room-floor-right',name:'Dining',boundary:[{x:5,y:0},{x:10,y:0},{x:10,y:6},{x:5,y:6}]};
const plan=(walls:Wall[],spaces:ArchitecturalSpace[]):FloorPlan=>({id:'t',name:'Test',units:'meters',walls,openings:[],spaces,sceneObjects:[],createdAt:'2026-01-01',updatedAt:'2026-01-01'});
const area=(p:ArchitecturalSpace)=>Math.abs(p.boundary.reduce((sum,v,i)=>{const q=p.boundary[(i+1)%p.boundary.length];return sum+v.x*q.y-q.x*v.y;},0))/2;
describe('V17 manual flooring follows closed room topology',()=>{
  it('merges two manually painted floors after deleting an interior divider',()=>{
    const result=reconcileManualFloorRegions(plan(outer,[left,right]));
    const managed=result.spaces!.filter(s=>s.source==='manual');
    expect(managed).toHaveLength(1);expect(area(managed[0])).toBeCloseTo(60,3);
    expect(managed[0].floor.materialId).toBe('oak-natural');
  });
  it('splits a painted open floor when a full dividing wall is added',()=>{
    const split=reconcileManualFloorRegions(plan([...outer,wall('divider',5,0,5,6)],[{...left,boundary:[{x:0,y:0},{x:10,y:0},{x:10,y:6},{x:0,y:6}]}]));
    const managed=split.spaces!.filter(s=>s.source==='manual');
    expect(managed).toHaveLength(2);expect(managed.reduce((n,r)=>n+area(r),0)).toBeCloseTo(60,3);
  });
  it('preserves imported and AI spaces untouched',()=>{
    const imported={...right,id:'imported',source:'imported' as const};
    const result=reconcileManualFloorRegions(plan(outer,[left,imported]));
    expect(result.spaces?.find(s=>s.id==='imported')).toBe(imported);
  });
  it('removes a manual floor when an exterior wall is deleted',()=>{
    const result=reconcileManualFloorRegions(plan(outer.slice(0,3),[{...left,boundary:[{x:0,y:0},{x:10,y:0},{x:10,y:6},{x:0,y:6}]}]));
    expect(result.spaces).toHaveLength(0);
  });
});
