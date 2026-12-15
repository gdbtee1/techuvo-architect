import {describe,expect,it} from 'vitest';
import type {BuildingLevel, FloorPlan} from '../../types/architecture';
import {previewStairCoreV73D, type CoreSpecV73D} from './stairCorePlannerV73D';

const levels=(n=7):BuildingLevel[]=>Array.from({length:n},(_,i)=>({
  id:`level-${i+1}`,name:`Level ${i+1}`,index:i,
  elevation:i===0?0:3.9+(i-1)*3.5,height:3.5,walls:[],openings:[],sceneObjects:[],spaces:[],staircases:[],
}));
const plan=(n=7):FloorPlan=>({id:'test',name:'Switchback House',units:'meters',
  createdAt:'2026-01-01',updatedAt:'2026-01-01',walls:[],openings:[],sceneObjects:[],levels:levels(n)});
const spec=(n=7):CoreSpecV73D=>({id:'core-a',levelIds:Array.from({length:n},(_,i)=>`level-${i+1}`),
  origin:{x:12,y:6},rotationDegrees:0,flightWidth:1.15,flightGap:0.24,
  runLength:4.2,turnLandingDepth:1.35,frontLandingDepth:1.4});
const equal=(a:number,b:number)=>expect(a).toBeCloseTo(b,6);

describe('V73D universal multistory core planner',()=>{
  it('creates exactly six two-run connections for a seven-story core',()=>{
    const result=previewStairCoreV73D(plan(),spec());
    expect(result.valid).toBe(true);
    expect(result.readyToCommit).toBe(false);
    expect(result.connections).toHaveLength(6);
    expect(result.openingsToReview).toHaveLength(12);
    expect(result.connections.every(c=>c.flights.length===2&&c.landings.length===2)).toBe(true);
    expect(result.connections.every(c=>c.flights[0].riserCount+c.flights[1].riserCount>0)).toBe(true);
  });
  it('alternates directions while preserving continuous landing entry',()=>{
    const r=previewStairCoreV73D(plan(4),spec(4));
    expect(r.valid).toBe(true);
    expect(r.connections.map(c=>c.startsInBay)).toEqual(['left','right','left']);
    for(let i=0;i<r.connections.length-1;i++){
      const a=r.connections[i].flights[1].to,b=r.connections[i+1].flights[0].from;
      equal(a.x,b.x);equal(a.y,b.y);equal(a.elevation,b.elevation);
    }
  });
  it('keeps destination landing solid, outside proposed core hole',()=>{
    const r=previewStairCoreV73D(plan(2),spec(2));
    expect(r.valid).toBe(true);
    expect(r.connections[0].landings[1].preserveStructuralFloor).toBe(true);
    const hole=r.coreFootprint,landing=r.reservedFrontLanding;
    const maxLanding=Math.max(...landing.map(p=>p.y));
    const minHole=Math.min(...hole.map(p=>p.y));
    equal(maxLanding,minHole); // touches only at a boundary, never overlapping a face
    expect(r.openingsToReview.every(o=>!o.exact)).toBe(true);
  });
  it('rejects missing, skipped, and repeated level references atomically',()=>{
    for(const ids of [['level-1','missing'],['level-1','level-3'],['level-1','level-1']]){
      const r=previewStairCoreV73D(plan(4),{...spec(4),levelIds:ids});
      expect(r.valid).toBe(false);
      expect(r.connections).toHaveLength(0);
      expect(r.openingsToReview).toHaveLength(0);
    }
  });
  it('rejects impractical rise/run and nonfinite shapes before generating work',()=>{
    const short=previewStairCoreV73D(plan(2),{...spec(2),runLength:1.5});
    expect(short.valid).toBe(false);
    expect(short.issues.some(x=>x.code==='INSUFFICIENT_RUN_FOR_STORY_RISE')).toBe(true);
    const bad=previewStairCoreV73D(plan(2),{...spec(2),rotationDegrees:Infinity});
    expect(bad.valid).toBe(false);
    expect(bad.connections).toHaveLength(0);
  });
  it('uses actual elevation differences and rotates all footprints without changing their area',()=>{
    const a=previewStairCoreV73D(plan(3),spec(3));
    const b=previewStairCoreV73D(plan(3),{...spec(3),rotationDegrees:90});
    expect(a.valid&&b.valid).toBe(true);
    equal(a.connections[0].rise,3.9);equal(a.connections[1].rise,3.5);
    const extent=(p:{x:number;y:number}[])=>[Math.max(...p.map(q=>q.x))-Math.min(...p.map(q=>q.x)),Math.max(...p.map(q=>q.y))-Math.min(...p.map(q=>q.y))];
    const [ax,az]=extent(a.coreFootprint),[bx,bz]=extent(b.coreFootprint);
    equal(ax,bz);equal(az,bx);
  });
  it('does not mutate the existing seven-level authored building or its working staircase',()=>{
    const p=plan();
    p.levels![0].staircases=[{id:'original-good-stair',name:'Main Interior Stair',type:'straight',
      sourceLevelId:'level-1',destinationLevelId:'level-2',position:{x:1,y:1},rotation:0,
      width:1.2,length:6,totalRise:3.9,stepCount:22,landingDepth:1.2,material:'oak',
      railingLeft:true,railingRight:true,visible:true}];
    const before=JSON.stringify(p);
    const a=previewStairCoreV73D(p,spec()),b=previewStairCoreV73D(p,spec());
    expect(JSON.stringify(p)).toBe(before);
    expect(a).toEqual(b);
    expect(p.levels![0].staircases![0].id).toBe('original-good-stair');
  });
  it('never claims collision, headroom or Boolean cutout validation',()=>{
    const r=previewStairCoreV73D(plan(2),spec(2));
    expect(r.notYetVerified.some(s=>s.includes('Boolean'))).toBe(true);
    expect(r.notYetVerified.some(s=>s.includes('headroom'))).toBe(true);
    expect(r.readyToCommit).toBe(false);
  });
});
