import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan,Wall} from '../../types/architecture';
import {buildEnvelopeV37} from './roofEnvelopeV37';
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
function release(assembly:ReturnType<typeof buildEnvelopeV37>){assembly.roof?.dispose();assembly.wallInfill?.dispose();assembly.upperFlashing?.dispose();}

describe('V37 physically connected candidate (not permit or production approval)',()=>{
  it('new rectangular, L and U building shells derive from walls, not template IDs',()=>{
    const shapes=[rect,[[0,0],[10,0],[10,3],[3,3],[3,10],[0,10]],
      [[0,0],[10,0],[10,2],[2,2],[2,8],[10,8],[10,10],[0,10]]] as Shape[];
    for(const vertices of shapes)for(const style of ['gable','shed','hip','flat'] as const){
      const p=house(vertices,style,style==='shed'?9:20),a=buildEnvelopeV37(p);
      expect(a.report.accepted).toBe(true);
      expect(a.report.uncoveredSamples).toBe(0);
      expect(a.report.unclassifiedTopSeams).toBe(0);
      expect(a.report.unsupportedSupportSegments).toBe(0);
      expect(a.report.unresolvedUpperWallSegments).toBe(0);
      expect(a.report.productionApproved).toBe(false);
      release(a);
    }
  });
  it('L/U Hip assemblies classify genuinely connected valleys',()=>{
    for(const shape of [
      [[0,0],[10,0],[10,3],[3,3],[3,10],[0,10]],
      [[0,0],[10,0],[10,2],[2,2],[2,8],[10,8],[10,10],[0,10]]
    ] as Shape[]){
      const a=buildEnvelopeV37(house(shape,'hip'));
      expect(a.report.accepted).toBe(true);
      expect(a.report.valleySegments).toBeGreaterThan(0);
      expect(a.junctions.some(j=>j.kind==='valley')).toBe(true);
      release(a);
    }
  });
  it('inset and edge-aligned second floors construct actual roof-to-wall closures and supported lower walls',()=>{
    for(const upper of [[[2,2],[6,2],[6,5],[2,5]],[[0,0],[7,0],[7,5],[0,5]]] as Shape[]){
      for(const style of ['gable','shed','hip','flat'] as const){
        const p=addSecondFloor(house(rect,style,style==='shed'?9:20),upper);
        const a=buildEnvelopeV37(p);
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
    const a=buildEnvelopeV37(house(rect)),b=buildEnvelopeV37(house([[0,0],[12,0],[12,6],[0,6]]));
    expect(a.report.accepted).toBe(true);expect(b.report.accepted).toBe(true);
    const maxX=(g:NonNullable<typeof a.roof>)=>{const p=g.getAttribute('position');let max=-Infinity;
      for(let i=0;i<p.count;i++)max=Math.max(max,p.getX(i));return max;};
    expect(maxX(b.roof!)).toBeGreaterThan(maxX(a.roof!)+3);
    expect(b.report.supportWallSegments).toBeGreaterThan(a.report.supportWallSegments);
    release(a);release(b);
  });
  it('a high-pitch unsupported shed is rejected with an explicit support explanation',()=>{
    const a=buildEnvelopeV37(house(rect,'shed',54));
    expect(a.report.accepted).toBe(false);expect(a.roof).toBeNull();
    expect(a.report.rejectedReasonCodes).toContain('SHED_HIGH_WALL_REQUIRED');
  });
  it('the edited 50-wall user fixture stays unmodified; invalid gable/shed reject; flat can construct 0.3m slab-rim',()=>{
    const original=JSON.stringify(customer);
    const input=roofInputPlanV36(customer);
    expect(customer.walls).toHaveLength(50);expect(input.plan.walls).toHaveLength(48);
    for(const style of ['gable','shed'] as const){
      const a=buildEnvelopeV37({...customer,roof:{...customer.roof!,style}});
      expect(a.report.accepted).toBe(false);
      expect(a.roof).toBeNull();
      expect(a.report.issues.some(i=>i.severity==='error')).toBe(true);
      expect(a.report.unresolvedJunctions.length).toBeGreaterThanOrEqual(0);
    }
    const flat=buildEnvelopeV37({...customer,roof:{...customer.roof!,style:'flat'}});
    expect(flat.report.accepted).toBe(true);
    expect(flat.report.roofToUpperWallSegments).toBeGreaterThan(0);
    expect(flat.report.ignoredWallIds).toHaveLength(2);
    release(flat);
    expect(JSON.stringify(customer)).toBe(original);
  });
  it('unmapped legacy sculpt settings do not get silently dropped',()=>{
    const p=house(rect);p.roof!.sculptSections={main:{ridgeOffset:1}};
    const a=buildEnvelopeV37(p);
    expect(a.report.accepted).toBe(false);
    expect(a.report.rejectedReasonCodes).toContain('UNMAPPED_ROOF_CONTROLS');
  });
});
