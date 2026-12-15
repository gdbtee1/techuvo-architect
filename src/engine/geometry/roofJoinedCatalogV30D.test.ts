// This catalog audit records blocked cases as diagnostics, never as passed roofs.
import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {buildJoinedRoofAssemblyV30D} from './roofJoinedAssemblyV30D';
import type {FloorPlan} from '../../types/architecture';
const directory=join(process.cwd(),'public','templates');
const valid=(raw:unknown):raw is FloorPlan=>{
 const p=raw as Partial<FloorPlan>|null;
 return !!p&&typeof p.id==='string'&&Array.isArray(p.walls)&&(!('levels' in p)||Array.isArray(p.levels));
};
describe('V30D catalog — candidate top-surface diagnostics, not renderer approval',()=>{
 it('classifies every real building mass and writes optional report',()=>{
  const rows:string[]=[];let plans=0,masses=0,candidate=0,blocked=0;
  const codes:Record<string,number>={};
  for(const name of readdirSync(directory).filter(n=>n.endsWith('.json')).sort()){
   const json=JSON.parse(readFileSync(join(directory,name),'utf8')) as unknown;
   if(!valid(json))continue;plans++;
   const topology=compileBuildingTopologyV30A(json);
   for(const level of topology.levels)for(const b of level.boundaries.filter(r=>r.kind==='outer')){
    masses++;
    const style=['hip','gable','shed','flat'].includes(json.roof?.style??'')?
      json.roof!.style as 'hip'|'gable'|'shed'|'flat':'hip';
    // Analyze roof planes against the wall-derived footprint WITHOUT overhang;
    // real eave and upper-story construction remain separate release gates.
    const r=buildJoinedRoofAssemblyV30D({outer:b.points,style,
      pitchDegrees:json.roof?.pitch??25,baseElevation:level.elevation+level.height,
      overhangMeters:0,ridgeDirection:json.roof?.ridgeDirection==='x'?'x':json.roof?.ridgeDirection==='z'?'y':'auto'});
    if(r.ok){candidate++;expect(r.coveredArea).toBeCloseTo(r.sourceArea,1);}
    else{blocked++;codes[r.code??'UNKNOWN']=(codes[r.code??'UNKNOWN']??0)+1;}
    rows.push(`| ${name} | ${level.name} | ${style} | ${r.joinedFaces.length} | ${r.triangles} | ${r.ok?'TOP CANDIDATE':'BLOCKED'} | ${r.code??'—'} |`);
   }
  }
  expect(plans).toBeGreaterThanOrEqual(32);
  expect(candidate+blocked).toBe(masses);
  console.info('TECHUVO V30D JOINED SURFACE COVERAGE',JSON.stringify({plans,masses,candidate,blocked,codes}));
  if(process.env.TECHUVO_V30D_WRITE_REPORT==='1'){
   const out=join(process.env.HOME||process.cwd(),'Desktop');mkdirSync(out,{recursive:true});
   writeFileSync(join(out,'techuvo-v30d-joined-roof-coverage.md'),[
    '# Techuvo V30D — Joined roof TOP-surface coverage','',
    '**NOT a watertight-roof, enclosure, browser, or commercial release certificate.**','',
    `Plans: ${plans}`,`Building masses: ${masses}`,
    `Joined candidate top surfaces: ${candidate}`,`Blocked masses: ${blocked}`,
    `Blockers: ${JSON.stringify(codes)}`,'',
    'Known missing: concave exterior eaves and soffits, upper-story occlusion,',
    'vertical closure for stepped seams, underside, ceilings and Explore collider parity.',
    'No renderer has been switched. Every candidate still requires exterior/Explore acceptance.','',
    '| Template | Level | Style | Clipped facets | Triangles | Status | Blocker |',
    '|---|---|---|---:|---:|---|---|',...rows,''].join('\n'));
  }
 });
});
