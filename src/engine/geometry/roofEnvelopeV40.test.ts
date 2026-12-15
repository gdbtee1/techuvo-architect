import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan,Wall} from '../../types/architecture';
import {buildEnvelopeV40} from './roofEnvelopeV40';
import {listRoofAreasV40} from './roofAreaIdentityV40';

const fixtures=join(process.cwd(),'public/templates');
const catalog=readdirSync(fixtures).filter(f=>f.endsWith('.json')).map(f=>({name:f,plan:JSON.parse(readFileSync(join(fixtures,f),'utf8')) as FloorPlan}))
  .filter(x=>x.plan.id&&Array.isArray(x.plan.walls));
const customer=JSON.parse(readFileSync(join(process.cwd(),'src/engine/geometry/__fixtures__/customer-50-wall.json'),'utf8')) as FloorPlan;
const styles=['gable','shed','hip','flat'] as const;
type Shape=[number,number][];
function p(shape:Shape,style:NonNullable<FloorPlan['roof']>['style']='gable',pitch=24):FloorPlan{
  const walls:Wall[]=shape.map(([x,y],i)=>({id:`wall-${i}`,start:{x,y},end:{x:shape[(i+1)%shape.length][0],y:shape[(i+1)%shape.length][1]},height:3.3,thickness:.2,materialId:'brick-red'}));
  return{id:'customer',name:'Customer property',units:'meters',walls,openings:[],sceneObjects:[],createdAt:'',updatedAt:'',
    roof:{style,pitch,overhang:.4,ridgeDirection:'auto',finish:'shingle-weathered',fitMode:'auto'}};
}
function release(a:ReturnType<typeof buildEnvelopeV40>){for(const k of ['roof','wallInfill','upperFlashing','junctionMetal'] as const)a[k]?.dispose();for(const m of a.materialWallInfill)m.geometry.dispose();}
function inspect(plan:FloorPlan){
  const original=JSON.stringify(plan);const result=buildEnvelopeV40(plan);
  expect(JSON.stringify(plan)).toBe(original);
  if(result.report.accepted){
    expect(result.roof).not.toBeNull();expect(result.report.uncoveredSamples).toBe(0);
    expect(result.report.unsupportedSupportSegments).toBe(0);expect(result.report.unresolvedUpperWallSegments).toBe(0);
    for(const key of ['roof','wallInfill','upperFlashing','junctionMetal'] as const){
      const g=result[key];if(!g)continue;const attr=g.getAttribute('position');
      expect(attr.count%3).toBe(0);for(let i=0;i<attr.count;i++)
        expect([attr.getX(i),attr.getY(i),attr.getZ(i)].every(Number.isFinite)).toBe(true);
    }
  }else{expect(result.roof).toBeNull();expect(result.report.rejectedReasonCodes.length).toBeGreaterThan(0);}
  release(result);return result;
}
function rotate(shape:Shape,angle:number):Shape{const cos=Math.cos(angle),sin=Math.sin(angle);
  return shape.map(([x,y])=>[Math.round((x*cos-y*sin)*1e5)/1e5,Math.round((x*sin+y*cos)*1e5)/1e5]);}

describe('V40 independent geometric roof areas and customer editing',()=>{
  it('runs every 32-plan x four-style catalog geometry gate',()=>{
    expect(catalog.length).toBeGreaterThanOrEqual(32);
    for(const {name,plan} of catalog)for(const style of styles){
      const a=inspect({...plan,roof:{...plan.roof!,style}});
      expect(a.report.accepted,`${name} ${style}: ${a.report.rejectedReasonCodes.join(',')}`).toBe(true);
    }
  });
  it('keeps the upper farmhouse Gable at 31 degrees while fitting its lower wing',()=>{
    const a=inspect({...customer,roof:{...customer.roof!,style:'gable',fitMode:'auto'}});
    expect(a.report.accepted).toBe(true);expect(a.resolution.areas.length).toBe(2);
    const upper=a.resolution.areas.find(x=>x.levelName==='Second Floor')!;
    const lower=a.resolution.areas.find(x=>x.levelName==='Ground Floor')!;
    expect(upper.constructedPitch).toBe(31);expect(lower.constructedPitch).toBeGreaterThan(10);
    expect(lower.constructedPitch).toBeLessThanOrEqual(30.999);expect(a.resolution.requiresApproval).toBe(true);
  });
  it('constrains Shed and Hip on each farmhouse roof area separately, not one global pitch',()=>{
    for(const style of ['shed','hip'] as const){const a=inspect({...customer,roof:{...customer.roof!,style,fitMode:'auto'}});
      expect(a.report.accepted).toBe(true);expect(a.resolution.areas.length).toBe(2);
      const [x,y]=a.resolution.areas.map(z=>z.constructedPitch);expect(Math.abs(x-y)).toBeGreaterThan(.25);
    }
  });
  it('handles arbitrary rotated rectangle, L, T, U, H customer shapes for four styles',()=>{
    const shapes:Shape[]=[
      [[0,0],[8,0],[8,6],[0,6]],
      [[0,0],[13,0],[13,4],[4,4],[4,12],[0,12]],
      [[0,0],[11,0],[11,3],[7,3],[7,12],[4,12],[4,3],[0,3]],
      [[0,0],[13,0],[13,3],[3,3],[3,9],[13,9],[13,12],[0,12]],
      [[0,0],[13,0],[13,4],[10,4],[10,8],[13,8],[13,12],[0,12],[0,8],[3,8],[3,4],[0,4]],
    ];
    for(const shape of shapes)for(const angle of [0,Math.PI/12,Math.PI/6,Math.PI/4])for(const style of styles){
      const a=inspect(p(rotate(shape,angle),style,style==='shed'?18:24));expect(a.report.accepted).toBe(true);
    }
  });
  it('preserves stable exterior-wall area identity when the customer moves or extends its walls',()=>{
    const base=p([[0,0],[10,0],[10,6],[0,6]],'gable');
    const id=listRoofAreasV40(base)[0].id;
    const edit=p([[0,0],[15,0],[15,6],[0,6]],'gable');
    expect(listRoofAreasV40(edit)[0].id).toBe(id);
    const before=inspect(base),after=inspect({...edit,roof:{...edit.roof!,areaOverrides:{[id]:{pitch:18,fitMode:'exact'}}}});
    expect(before.report.accepted).toBe(true);expect(after.report.accepted).toBe(true);
    expect(after.resolution.areas[0].constructedPitch).toBe(18);
  });
  it('does not silently migrate roof settings after the anchor wall disappears',()=>{
    const base=p([[0,0],[9,0],[9,7],[0,7]],'gable');
    const id=listRoofAreasV40(base)[0].id;
    const edited=p([[0,0],[9,0],[9,7],[0,7]],'gable');
    edited.walls=edited.walls.map(w=>({...w,id:`new-${w.id}`}));
    edited.roof!.areaOverrides={[id]:{pitch:24,fitMode:'exact'}};
    const result=inspect(edited);
    expect(result.report.accepted).toBe(false);expect(result.report.rejectedReasonCodes).toContain('ROOF_AREA_ANCHOR_LOST');
  });
  it('respects exact per-area geometry instead of silently lowering the customer pitch',()=>{
    const base={...customer,roof:{...customer.roof!,style:'shed' as const,fitMode:'auto' as const}};
    const areas=listRoofAreasV40(base);expect(areas.length).toBe(2);
    const exact={...base,roof:{...base.roof,areaOverrides:{[areas[0].id]:{pitch:31,fitMode:'exact' as const}}}};
    const result=inspect(exact);
    expect(result.report.accepted).toBe(false);
    expect(result.report.rejectedReasonCodes.length).toBeGreaterThan(0);
  });
  it('rejects invalid controls, manual sketching, and unsafe roof geometry',()=>{
    const base=p([[0,0],[30,0],[30,28],[0,28]],'shed',42);
    const id=listRoofAreasV40(base)[0].id;
    const invalid=inspect({...base,roof:{...base.roof!,areaOverrides:{[id]:{pitch:100}}}});
    expect(invalid.report.accepted).toBe(false);expect(invalid.report.rejectedReasonCodes).toContain('INVALID_ROOF_AREA_CONTROL');
    const self=inspect(p([[0,0],[8,7],[8,0],[0,7]],'gable'));
    expect(self.report.accepted).toBe(false);
    const roofOutline=inspect({...base,roof:{...base.roof!,footprint:[{x:0,y:0},{x:10,y:0},{x:0,y:10}]}});
    expect(roofOutline.report.rejectedReasonCodes).toContain('UNMAPPED_ROOF_CONTROLS');
  });
  it('does not invent supporting walls for an extreme unsupported upper floor',()=>{
    const first=p([[0,0],[8,0],[8,6],[0,6]],'gable',25);
    const upper=p([[-4,-3],[12,-3],[12,9],[-4,9]],'gable',25);
    const multi={...first,activeLevelId:'ground',levels:[
      {id:'ground',name:'Ground',index:0,elevation:0,height:3.3,walls:first.walls,openings:[],sceneObjects:[]},
      {id:'upper',name:'Upper',index:1,elevation:3.6,height:3,walls:upper.walls.map(w=>({...w,id:'upper-'+w.id})),openings:[],sceneObjects:[]},
    ]};
    const result=inspect(multi);expect(result.report.accepted).toBe(false);
  });
});
