import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan} from '../../types/architecture';
import {analyzeRoofConstructionV34} from './roofConstructionV34';
function validPlan(data:unknown):data is FloorPlan{
 const d=data as {walls?:unknown;roof?:unknown;name?:unknown}|null;
 return !!d&&Array.isArray(d.walls)&&typeof d.name==='string';
}
describe('V34 support audit — architectural catalog, not simulated approval',()=>{
 it('classifies every valid plan, does not treat QA JSON as floor plans',()=>{
  const root='public/templates';expect(existsSync(root)).toBe(true);
  let count=0,blocked=0;
  for(const f of readdirSync(root).filter(x=>x.endsWith('.json'))){
   const data:unknown=JSON.parse(readFileSync(join(root,f),'utf8'));
   if(!validPlan(data))continue;
   count++;
   for(const style of ['gable','shed'] as const){
     const p={...data,roof:{style,pitch:31,overhang:0.9,ridgeDirection:'auto',finish:'shingle-charcoal'}} as FloorPlan;
     const r=analyzeRoofConstructionV34(p);
     expect(r.masses.length,`No structural mass for ${f}/${style}`).toBeGreaterThan(0);
     if(!r.safe)blocked++;
     // A partially analyzed unsupported roof must NEVER imply commercial readiness.
     expect(r.safe).toBe(!r.masses.some(m=>m.status==='blocked'));
   }
  }
  expect(count).toBeGreaterThanOrEqual(32);
  console.info('TECHUVO V34 CONSTRUCTION SUPPORT COVERAGE',JSON.stringify({plans:count,stylesChecked:count*2,blockedDesignConfigurations:blocked}));
 });
});
