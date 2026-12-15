import {describe,it,expect} from 'vitest';
import type {FloorPlan} from '../../types/architecture';
import {compileCeilingEnvelopeV32} from './ceilingEnvelopeV32';
const rect=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const space=(id:string,boundary:ReturnType<typeof rect>,kind:'interior'|'patio'='interior')=>({
  id,name:id,kind,boundary,visible:true,elevation:0,
  floor:{materialId:'oak-natural' as const,rotation:0,scale:1}});
function plan():FloorPlan{
  const spaces=[space('original',rect(0,0,5,5))];
  const level={id:'base',name:'Floor 1',index:0,elevation:0,height:2.7,walls:[],openings:[],sceneObjects:[],spaces};
  return {id:'test',name:'Custom',units:'meters',walls:[],openings:[],sceneObjects:[],levels:[level],activeLevelId:'base',spaces,
    createdAt:'2026-11-13',updatedAt:'2026-11-13'} as FloorPlan;
}
const rooms=(areas:{id:string;points:ReturnType<typeof rect>}[])=>( {base:areas.map(a=>({...a,area:Math.abs((a.points[1].x-a.points[0].x)*(a.points[2].y-a.points[0].y))}))});
describe('V33 ceilings after edits on existing customer plans',()=>{
  it('covers newly added enclosed room even with a stored original room',()=>{
    const p=plan();const r=compileCeilingEnvelopeV32(p,rooms([{id:'old-live',points:rect(0,0,5,5)},{id:'extension',points:rect(5,0,4,5)}]),()=>null);
    expect(r[0].rooms.length).toBe(2);
    expect(r[0].rooms.some(x=>x.id==='extension')).toBe(true);
  });
  it('takes the resized wall polygon instead of stale saved geometry',()=>{
    const p=plan();const r=compileCeilingEnvelopeV32(p,rooms([{id:'large',points:rect(0,0,12,5)}]),()=>null);
    expect(r[0].rooms).toHaveLength(1);expect(r[0].rooms[0].boundary[1].x).toBe(12);
  });
  it('does not double ceiling after a partition is deleted and rooms merge',()=>{
    const p=plan();p.spaces!.push(space('second',rect(5,0,4,5)));
    const r=compileCeilingEnvelopeV32(p,rooms([{id:'merged',points:rect(0,0,9,5)}]),()=>null);
    expect(r[0].rooms).toHaveLength(1);
  });
  it('does not fill explicitly exterior patio/open-to-above area',()=>{
    const p=plan();p.spaces!.push(space('patio',rect(5,0,4,5),'patio'));
    const r=compileCeilingEnvelopeV32(p,rooms([{id:'living',points:rect(0,0,5,5)},{id:'patio-live',points:rect(5,0,4,5)}]),()=>null);
    expect(r[0].rooms).toHaveLength(1);
  });
});
