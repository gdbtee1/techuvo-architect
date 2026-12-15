// Catalog QA is diagnostic. No implementation of eaves here changes live roofs.
import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {buildOverhungRoofEnclosureV30F} from './roofEaveAssemblyV30F';
import type {FloorPlan} from '../../types/architecture';
import type {P30C} from './roofZoneGraphV30C';
const directory=join(process.cwd(),'public','templates');
const valid=(v:unknown):v is FloorPlan=>{
 const p=v as Partial<FloorPlan>|null;
 return !!p&&typeof p.id==='string'&&Array.isArray(p.walls)&&(!('levels' in p)||Array.isArray(p.levels));
};
describe('V30F catalog: actual plan overhangs, upper-story exposure & blockers',()=>{
 it('classifies 32+ actual floor plans; never mistakes QA reports for building plans',()=>{
  let plans=0,masses=0,closed=0,blocked=0,upperStoryBlocked=0;
  const codes:Record<string,number>={},rows:string[]=[];
  for(const name of readdirSync(directory).filter(f=>f.endsWith('.json')).sort()){
   const raw=JSON.parse(readFileSync(join(directory,name),'utf8')) as unknown;
   if(!valid(raw))continue;
   plans++;
   const topology=compileBuildingTopologyV30A(raw);
   for(const level of topology.levels)for(const ring of level.boundaries.filter(b=>b.kind==='outer')){
    masses++;
    const style=['hip','gable','shed','flat'].includes(raw.roof?.style??'')?
      raw.roof!.style as 'hip'|'gable'|'shed'|'flat':'hip';
    const upperStoryFootprints:P30C[][]=topology.levels
      .filter(l=>l.elevation>level.elevation+0.01)
      .flatMap(l=>l.boundaries.filter(b=>b.kind==='outer').map(b=>b.points));
    // Respect the REAL roof overhang rather than forcing it to zero.
    const d=raw.roof?.overhang??0;
    const r=buildOverhungRoofEnclosureV30F({outer:ring.points,style,
      pitchDegrees:raw.roof?.pitch??25,baseElevation:level.elevation+level.height,
      overhangMeters:d,ridgeDirection:raw.roof?.ridgeDirection==='x'?'x':
        raw.roof?.ridgeDirection==='z'?'y':'auto'}, {upperStoryFootprints});
    if(r.ok){closed++;expect(r.shell?.unmatchedEdges).toBe(0);}
    else{blocked++;const code=r.code??'UNKNOWN';codes[code]=(codes[code]??0)+1;
      if(code==='UPPER_STORY_PENDING')upperStoryBlocked++;}
    rows.push(`| ${name} | ${level.name} | ${style} | ${d} | ${r.ok?'CLOSED CANDIDATE':'BLOCKED'} | ${r.code??'—'} | ${r.eave.soffitArea.toFixed(2)} |`);
   }
  }
  expect(plans).toBeGreaterThanOrEqual(32);
  expect(closed+blocked).toBe(masses);
  console.info('TECHUVO V30F EAVE CANDIDATES',JSON.stringify({plans,masses,closed,blocked,upperStoryBlocked,codes}));
  if(process.env.TECHUVO_V30F_WRITE_REPORT==='1'){
   const dir=join(process.env.HOME||process.cwd(),'Desktop');mkdirSync(dir,{recursive:true});
   writeFileSync(join(dir,'techuvo-v30f-overhang-enclosure-coverage.md'),[
    '# Techuvo V30F — Actual overhang / shell coverage','',
    '**Geometry-only; NOT a release certificate; no live renderer, walls, ceilings or collision changed.**','',
    'Original roof overhang settings retained in tests. Upper-story overlap conservatively blocked.','',
    `Catalog plans: ${plans}`,`Building masses: ${masses}`,`Candidate closed shells: ${closed}`,
    `Blocked masses: ${blocked}`,`Upper-story blockers: ${upperStoryBlocked}`,
    `Blockers: ${JSON.stringify(codes)}`,'',
    'NOTE: V30F re-solves planes over the expanded outer footprint, which may shift ridges. This is a candidate, not exact eave continuation.',
    'Still required: upper-story exposed roof clipping and step flashing, exterior wall-to-roof sealing, per-edge soffit material assignment,',
    'realistic joinery, indoor Explore ceiling parity, and actual browser geometry validation.','',
    '| Plan | Level | Style | Overhang (m) | Candidate | Reason | Calculated soffit band (m²) |',
    '|---|---|---|---:|---|---|---:|',...rows,''].join('\n'));
  }
 });
});
