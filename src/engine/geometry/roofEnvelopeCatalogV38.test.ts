import {describe,it,expect} from 'vitest';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan} from '../../types/architecture';
import {buildEnvelopeV38} from './roofEnvelopeV38';
const dir=join(process.cwd(),'public','templates');
const plans=readdirSync(dir).filter(n=>n.endsWith('.json')).map(n=>({filename:n,
  value:JSON.parse(readFileSync(join(dir,n),'utf8')) as FloorPlan}))
  .filter(x=>typeof x.value?.id==='string'&&Array.isArray(x.value?.walls));
const styles=['gable','shed','hip','flat'] as const;
describe('V38 full 32-plan × 4-style catalog release diagnostics',()=>{
  it('checks all archived plans and never promotes a rejected physical junction',()=>{
    expect(plans.length).toBeGreaterThanOrEqual(32);
    const counts:Record<string,{accepted:number;rejected:number;blockers:Record<string,number>}>= {};
    for(const style of styles)counts[style]={accepted:0,rejected:0,blockers:{}};
    for(const plan of plans)for(const style of styles){
      const candidate=buildEnvelopeV38({...plan.value,
        roof:{...plan.value.roof!,style}});
      const row=counts[style];
      if(candidate.report.accepted){
        row.accepted++;expect(candidate.roof).not.toBeNull();
        expect(candidate.report.uncoveredSamples).toBe(0);
        expect(candidate.report.unsupportedSupportSegments).toBe(0);
        expect(candidate.report.unresolvedUpperWallSegments).toBe(0);
        expect(candidate.report.unclassifiedTopSeams).toBe(0);
        expect(candidate.report.productionApproved).toBe(false);
        expect(candidate.report.joinedMetalSeams).toBe(candidate.report.ridgeSegments+candidate.report.valleySegments);
      }else{
        row.rejected++;expect(candidate.roof).toBeNull();
        expect(candidate.report.issues.some(i=>i.severity==='error')).toBe(true);
      }
      for(const code of candidate.report.rejectedReasonCodes)
        row.blockers[code]=(row.blockers[code]??0)+1;
      candidate.roof?.dispose();candidate.wallInfill?.dispose();candidate.upperFlashing?.dispose();candidate.junctionMetal?.dispose();
    }
    console.info('TECHUVO V38 — ACCEPTED GEOMETRIC CANDIDATES, NOT CERTIFIED BUILDINGS:',JSON.stringify(counts));
    for(const style of styles)expect(counts[style].accepted+counts[style].rejected).toBe(plans.length);
  });
});
