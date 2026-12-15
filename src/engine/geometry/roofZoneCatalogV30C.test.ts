// Coverage audit for actual Techuvo plans — diagnostics, not a roof release gate.
import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {solveConnectedRoofZonesV30C} from './roofZoneGraphV30C';
import type {FloorPlan} from '../../types/architecture';
const directory=join(process.cwd(),'public','templates');
function validPlan(raw:unknown):raw is FloorPlan{
  const p=raw as Record<string,unknown>|null;
  return !!p&&typeof p==='object'&&!Array.isArray(p)&&typeof p.id==='string'&&Array.isArray(p.walls)&&
    (!('levels' in p)||Array.isArray(p.levels));
}
const plans=readdirSync(directory).filter(n=>n.endsWith('.json')).sort().map(name=>({name,json:JSON.parse(readFileSync(join(directory,name),'utf8')) as unknown})).filter(d=>validPlan(d.json));
describe('V30C canonical catalog: honest concave-zone diagnostics',()=>{
 it('classifies 32+ actual plans without treating QA reports as floor plans',()=>{
   expect(plans.length).toBeGreaterThanOrEqual(32);
   const rows:string[]=[];let masses=0,withZones=0,unsupported=0,requiresFinishing=0,totalJoints=0;
   const unsupportedByCode:Record<string,number>={};
   for(const {name,json} of plans){const p=json as FloorPlan;
     const t=compileBuildingTopologyV30A(p);
     for(const l of t.levels)for(const b of l.boundaries.filter(r=>r.kind==='outer')){
       masses++;
       const style=['hip','gable','shed','flat'].includes(p.roof?.style||'')?p.roof!.style as 'hip'|'gable'|'shed'|'flat':'hip';
       const r=solveConnectedRoofZonesV30C({outer:b.points,style,pitchDegrees:p.roof?.pitch??25,
         overhangMeters:p.roof?.overhang??0.5,baseElevation:l.elevation+l.height,
         ridgeDirection:p.roof?.ridgeDirection==='x'?'x':p.roof?.ridgeDirection==='z'?'y':'auto'});
       if(r.ok){withZones++;expect(r.coveredArea).toBeCloseTo(r.sourceArea,1);totalJoints+=r.joints.length;
         if(r.readiness!=='intersection-ready')requiresFinishing++;}
       else{unsupported++;const code=r.code||'UNSPECIFIED';unsupportedByCode[code]=(unsupportedByCode[code]||0)+1;
         expect(r.readiness).toBe('unsupported');}
       rows.push(`| ${name} | ${l.name} | ${style} | ${r.zones.length} | ${r.joints.length} | ${r.readiness} | ${r.code||r.issues.slice(0,1).join('; ')} |`);
     }
   }
   expect(masses).toBeGreaterThan(0);expect(withZones+unsupported).toBe(masses);
   console.info('TECHUVO V30C ZONE COVERAGE',JSON.stringify({plans:plans.length,masses,withZones,unsupported,requiresFinishing,totalJoints,unsupportedByCode}));
   if(process.env.TECHUVO_V30C_WRITE_REPORT==='1'){
     const out=join(process.env.HOME||process.cwd(),'Desktop');mkdirSync(out,{recursive:true});
     writeFileSync(join(out,'techuvo-v30c-roof-zone-coverage.md'),[
       '# Techuvo V30C — Connected roof-zone graph coverage',
       '', '**DIAGNOSTIC ONLY. No roof is approved for construction or deployment.**',
       '', `Real catalog plans: ${plans.length}`,`Building masses: ${masses}`,`Masses with geometric zone candidates: ${withZones}`,
       `Unsupported mass/style combinations: ${unsupported}`,`Candidates requiring junction/eave finishing: ${requiresFinishing}`,
       `Plane-intersection candidate segments: ${totalJoints}`,`Unsupported codes: ${JSON.stringify(unsupportedByCode)}`,
       '', 'A candidate intersection is NOT a watertight joined roof: overhang, top-envelope face clipping, vertical wall closure,',
       'multi-story occlusion, roof fall/drainage, PBR surface UVs and Explore ceiling/collider parity remain future gates.',
       '', '| Template | Level | Roof style | Zones | Candidate joint segments | Status | Diagnostic |',
       '|---|---|---|---:|---:|---|---|',...rows,''].join('\n'));
   }
 });
});
