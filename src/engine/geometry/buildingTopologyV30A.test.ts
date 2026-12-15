import {describe,expect,it} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan,Wall,ArchitecturalSpace} from '../../types/architecture';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';

const W=(id:string,x:number,y:number,X:number,Y:number):Wall=>({id,start:{x,y},end:{x:X,y:Y},height:2.7,thickness:.15});
const loop=(pts:number[][],prefix='w'):Wall[]=>pts.map((p,i)=>{
  const q=pts[(i+1)%pts.length];return W(`${prefix}${i}`,p[0],p[1],q[0],q[1]);
});
const rect=(x:number,y:number,X:number,Y:number,p='w')=>loop([[x,y],[X,y],[X,Y],[x,Y]],p);
const P=(walls:Wall[],spaces:ArchitecturalSpace[]=[]):FloorPlan=>({id:'fixture',name:'Custom customer design',units:'meters',walls,spaces,openings:[],sceneObjects:[],createdAt:'x',updatedAt:'x'});
const customVoid:ArchitecturalSpace={id:'v',name:'Open courtyard',kind:'void',visible:true,elevation:0,
  boundary:[{x:3,y:3},{x:7,y:3},{x:7,y:7},{x:3,y:7}],
  floor:{materialId:'outdoor-pavers',rotation:0,scale:1}};
const result=(plan:FloorPlan)=>compileBuildingTopologyV30A(plan);
const area=(p:FloorPlan)=>result(p).levels[0].enclosedArea;

describe('V30A canonical building topology — arbitrary customer-created properties',()=>{
  it('compiles a rectangle from walls, without stored rooms',()=>{const r=result(P(rect(0,0,10,10)));expect(r.safeToCompileRoof).toBe(true);expect(r.levels[0].boundaries).toHaveLength(1);expect(r.levels[0].enclosedArea).toBeCloseTo(100);});
  it('does not invent separate roof masses for internal partitions',()=>{const r=result(P([...rect(0,0,10,10),W('partition',5,0,5,10)]));expect(r.levels[0].detectedCells).toBe(2);expect(r.levels[0].boundaries).toHaveLength(1);expect(r.levels[0].enclosedArea).toBeCloseTo(100);});
  it('rebuilds footprint/ID after an exterior wall moves',()=>{const a=result(P(rect(0,0,10,10))),b=result(P(rect(0,0,12,10)));expect(b.levels[0].enclosedArea).toBeCloseTo(120);expect(b.levels[0].boundaries[0].id).not.toBe(a.levels[0].boundaries[0].id);});
  it('preserves L-shaped envelopes',()=>{expect(area(P(loop([[0,0],[12,0],[12,4],[4,4],[4,12],[0,12]])))).toBeCloseTo(80);});
  it('preserves U-shaped envelopes',()=>{expect(area(P(loop([[0,0],[10,0],[10,2],[2,2],[2,8],[10,8],[10,10],[0,10]])))).toBeCloseTo(52);});
  it('handles angled property footprints',()=>{expect(area(P(loop([[0,0],[6,2],[4,8],[-2,6]])))).toBeCloseTo(40);});
  it('handles detached buildings as separate outer rings',()=>{const r=result(P([...rect(0,0,10,10),...rect(20,0,24,4,'annex')]));expect(r.levels[0].boundaries).toHaveLength(2);expect(r.levels[0].enclosedArea).toBeCloseTo(116);});
  it('preserves an explicitly open courtyard as a hole, not an extra roof',()=>{const r=result(P([...rect(0,0,10,10),...rect(3,3,7,7,'court')],[customVoid]));expect(r.safeToCompileRoof).toBe(true);expect(r.levels[0].boundaries.map(b=>b.kind)).toContain('hole');expect(r.levels[0].enclosedArea).toBeCloseTo(84);});
  it('refuses an unclassified nested wall ring rather than roofing it',()=>{const r=result(P([...rect(0,0,10,10),...rect(3,3,7,7,'inner')]));expect(r.safeToCompileRoof).toBe(false);expect(r.issues.some(i=>i.code==='AMBIGUOUS_OCCUPANCY')).toBe(true);});
  it('rejects open three-wall geometry',()=>{expect(result(P(rect(0,0,10,10).slice(0,3))).issues.some(i=>i.code==='NO_ENCLOSED_MASS')).toBe(true);});
  it('rejects a dangling exterior wall tail',()=>{const r=result(P([...rect(0,0,10,10),W('tail',10,10,13,13)]));expect(r.safeToCompileRoof).toBe(false);expect(r.issues.some(i=>i.code==='OPEN_WALL_GRAPH')).toBe(true);});
  it('rejects overlapping duplicate walls',()=>{const r=result(P([...rect(0,0,10,10),...rect(0,0,10,10,'again')]));expect(r.safeToCompileRoof).toBe(false);expect(r.issues.some(i=>i.code==='DUPLICATE_WALL')).toBe(true);});
  it('rejects invalid wall coordinates',()=>{const r=result(P([...rect(0,0,10,10),W('bad',0,0,NaN,2)]));expect(r.issues.some(i=>i.code==='INVALID_WALL')).toBe(true);expect(r.safeToCompileRoof).toBe(false);});
  it('uses live active walls and warns about stale level snapshots',()=>{
    const p=P(rect(0,0,12,10));p.activeLevelId='ground';p.levels=[
      {id:'ground',name:'Ground',index:0,elevation:0,height:3,walls:rect(0,0,10,10),openings:[],sceneObjects:[]},
      {id:'upper',name:'Upper',index:1,elevation:3.2,height:3,walls:rect(1,1,5,5,'up'),openings:[],sceneObjects:[]}];
    const r=result(p);expect(r.levels[0].source).toBe('active-plan-walls');expect(r.levels[0].enclosedArea).toBeCloseTo(120);expect(r.levels[0].upperMassLevelIds).toEqual(['upper']);expect(r.issues.some(i=>i.code==='ACTIVE_LEVEL_SNAPSHOT_DRIFT')).toBe(true);
  });
  it('does not derive a roof from stale room metadata without walls',()=>{
    const r=result(P([],[{...customVoid,kind:'interior'}]));expect(r.safeToCompileRoof).toBe(false);expect(r.levels[0].boundaries).toHaveLength(0);
  });
  it('samples curved exterior walls into a consistent enclosed boundary',()=>{
    const walls=rect(0,0,10,10);walls[0].curveControl={x:5,y:-3};
    const r=result(P(walls));expect(r.safeToCompileRoof).toBe(true);expect(r.levels[0].enclosedArea).toBeGreaterThan(109);
  });
  it('preserves the same topology regardless of wall array order',()=>{
    const walls=rect(0,0,10,10);const a=result(P(walls)),b=result(P([...walls].reverse()));
    expect(b.levels[0].enclosedArea).toBeCloseTo(a.levels[0].enclosedArea);
    expect(b.levels[0].boundaries[0].signedArea).toBeCloseTo(a.levels[0].boundaries[0].signedArea);
  });
  it('remains independent of roof finish, pitch, and selected architectural category',()=>{
    const p=P(rect(0,0,10,10));const a=area(p);p.roof={style:'hip',pitch:37,overhang:.8,ridgeDirection:'x',finish:'metal-black'};
    expect(area(p)).toBe(a);
  });
});

// public/templates can also hold QA reports, manifests, and lists of plans.
// Discover real plans by schema, NOT merely a .json extension or a family name.
// Any JSON syntax error still fails the suite; malformed documents that claim
// to be floor plans are tested and rejected by the compiler, not silently skipped.
function isArchitecturalPlanDocument(raw:unknown):raw is FloorPlan {
  if(!raw || typeof raw!=='object' || Array.isArray(raw))return false;
  const value=raw as Record<string,unknown>;
  return typeof value.id==='string' && Array.isArray(value.walls) &&
    (value.levels===undefined || Array.isArray(value.levels));
}

describe('V30A catalog regression (not roof/ceiling release certification)',()=>{
  const dir=join(process.cwd(),'public','templates');
  const documents=readdirSync(dir).filter(n=>n.endsWith('.json')).sort().map(filename=>({
    filename,
    data:JSON.parse(readFileSync(join(dir,filename),'utf8')) as unknown,
  }));
  const plans=documents.filter(({data})=>isArchitecturalPlanDocument(data));
  const metadata=documents.filter(({data})=>!isArchitecturalPlanDocument(data));
  it('checks at least 32 actual architectural plans, not report/manifest JSON',()=>{
    expect(plans.length).toBeGreaterThanOrEqual(32);
    expect(plans.every(({data})=>Array.isArray((data as FloorPlan).walls))).toBe(true);
  });
  it('treats non-plan JSON as metadata, without inventing building walls',()=>{
    for(const {data} of metadata){
      const report=compileBuildingTopologyV30A(data as FloorPlan);
      expect(report.safeToCompileRoof).toBe(false);
      expect(report.issues.some(i=>i.code==='INVALID_PLAN')).toBe(true);
    }
  });
  for(const {filename,data} of plans){
    it(`derives a nonempty enclosed mass from ${filename}`,()=>{
      const r=compileBuildingTopologyV30A(data as FloorPlan);
      expect(r.issues.filter(i=>i.severity==='error')).toEqual([]);
      expect(r.safeToCompileRoof).toBe(true);
      expect(r.levels.some(l=>l.enclosedArea>0&&l.boundaries.length>0)).toBe(true);
    });
  }
});

describe('V30A invalid JSON input protections',()=>{
  it('rejects a report JSON with no walls without throwing',()=>{
    const r=compileBuildingTopologyV30A({id:'qa-summary',metrics:{passed:32}} as unknown as FloorPlan);
    expect(r.safeToCompileRoof).toBe(false);
    expect(r.issues.map(i=>i.code)).toContain('INVALID_PLAN');
  });
  it('rejects a floor with missing level walls without throwing',()=>{
    const p=P(rect(0,0,10,10));
    p.levels=[{id:'upper',name:'Incomplete level'} as unknown as NonNullable<FloorPlan['levels']>[number]];
    const r=compileBuildingTopologyV30A(p);
    expect(r.safeToCompileRoof).toBe(false);
    expect(r.issues.map(i=>i.code)).toContain('INVALID_PLAN');
  });
  it('rejects a malformed wall entry rather than crashing',()=>{
    const r=result(P([...rect(0,0,10,10),null as unknown as Wall]));
    expect(r.safeToCompileRoof).toBe(false);
    expect(r.issues.map(i=>i.code)).toContain('INVALID_WALL');
  });
});
