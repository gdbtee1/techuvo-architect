// Catalog coverage report. A pass means every roof mass was classified honestly,
// NOT that the product is roof-ready. Unsupported concave rings are expected.
import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan} from '../../types/architecture';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {solveRoofPlanesV30B,type RoofStyleV30B} from './roofPlaneIntersectionsV30B';
const dir=join(process.cwd(),'public','templates');
function isPlan(input:unknown):input is FloorPlan {const x=input as Record<string,unknown>|null;
  return !!x&&typeof x==='object'&&!Array.isArray(x)&&typeof x.id==='string'&&Array.isArray(x.walls)&&(!('levels' in x)||Array.isArray(x.levels));}
const supported=new Set(['hip','gable','shed','flat']);
const documents=readdirSync(dir).filter(name=>name.endsWith('.json')).sort().map(name=>({name,json:JSON.parse(readFileSync(join(dir,name),'utf8')) as unknown}));
const plans=documents.filter(x=>isPlan(x.json));
describe('V30B per-mass catalog audit (not a commercial-release gate)',()=>{
  it('classifies every real template mass, without inventing roofs for unsupported topology',()=>{
    expect(plans.length).toBeGreaterThanOrEqual(32);
    const reasons:Record<string,number>={};const rows:string[]=[];let masses=0,solvable=0,empty=0;
    for(const {name,json} of plans){
      const plan=json as FloorPlan;
      const topology=compileBuildingTopologyV30A(plan);
      for(const level of topology.levels)for(const ring of level.boundaries){
        if(ring.kind!=='outer')continue;
        masses++;
        const style=supported.has(plan.roof?.style||'')?(plan.roof?.style as RoofStyleV30B):'hip';
        const result=solveRoofPlanesV30B({outer:ring.points,baseElevation:level.elevation+level.height,
          style,pitchDegrees:plan.roof?.pitch??25,overhangMeters:plan.roof?.overhang??0.5,
          ridgeDirection:plan.roof?.ridgeDirection==='x'?'x':plan.roof?.ridgeDirection==='z'?'y':'auto'});
        const status=result.ok?'SOLVED':result.code||'UNCLASSIFIED';
        reasons[status]=(reasons[status]||0)+1;if(result.ok){solvable++;expect(result.area).toBeGreaterThan(0)}
        else expect(result.readiness).toBe('unsupported');
        rows.push(`| ${name} | ${level.name} | ${style} | ${status} |`);
      }
      if(!topology.levels.some(l=>l.boundaries.some(b=>b.kind==='outer')))empty++;
    }
    expect(masses).toBeGreaterThan(0);expect(solvable).toBeLessThanOrEqual(masses);expect(empty).toBe(0);
    console.info('TECHUVO V30B COVERAGE',JSON.stringify({plans:plans.length,masses,solvable,reasons}));
    if(process.env.TECHUVO_V30B_WRITE_REPORT==='1'){
      const out=join(process.env.HOME||process.cwd(),'Desktop');mkdirSync(out,{recursive:true});
      writeFileSync(join(out,'techuvo-v30b-roof-plane-coverage.md'),
        ['# Techuvo V30B — Explicit roof-plane coverage',
         'This is NOT a roof or ceiling acceptance certificate.',
         '',`Architectural plans: ${plans.length}`,`Exterior building masses: ${masses}`,
         `Convex masses solved: ${solvable}`,`Unsupported or deferred: ${masses-solvable}`,
         '',`Reasons: ${JSON.stringify(reasons)}`,'',
         '| Template | Level | Roof style | Result |','|---|---|---|---|',...rows,
         '', 'V30B does not rebuild live roofs. It does not solve concave valleys, upper-floor subtraction, courtyards, ceiling gaps or physics.'].join('\n')+'\n');
    }
  });
});
