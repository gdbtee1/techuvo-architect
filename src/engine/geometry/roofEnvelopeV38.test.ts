import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan,Wall} from '../../types/architecture';
import {buildEnvelopeV38} from './roofEnvelopeV38';
import {roofInputPlanV36} from './roofEnvelopeV36';
const customer=JSON.parse(readFileSync(join(process.cwd(),'src','engine','geometry','__fixtures__','customer-50-wall.json'),'utf8')) as FloorPlan;
type Shape=[number,number][];
function walls(points:Shape,prefix:string,height:number):Wall[]{return points.map(([x,y],i)=>({
  id:`${prefix}-${i}`,start:{x,y},end:{x:points[(i+1)%points.length][0],y:points[(i+1)%points.length][1]},thickness:.15,height}));}
function house(points:Shape,style:'gable'|'shed'|'hip'|'flat'='gable',pitch=20):FloorPlan{
  return{id:'new-customer',name:'New customer blank plan',units:'meters',walls:walls(points,'g',2.7),
    openings:[],sceneObjects:[],spaces:[],createdAt:'2026-01-01',updatedAt:'2026-01-01',
    roof:{style,pitch,overhang:.3,ridgeDirection:'auto',finish:'shingle-charcoal'}};
}
const rect:Shape=[[0,0],[8,0],[8,6],[0,6]];
function addSecondFloor(plan:FloorPlan,points:Shape,upperElevation=3.3):FloorPlan{
  const lower=walls(rect,'g',3.3),upper=walls(points,'u',3);
  return{...plan,walls:lower,activeLevelId:'ground',levels:[
    {id:'ground',index:0,name:'Ground Floor',elevation:0,height:3.3,walls:lower,openings:[],spaces:[],sceneObjects:[]},
    {id:'second',index:1,name:'Second Floor',elevation:upperElevation,height:3,walls:upper,openings:[],spaces:[],sceneObjects:[]},
  ]};
}
function release(assembly:ReturnType<typeof buildEnvelopeV38>){assembly.roof?.dispose();assembly.wallInfill?.dispose();assembly.upperFlashing?.dispose();assembly.junctionMetal?.dispose();}

describe('V38 physically connected candidate (not permit or production approval)',()=>{
  it('new rectangular, L and U building shells derive from walls, not template IDs',()=>{
    const shapes=[rect,[[0,0],[10,0],[10,3],[3,3],[3,10],[0,10]],
      [[0,0],[10,0],[10,2],[2,2],[2,8],[10,8],[10,10],[0,10]]] as Shape[];
    for(const vertices of shapes)for(const style of ['gable','shed','hip','flat'] as const){
      const p=house(vertices,style,style==='shed'?9:20),a=buildEnvelopeV38(p);
      expect(a.report.accepted).toBe(true);
      expect(a.report.uncoveredSamples).toBe(0);
      expect(a.report.unclassifiedTopSeams).toBe(0);
      expect(a.report.unsupportedSupportSegments).toBe(0);
      expect(a.report.unresolvedUpperWallSegments).toBe(0);
      expect(a.report.productionApproved).toBe(false);
      expect(a.report.planeSplitPoints).toBeGreaterThanOrEqual(0);
      expect(a.report.joinedMetalSeams).toBe(a.report.ridgeSegments+a.report.valleySegments);
      release(a);
    }
  });
  it('L/U Hip assemblies classify genuinely connected valleys',()=>{
    for(const shape of [
      [[0,0],[10,0],[10,3],[3,3],[3,10],[0,10]],
      [[0,0],[10,0],[10,2],[2,2],[2,8],[10,8],[10,10],[0,10]]
    ] as Shape[]){
      const a=buildEnvelopeV38(house(shape,'hip'));
      expect(a.report.accepted).toBe(true);
      expect(a.report.valleySegments).toBeGreaterThan(0);
      expect(a.junctions.some(j=>j.kind==='valley')).toBe(true);
      expect(a.junctionMetal).not.toBeNull();
      expect(a.report.joinedMetalSeams).toBe(a.report.valleySegments+a.report.ridgeSegments);
      release(a);
    }
  });
  it('inset and edge-aligned second floors construct actual roof-to-wall closures and supported lower walls',()=>{
    for(const upper of [[[2,2],[6,2],[6,5],[2,5]],[[0,0],[7,0],[7,5],[0,5]]] as Shape[]){
      for(const style of ['gable','shed','hip','flat'] as const){
        const p=addSecondFloor(house(rect,style,style==='shed'?9:20),upper);
        const a=buildEnvelopeV38(p);
        expect(a.report.accepted).toBe(true);
        expect(a.report.roofToUpperWallSegments).toBeGreaterThan(0);
        expect(a.report.unresolvedUpperWallSegments).toBe(0);
        expect(a.upperFlashing).not.toBeNull();
        if(upper[0][0]===0)expect(a.report.stackedSegments).toBeGreaterThan(0);
        release(a);
      }
    }
  });
  it('moving a customer wall rebuilds the true roof and support geometry',()=>{
    const a=buildEnvelopeV38(house(rect)),b=buildEnvelopeV38(house([[0,0],[12,0],[12,6],[0,6]]));
    expect(a.report.accepted).toBe(true);expect(b.report.accepted).toBe(true);
    const maxX=(g:NonNullable<typeof a.roof>)=>{const p=g.getAttribute('position');let max=-Infinity;
      for(let i=0;i<p.count;i++)max=Math.max(max,p.getX(i));return max;};
    expect(maxX(b.roof!)).toBeGreaterThan(maxX(a.roof!)+3);
    expect(b.report.supportWallSegments).toBeGreaterThan(a.report.supportWallSegments);
    release(a);release(b);
  });
  it('a high-pitch unsupported shed is rejected with an explicit support explanation',()=>{
    const a=buildEnvelopeV38(house(rect,'shed',54));
    expect(a.report.accepted).toBe(false);expect(a.roof).toBeNull();
    expect(a.report.rejectedReasonCodes).toContain('SHED_HIGH_WALL_REQUIRED');
  });
  it('the edited 50-wall user fixture stays unmodified; invalid gable/shed reject; flat can construct 0.3m slab-rim',()=>{
    const original=JSON.stringify(customer);
    const input=roofInputPlanV36(customer);
    expect(customer.walls).toHaveLength(50);expect(input.plan.walls).toHaveLength(48);
    for(const style of ['gable','shed'] as const){
      const a=buildEnvelopeV38({...customer,roof:{...customer.roof!,style}});
      expect(a.report.accepted).toBe(false);
      expect(a.roof).toBeNull();
      expect(a.report.issues.some(i=>i.severity==='error')).toBe(true);
      expect(a.report.unresolvedJunctions.length).toBeGreaterThanOrEqual(0);
    }
    const flat=buildEnvelopeV38({...customer,roof:{...customer.roof!,style:'flat'}});
    expect(flat.report.accepted).toBe(true);
    expect(flat.report.roofToUpperWallSegments).toBeGreaterThan(0);
    expect(flat.report.ignoredWallIds).toHaveLength(2);
    release(flat);
    expect(JSON.stringify(customer)).toBe(original);
  });
  it('unmapped legacy sculpt settings do not get silently dropped',()=>{
    const p=house(rect);p.roof!.sculptSections={main:{ridgeOffset:1}};
    const a=buildEnvelopeV38(p);
    expect(a.report.accepted).toBe(false);
    expect(a.report.rejectedReasonCodes).toContain('UNMAPPED_ROOF_CONTROLS');
  });
});

// Explicit regression: a large gable end without engineered intermediate support
// must be rejected rather than hide a 6m+ triangular wall behind the roof mesh.
describe('V38 constructibility and parametric invariants',()=>{
  it('does not pretend an enormous unsupported gable is physically constructed',()=>{
    const p=house([[0,0],[30,0],[30,30],[0,30]],'gable',35);
    const a=buildEnvelopeV38(p);
    expect(a.report.accepted).toBe(false);
    expect(a.report.rejectedReasonCodes).toContain('UNBUILT_SUPPORT_WALLS');
    expect(a.roof).toBeNull();
  });
  it('fitted ridge/valley joints have finite installed trim vertices',()=>{
    const p=house([[0,0],[12,0],[12,4],[4,4],[4,12],[0,12]],'hip',20);
    const a=buildEnvelopeV38(p);
    expect(a.report.accepted).toBe(true);
    expect(a.report.valleySegments).toBeGreaterThan(0);
    const trim=a.junctionMetal!.getAttribute('position');
    expect(trim.count).toBeGreaterThan(0);
    for(let i=0;i<trim.count;i++){
      expect(Number.isFinite(trim.getX(i))).toBe(true);
      expect(Number.isFinite(trim.getY(i))).toBe(true);
      expect(Number.isFinite(trim.getZ(i))).toBe(true);
    }
    release(a);
  });
});
