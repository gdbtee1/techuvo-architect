// This catalog test is a READINESS DIAGNOSTIC. A manifold candidate for a
// zero-overhang roof mass cannot certify an entire multi-story building.
import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {buildRoofEnclosureV30E} from './roofEnclosureV30E';
import type {FloorPlan} from '../../types/architecture';
const directory=join(process.cwd(),'public','templates');
const valid=(v:unknown):v is FloorPlan=>{
 const p=v as Partial<FloorPlan>|null;
 return !!p&&typeof p.id==='string'&&Array.isArray(p.walls)&&(!('levels'in p)||Array.isArray(p.levels));
};
describe('V30E catalog — geometrically closed single-mass shells, not roof certification',()=>{
 it('classifies actual plans and rejects metadata JSON',()=>{
  let plans=0,masses=0,closed=0,blocked=0;const codes:Record<string,number>={};
  const rows:string[]=[];
  for(const name of readdirSync(directory).filter(f=>f.endsWith('.json')).sort()){
   const json=JSON.parse(readFileSync(join(directory,name),'utf8')) as unknown;
   if(!valid(json))continue;plans++;
   const topology=compileBuildingTopologyV30A(json);
   for(const level of topology.levels)for(const ring of level.boundaries.filter(b=>b.kind==='outer')){
    masses++;
    const style=['hip','gable','shed','flat'].includes(json.roof?.style??'')?
      json.roof!.style as 'hip'|'gable'|'shed'|'flat':'hip';
    // Set overhang=0 ONLY for the kernel diagnostic: production projects must
    // never silently drop their roof.overhang setting.
    const r=buildRoofEnclosureV30E({outer:ring.points,style,
      pitchDegrees:json.roof?.pitch??25,baseElevation:level.elevation+level.height,
      overhangMeters:0,ridgeDirection:json.roof?.ridgeDirection==='x'?'x':json.roof?.ridgeDirection==='z'?'y':'auto'});
    if(r.ok){closed++;expect(r.unmatchedEdges).toBe(0);}
    else{blocked++;const code=r.code??'UNKNOWN';codes[code]=(codes[code]??0)+1;}
    rows.push(`| ${name} | ${level.name} | ${style} | ${r.ok?'CLOSED CANDIDATE':'BLOCKED'} | ${r.code??'—'} | ${r.boundarySegments} |`);
   }
  }
  expect(plans).toBeGreaterThanOrEqual(32);
  expect(closed+blocked).toBe(masses);
  expect(closed).toBeGreaterThan(0);
  console.info('TECHUVO V30E ENCLOSURE CANDIDATES',JSON.stringify({plans,masses,closed,blocked,codes}));
  if(process.env.TECHUVO_V30E_WRITE_REPORT==='1'){
    const dir=join(process.env.HOME||process.cwd(),'Desktop');mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,'techuvo-v30e-roof-enclosure-coverage.md'),[
      '# Techuvo V30E — Closed roof shell geometry candidates','',
      '**Not a commercial release certificate. Production rendering and Explore ceilings are unchanged.**','',
      'Diagnostic setup: single mass, overhang forced to ZERO, no upper-story intersection.','',
      `Catalog plans: ${plans}`,`Building masses: ${masses}`,
      `Closed-shell candidates: ${closed}`,`Blocked masses: ${blocked}`,
      `Failure reasons: ${JSON.stringify(codes)}`,'',
      'Still missing: real shared overhang/eaves, gable/shed concave joining, upper-story subtraction, wall infill, roof flashing,',
      'interior ceiling parity, external material integration, physics inspection and live browser walkthrough.','',
      '| Template | Level | Style | Status | Blocker | Exterior segments |',
      '|---|---|---|---|---|---:|',...rows,''].join('\n'));
  }
 });
});
