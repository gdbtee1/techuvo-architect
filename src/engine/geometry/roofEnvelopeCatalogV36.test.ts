import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan} from '../../types/architecture';
import {roofInputPlanV36,buildEnvelopeV36} from './roofEnvelopeV36';

const dir=join(process.cwd(),'public','templates');
const all=readdirSync(dir).filter(n=>n.endsWith('.json')).map(n=>{
  const value=JSON.parse(readFileSync(join(dir,n),'utf8')) as unknown;
  return{filename:n,value};
});
const plans=all.filter(({value})=>{
  const p=value as Record<string,unknown>;
  return !!p&&typeof p.id==='string'&&Array.isArray(p.walls)&&
    (p.levels===undefined||Array.isArray(p.levels));
}) as {filename:string;value:FloorPlan}[];
const styles=['gable','shed','hip','flat'] as const;

describe('V36 all-catalog building-envelope release gate (NOT blanket PASS)',()=>{
 it('discovers at least 32 actual building plans, excluding QA metadata',()=>{
   expect(plans.length).toBeGreaterThanOrEqual(32);
 });
 it('does not falsely accept any unresolved roof geometry; reports per-style blocker distribution',()=>{
   const summary:Record<string,{accepted:number;rejected:number;issueCodes:Record<string,number>}>= {};
   for(const style of styles)summary[style]={accepted:0,rejected:0,issueCodes:{}};
   for(const {value} of plans)for(const style of styles){
     const input={...value,roof:{...(value.roof??{pitch:25,overhang:.5,ridgeDirection:'auto',finish:'shingle-charcoal'}),style}} as FloorPlan;
     const normalized=roofInputPlanV36(input);
     expect(normalized.roofableWalls).toBeGreaterThan(0);
     const candidate=buildEnvelopeV36(input);
     const bucket=summary[style];
     bucket[candidate.report.accepted?'accepted':'rejected']++;
     if(candidate.report.accepted){
       expect(candidate.roof).not.toBeNull();
       expect(candidate.report.uncoveredSampleCount).toBe(0);
       expect(candidate.report.unsupportedWallSegments).toBe(0);
       expect(candidate.report.issues.filter(i=>i.severity==='error')).toEqual([]);
     }else{
       expect(candidate.roof).toBeNull();
       expect(candidate.report.issues.some(i=>i.severity==='error')).toBe(true);
     }
     for(const issue of candidate.report.issues.filter(i=>i.severity==='error'))
       bucket.issueCodes[issue.code]=(bucket.issueCodes[issue.code]??0)+1;
     candidate.roof?.dispose();candidate.wallInfill?.dispose();
   }
   console.info('TECHUVO V36 ARCHITECTURAL RELEASE GATE (failed shapes are correctly REJECTED)',JSON.stringify(summary));
   expect(styles.every(s=>summary[s].accepted+summary[s].rejected===plans.length)).toBe(true);
 });
});
