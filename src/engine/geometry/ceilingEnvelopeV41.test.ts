import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan,Wall} from '../../types/architecture';
import {compileCeilingEnvelopeV41} from './ceilingEnvelopeV41';
const customer=JSON.parse(readFileSync(join(process.cwd(),'src/engine/geometry/__fixtures__/customer-50-wall.json'),'utf8')) as FloorPlan;
const walls=(pts:[number,number][],prefix='w'):Wall[]=>pts.map(([x,y],i)=>({
  id:`${prefix}${i}`,start:{x,y},end:{x:pts[(i+1)%pts.length][0],y:pts[(i+1)%pts.length][1]},height:3,
  thickness:.2,materialId:'plaster-white',
}));
const box=():FloorPlan=>{
  const ring: [number,number][]=[[0,0],[12,0],[12,10],[0,10]];
  const ground=walls(ring,'g');const upper=walls(ring,'u');
  return{id:'ceiling',name:'Customer two-story',units:'meters',walls:ground,openings:[],sceneObjects:[],
    createdAt:'',updatedAt:'',activeLevelId:'ground',levels:[
      {id:'ground',name:'Ground',index:0,elevation:0,height:3.2,walls:ground,openings:[],sceneObjects:[]},
      {id:'upper',name:'Upper',index:1,elevation:3.3,height:3.1,walls:upper,openings:[],sceneObjects:[]},
    ]};
};
describe('V41 independent upper floor drywall ceiling with explicit stair and atrium holes',()=>{
  it('constructs upper-floor finished ceiling and preserves the actual stairwell hole on the archived two-story farmhouse',()=>{
    const before=JSON.stringify(customer),out=compileCeilingEnvelopeV41(customer);
    expect(JSON.stringify(customer)).toBe(before);
    expect(out.zones.filter(x=>x.levelName==='Second Floor').length).toBeGreaterThan(0);
    const upper=out.zones.filter(x=>x.levelName==='Second Floor');
    expect(upper.reduce((s,z)=>s+z.areaM2,0)).toBeGreaterThan(150);
    expect(upper.some(z=>z.holes.length>0&&z.cutAreaM2>0)).toBe(true);
    // The low-level open staircase crosses the exterior contour; do not create invalid triangles there.
    expect(out.fallbackLevelIds.length).toBeGreaterThanOrEqual(1);
  });
  it('covers the complete enclosed upper level without relying on detected room labels',()=>{
    const out=compileCeilingEnvelopeV41(box());
    expect(out.ok).toBe(true);
    expect(out.zones.length).toBe(2);
    expect(out.zones.find(x=>x.levelId==='upper')?.areaM2).toBeCloseTo(120,4);
    expect(out.fallbackLevelIds).toEqual([]);
  });
  it('rejects a stair/void that crosses the outer ceiling rather than paving across the opening',()=>{
    const p=box();
    p.levels![1].spaces=[{id:'cut',name:'Upper opening',kind:'void',visible:true,elevation:3.3,
      floor:{materialId:'custom',rotation:0,scale:1},boundary:[
      {x:10,y:8},{x:14,y:8},{x:14,y:9},{x:10,y:9}],
    }];
    const out=compileCeilingEnvelopeV41(p);
    expect(out.fallbackLevelIds).toContain('upper');
    expect(out.issues.some(x=>x.startsWith('VOID_CROSSES_EXTERIOR'))).toBe(true);
  });
});
