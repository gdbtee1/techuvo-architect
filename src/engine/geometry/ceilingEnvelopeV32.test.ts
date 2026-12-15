import {describe,it,expect} from 'vitest';
import type {FloorPlan} from '../../types/architecture';
import {compileCeilingEnvelopeV32} from './ceilingEnvelopeV32';
const square=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
function plan():FloorPlan{
  const base={id:'a',name:'Ground',index:0,elevation:0,height:2.7,walls:[],openings:[],sceneObjects:[],
    spaces:[{id:'room',name:'Living room',kind:'interior' as const,boundary:square(0,0,10,10),
    floor:{materialId:'oak-natural' as const,rotation:0,scale:1},elevation:0,visible:true}]};
  const top={id:'b',name:'Upper',index:1,elevation:3,height:2.7,walls:[],openings:[],sceneObjects:[],
    spaces:[{id:'top',name:'Bedroom',kind:'interior' as const,boundary:square(0,0,10,10),
    floor:{materialId:'oak-natural' as const,rotation:0,scale:1},elevation:3,visible:true}]};
  return {id:'test',name:'test',units:'meters',walls:[],openings:[],sceneObjects:[],levels:[base,top],
    activeLevelId:'a',spaces:base.spaces,createdAt:'2026-11-13',updatedAt:'2026-11-13'};
}
describe('V32 explicit multistory ceiling envelope',()=>{
  it('keeps downstairs ceiling even when entire floor exists above',()=>{
    const data=compileCeilingEnvelopeV32(plan(),{},()=>null);
    expect(data[0].rooms).toHaveLength(1);expect(data[1].rooms).toHaveLength(1);
    expect(data[0].elevation).toBeLessThan(3);
  });
  it('uses live-wall room polygon after customer edit',()=>{
    const data=compileCeilingEnvelopeV32(plan(),{a:[{id:'r2',points:square(0,0,11,10),area:110}]},()=>null);
    expect(data[0].rooms[0].boundary[1].x).toBe(11);
  });
  it('does not fill explicit open-to-above atriums',()=>{
    const p=plan();p.spaces![0].name='Atrium';
    expect(compileCeilingEnvelopeV32(p,{},()=>null)[0].rooms).toHaveLength(0);
  });
  it('creates ceiling over newly drawn rooms without stored room metadata',()=>{
    const p=plan();p.spaces=[];p.levels![0].spaces=[];
    const data=compileCeilingEnvelopeV32(p,{a:[{id:'fresh',points:square(0,0,8,9),area:72}]},()=>null);
    expect(data[0].rooms).toHaveLength(1);
  });
  it('preserves single stair opening link on the destination level',()=>{
    const p=plan();const lower=p.levels![0],upper=p.levels![1];
    const stair={id:'s',sourceLevelId:'a',destinationLevelId:'b',visible:true} as NonNullable<typeof lower.staircases>[number];
    lower.staircases=[stair];upper.floorOpenings=[{id:'hole',staircaseId:'s',sourceLevelId:'a',destinationLevelId:'b',
      kind:'stairwell',source:'linked-stair-v24',polygon:square(1,1,2,3),
      bounds:{minX:1,maxX:3,minZ:1,maxZ:4},rotation:0,clearance:0.1}];
    const data=compileCeilingEnvelopeV32(p,{},()=>({minX:1,maxX:3,minZ:1,maxZ:4}));
    expect(data[0].legacyOpenings).toHaveLength(1);expect(data[0].linkedOpenings).toHaveLength(1);
    expect(data[1].legacyOpenings).toHaveLength(0);
  });
});
