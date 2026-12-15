import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan,Wall} from '../../types/architecture';
import {buildEnvelopeV39} from './roofEnvelopeV39';

const fixtures=join(process.cwd(),'public/templates');
const templates=readdirSync(fixtures).filter(n=>n.endsWith('.json')).map(n=>({name:n,plan:JSON.parse(readFileSync(join(fixtures,n),'utf8')) as FloorPlan}))
  .filter(x=>x.plan.id&&Array.isArray(x.plan.walls));
const customer=JSON.parse(readFileSync(join(process.cwd(),'src/engine/geometry/__fixtures__/customer-50-wall.json'),'utf8')) as FloorPlan;
const styles=['gable','hip','shed','flat'] as const;
type Shape=[number,number][];
function walls(shape:Shape,prefix='wall'):Wall[]{return shape.map(([x,y],i)=>({id:`${prefix}-${i}`,start:{x,y},end:{x:shape[(i+1)%shape.length][0],y:shape[(i+1)%shape.length][1]},height:3.3,thickness:.2}));}
function plan(shape:Shape,style:'gable'|'hip'|'shed'|'flat'='hip',pitch=22):FloorPlan{
  return{id:'customer',name:'Generated customer',units:'meters',walls:walls(shape),openings:[],sceneObjects:[],createdAt:'',updatedAt:'',
    roof:{style,pitch,overhang:.4,ridgeDirection:'auto',finish:'shingle-weathered',fitMode:'auto'}};
}
function release(a:ReturnType<typeof buildEnvelopeV39>){a.roof?.dispose();a.wallInfill?.dispose();a.upperFlashing?.dispose();a.junctionMetal?.dispose();for(const m of a.materialWallInfill)m.geometry.dispose();}
function assertMeshFinite(a:ReturnType<typeof buildEnvelopeV39>){
  for(const k of ['roof','wallInfill','upperFlashing','junctionMetal'] as const){
    const geom=a[k];if(!geom)continue;const attr=geom.getAttribute('position');
    expect(attr.count%3).toBe(0);
    for(let i=0;i<attr.count;i++)expect([attr.getX(i),attr.getY(i),attr.getZ(i)].every(Number.isFinite)).toBe(true);
  }
}
function rotate(points:Shape,angle:number):Shape{
  const c=Math.cos(angle),s=Math.sin(angle);return points.map(([x,y])=>[Math.round((x*c-y*s)*1e5)/1e5,Math.round((x*s+y*c)*1e5)/1e5]);
}
function inspect(input:FloorPlan){const original=JSON.stringify(input),a=buildEnvelopeV39(input);
  expect(JSON.stringify(input)).toBe(original); expect(a.resolution.attempts).toBeGreaterThan(0);
  expect(a.resolution.constructedPitch).toBeLessThanOrEqual(a.resolution.requestedPitch+1e-5);
  if(a.report.accepted){
    expect(a.roof).not.toBeNull();expect(a.report.occupiedSamples).toBeGreaterThan(0);
    expect(a.report.uncoveredSamples).toBe(0);expect(a.report.unclassifiedTopSeams).toBe(0);
    expect(a.report.unsupportedSupportSegments).toBe(0);expect(a.report.unresolvedUpperWallSegments).toBe(0);
    assertMeshFinite(a);
  }else{expect(a.roof).toBeNull();expect(a.report.rejectedReasonCodes.length).toBeGreaterThan(0);}
  release(a);return a;
}

describe('Techuvo V39 building-envelope acceptance under actual customer edits',()=>{
  it('fits the 32 actual catalog plans × four roof styles with visible effective pitch',()=>{
    expect(templates.length).toBeGreaterThanOrEqual(32);
    for(const {name,plan:p} of templates)for(const style of styles){
      const a=inspect({...p,roof:{...p.roof!,style}});
      expect(a.report.accepted,`${name} ${style}: ${a.report.rejectedReasonCodes.join(',')}`).toBe(true);
      if(a.report.cantileverSegments){expect(a.report.maxCantileverProjection).toBeLessThanOrEqual(.65+.0001);
        expect(a.report.issues.some(x=>x.code==='CANTILEVER_SLAB_STRUCTURAL_REVIEW'&&x.severity==='warning')).toBe(true);}
    }
  });
  it('fits the edited 50-wall, two-level project with each roof style and no source mutation',()=>{
    expect(customer.walls.length).toBe(50);
    for(const style of styles){const a=inspect({...customer,roof:{...customer.roof!,style}});
      expect(a.report.accepted).toBe(true);expect(a.report.sourceWalls).toBeGreaterThanOrEqual(48);
    }
  });
  it('handles rotated rectangles, L, T, U and H footprints, variable dimensions and custom pitches',()=>{
    const shapes:Shape[]=[
      [[0,0],[8,0],[8,6],[0,6]],
      [[0,0],[13,0],[13,4],[4,4],[4,12],[0,12]],
      [[0,0],[11,0],[11,3],[7,3],[7,12],[4,12],[4,3],[0,3]],
      [[0,0],[13,0],[13,3],[3,3],[3,9],[13,9],[13,12],[0,12]],
      [[0,0],[13,0],[13,4],[10,4],[10,8],[13,8],[13,12],[0,12],[0,8],[3,8],[3,4],[0,4]],
    ];
    for(const shape of shapes)for(const angle of [0,Math.PI/12,Math.PI/6,Math.PI/4])for(const style of styles){
      const p=plan(rotate(shape,angle),style,style==='shed'?18:24);
      const a=inspect(p);expect(a.report.accepted,`Custom ${style} at ${angle} radians: ${a.report.rejectedReasonCodes.join(',')}`).toBe(true);
    }
  });
  it('re-solves geometry after a customer stretches, rotates or adds a wing',()=>{
    const base:Shape=[[0,0],[8,0],[8,6],[0,6]],larger:Shape=[[0,0],[13,0],[13,6],[0,6]];
    const before=inspect(plan(base,'gable')),after=inspect(plan(larger,'gable'));
    expect(before.report.accepted).toBe(true);expect(after.report.accepted).toBe(true);
    const wing=inspect(plan([[0,0],[13,0],[13,4],[4,4],[4,12],[0,12]],'hip'));
    expect(wing.report.accepted).toBe(true);expect(wing.report.valleySegments).toBeGreaterThan(0);
  });
  it('uses exact pitch if requested, without masking unsupported tall-wall geometry',()=>{
    const shape:Shape=[[0,0],[30,0],[30,28],[0,28]];
    const auto=inspect(plan(shape,'shed',42));
    expect(auto.report.accepted).toBe(true);expect(auto.resolution.modified).toBe(true);
    const exact=inspect({...plan(shape,'shed',42),roof:{...plan(shape,'shed',42).roof!,fitMode:'exact'}});
    expect(exact.report.accepted).toBe(false);
    expect(exact.report.rejectedReasonCodes).toContain('SHED_HIGH_WALL_REQUIRED');
  });
  it('does not misrepresent sketch walls or self-crossing buildings as roofable',()=>{
    const p=plan([[0,0],[8,0],[8,7],[0,7]],'flat');
    const withSketch={...p,walls:[...p.walls,{id:'new-pending-wall',start:{x:100,y:100},end:{x:108,y:101},thickness:.2,height:3}]};
    const a=inspect(withSketch);expect(a.report.ignoredWallIds).toContain('new-pending-wall');
    const self=plan([[0,0],[8,7],[8,0],[0,7]],'gable');
    const b=inspect(self);expect(b.report.accepted).toBe(false);
  });
  it('handles an expanded upper floor without inventing unbounded supports',()=>{
    const lower:Shape=[[0,0],[8,0],[8,6],[0,6]],
      huge:Shape=[[-4,-3],[12,-3],[12,9],[-4,9]];
    const a=plan(lower,'gable',25),low=walls(lower,'ground'),upper=walls(huge,'upper');
    a.walls=low;a.activeLevelId='ground';a.levels=[
      {id:'ground',name:'Ground',index:0,elevation:0,height:3.3,walls:low,openings:[],sceneObjects:[]},
      {id:'upper',name:'Upper',index:1,elevation:3.6,height:3,walls:upper,openings:[],sceneObjects:[]},
    ];
    const result=inspect(a);
    expect(result.report.accepted).toBe(false);expect(result.report.rejectedReasonCodes.length).toBeGreaterThan(0);
  });
});
