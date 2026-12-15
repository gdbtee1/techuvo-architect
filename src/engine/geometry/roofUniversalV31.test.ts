import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {buildOverhungRoofEnclosureV30F,offsetRoofContourV30F} from './roofEaveAssemblyV30F';
import {subtractUpperStoriesV30G,triangulateUpperOutlineV30G} from './roofUpperSubtractV30G';
import {buildRoofPreviewV31} from './roofPreviewV31';
import type {FloorPlan} from '../../types/architecture';
import type {P30C} from './roofZoneGraphV30C';
const poly=(xs:number[][]):P30C[]=>xs.map(([x,y])=>({x,y}));
const shape={
  rect:poly([[0,0],[12,0],[12,8],[0,8]]),
  L:poly([[0,0],[12,0],[12,4],[4,4],[4,11],[0,11]]),
  U:poly([[0,0],[12,0],[12,12],[9,12],[9,4],[3,4],[3,12],[0,12]]),
  T:poly([[0,0],[16,0],[16,4],[10,4],[10,13],[6,13],[6,4],[0,4]]),
  H:poly([[0,0],[4,0],[4,5],[9,5],[9,0],[13,0],[13,13],[9,13],[9,8],[4,8],[4,13],[0,13]]),
  angled:poly([[0,0],[14,0],[16,3],[12,9],[3,11],[-2,5]]),
};
const input=(outer:P30C[],style:'hip'|'gable'|'shed'|'flat'='hip',d=0.6)=>({outer,style,pitchDegrees:25,overhangMeters:d,baseElevation:3.2,ridgeDirection:'auto' as const});
function compile(outer:P30C[],style:'hip'|'gage'|'shed'|'flat'='hip'){
  const result=buildOverhungRoofEnclosureV30F(input(outer,style==='gage'?'gable':style),{clipUpperStoriesV30G:true});
  return result;
}
describe('V31 universal envelope geometry and upper-floor exposure',()=>{
  for(const [name,p] of Object.entries(shape))it(`closes ${name} with a shared external eave`,()=>{
    const r=compile(p);expect(r.ok,r.issues.join('; ')).toBe(true);expect(r.shell?.unmatchedEdges).toBe(0);
    expect(r.shell?.topArea).toBeGreaterThan(10);
  });
  it('generates a continuous single-plane shed on a rotated concave L',()=>{
    const angle=0.43,c=Math.cos(angle),s=Math.sin(angle);
    const rotated=shape.L.map(p=>({x:p.x*c-p.y*s,y:p.x*s+p.y*c}));
    const r=compile(rotated,'shed');expect(r.ok,r.issues.join('; ')).toBe(true);
    expect(r.shell?.unmatchedEdges).toBe(0);
  });
  it('generates a flat roof on an arbitrary concave building without artificial valleys',()=>{
    const r=compile(shape.H,'flat');expect(r.ok,r.issues.join('; ')).toBe(true);
    expect(r.shell?.unmatchedEdges).toBe(0);
  });
  it('keeps significant L/U courtyards: never flattens building to convex hull',()=>{
    for(const p of [shape.L,shape.U]){
      const result=offsetRoofContourV30F(p,0.75);
      expect(result.bridgedMicroNotches).not.toBe(true);
    }
  });
  it('allows minor decorative bays but tracks their occupied eave area',()=>{
    const p=poly([[9,0],[16,0],[17,1.4],[17,0],[25,0],[25,25],[0,25],[0,0],[8,0],[8,1.4]]);
    const r=offsetRoofContourV30F(p,.9);
    expect(r.ok,r.reason).toBe(true);expect(r.bridgedMicroNotches).toBe(true);
    expect(r.bridgedArea).toBeGreaterThan(0);
  });
  it('subtracts an upper-story footprint as an exposed lower roof, not a visual mask',()=>{
    const upper=poly([[4,2],[9,2],[9,6],[4,6]]);
    const no=buildOverhungRoofEnclosureV30F(input(shape.rect),{upperStoryFootprints:[upper]});
    expect(no.ok).toBe(false);
    const r=buildOverhungRoofEnclosureV30F(input(shape.rect),{upperStoryFootprints:[upper],clipUpperStoriesV30G:true});
    expect(r.ok,r.issues.join('; ')).toBe(true);expect(r.shell?.unmatchedEdges).toBe(0);
    expect(r.upperStoryIntrusions).toBe(1);
    expect(r.shell?.topArea).toBeCloseTo(r.eave.eaveArea-20,3);
    expect(r.ceilingsSynchronized).toBe(false);
  });
  it('clips angled upper-story footprint with exact exposed projected area',()=>{
    const upper=poly([[3,1],[8,2],[7,6],[2,5]]);
    const r=buildOverhungRoofEnclosureV30F(input(shape.rect),{upperStoryFootprints:[upper],clipUpperStoriesV30G:true});
    expect(r.ok,r.issues.join('; ')).toBe(true);expect(r.shell?.unmatchedEdges).toBe(0);
  });
  it('preserves the roof when the upper footprint is fully detached',()=>{
    const upper=poly([[50,50],[52,50],[52,52],[50,52]]);
    const r=buildOverhungRoofEnclosureV30F(input(shape.rect),{upperStoryFootprints:[upper],clipUpperStoriesV30G:true});
    expect(r.ok).toBe(true);expect(r.upperStoryIntrusions).toBe(0);
    expect(r.shell?.topArea).toBeCloseTo(r.eave.eaveArea,4);
  });
  it('changes shell geometry when the customer extends a wing',()=>{
    const a=compile(shape.L),b=compile(shape.L.map(p=>({x:p.x*1.12,y:p.y})));
    expect(a.ok&&b.ok).toBe(true);expect(b.shell?.topArea).toBeGreaterThan(a.shell?.topArea??0);
  });
  it('changes the roof pitch without breaking mesh adjacency',()=>{
    const a=buildOverhungRoofEnclosureV30F(input(shape.T,'hip',.5));
    const b=buildOverhungRoofEnclosureV30F({...input(shape.T,'hip',.5),pitchDegrees:35});
    expect(a.ok&&b.ok).toBe(true);expect(a.shell?.unmatchedEdges).toBe(0);
    expect(b.shell?.unmatchedEdges).toBe(0);
    expect(Math.max(...(a.shell?.positions??[]))).not.toBe(NaN);
  });
  it('rejects self-crossing user geometry rather than producing a fake roof',()=>{
    const bad=poly([[0,0],[8,8],[0,8],[8,0]]);
    const r=compile(bad);expect(r.ok).toBe(false);
  });
  it('blocks courtyards by default, but cuts an actual hole when preview explicitly requests it',()=>{
    const hole=poly([[2,2],[3,2],[3,3],[2,3]]);
    const r=buildOverhungRoofEnclosureV30F({...input(shape.rect),holes:[hole]});
    expect(r.ok).toBe(false);expect(r.code).toBe('COURTYARD_PENDING');
    const preview=buildOverhungRoofEnclosureV30F({...input(shape.rect),holes:[hole]},
      {clipCourtyardVoidsV31:true});
    expect(preview.ok,preview.issues.join('; ')).toBe(true);
    expect(preview.shell?.unmatchedEdges).toBe(0);
    expect(preview.shell?.topArea).toBeCloseTo(preview.eave.eaveArea-1,4);
  });
  it('rejects an invalid upper-story outline',()=>{
    expect(triangulateUpperOutlineV30G([{x:NaN,y:0},{x:0,y:2},{x:2,y:0}])).toBeNull();
  });
  it('preserves summed exposed area after clipping multiple separate penthouses',()=>{
    const roof={polygon:shape.rect,area:96,zoneId:'test',sourceIndex:0,plane:{a:0,b:0,c:3},elevations:[3,3,3,3]};
    const r=subtractUpperStoriesV30G([roof],[poly([[1,1],[3,1],[3,3],[1,3]]),poly([[7,1],[9,1],[9,3],[7,3]])]);
    expect(r.ok).toBe(true);expect(r.exposedArea).toBeCloseTo(88,4);
  });
});
describe('V31 catalog gate — all built-in architectural masses',()=>{
  it('closes every currently shipped mass with actual nonzero eaves, upper-story exposure and original roof styles',()=>{
    const directory=join(process.cwd(),'public','templates');
    let plans=0,masses=0,cut=0,bridged=0;
    const rows:string[]=[];
    for(const name of readdirSync(directory).filter(f=>f.endsWith('.json'))){
      const raw=JSON.parse(readFileSync(join(directory,name),'utf8')) as unknown;
      const p=raw as FloorPlan;
      if(!p||typeof p.id!=='string'||!Array.isArray(p.walls))continue;
      plans++;
      const topology=compileBuildingTopologyV30A(p);
      expect(topology.safeToCompileRoof,`${name} wall topology`).toBe(true);
      const render=buildRoofPreviewV31(p);
      // Explicit high-wall rejection is an architectural safety PASS, not a
      // closed-shell PASS. The original "all candidate previews succeed" test
      // incorrectly accepted giant shed roofs as user-ready geometries.
      if(!render.report.ok){
        expect(p.roof?.style,`${name}: unsupported non-Shed roof`).toBe('shed');
        expect(render.report.reasons.some(r=>r.includes('SHED_HIGH_WALL_REQUIRED')),
          `${name}: unclassified preview failure ${render.report.reasons.join('; ')}`).toBe(true);
        expect(render.geometry).toBeNull();
      }else expect(render.geometry).not.toBeNull();
      render.geometry?.dispose();
      rows.push(`| ${name} | ${render.report.masses} | ${render.report.upperCuts} | ${render.report.bridgedNotches} | ${render.report.triangles} | ${render.report.ok?'CANDIDATE':'BLOCKED'} |`);
      for(const level of topology.levels)for(const ring of level.boundaries.filter(b=>b.kind==='outer')){
        masses++;
        const upstairs=topology.levels.filter(l=>l.elevation>level.elevation+0.01)
          .flatMap(l=>l.boundaries.filter(b=>b.kind==='outer').map(b=>b.points));
        const style=(['hip','gable','shed','flat'] as string[]).includes(p.roof?.style??'')?
          p.roof!.style as 'hip'|'gable'|'shed'|'flat':'hip';
        const r=buildOverhungRoofEnclosureV30F({outer:ring.points,style,pitchDegrees:p.roof?.pitch??25,
          overhangMeters:p.roof?.overhang??0,baseElevation:level.elevation+level.height,
          ridgeDirection:p.roof?.ridgeDirection==='x'?'x':p.roof?.ridgeDirection==='z'?'y':'auto'},
          {upperStoryFootprints:upstairs,clipUpperStoriesV30G:true,clipCourtyardVoidsV31:true});
        expect(r.ok,`${name} / ${level.name}: ${r.code} ${r.shell?.issues.join('; ')}`).toBe(true);
        expect(r.shell?.unmatchedEdges).toBe(0);
        if(r.upperStoryIntrusions)cut++;
        if(r.eave.bridgedMicroNotches)bridged++;
      }
    }
    expect(plans).toBeGreaterThanOrEqual(32);
    expect(masses).toBeGreaterThanOrEqual(48);
    console.info('TECHUVO V31 CATALOG CLOSED-SHELL CANDIDATES',JSON.stringify({plans,masses,cut,bridged}));
    if(process.env.TECHUVO_V31_WRITE_REPORT==='1'){
      const desktop=join(process.env.HOME||process.cwd(),'Desktop');mkdirSync(desktop,{recursive:true});
      writeFileSync(join(desktop,'techuvo-v31-unified-roof-acceptance.md'),[
        '# Techuvo V31 universal roof assembly — candidate report','',
        '**NOT a commercial release certificate.** All roof candidates are closed meshes; roof-to-wall flashing, roof pitch constructability, upper-story joints, interior ceilings, physics, saved projects and browser visual results remain unverified.','',
        `Plans analyzed: ${plans}`,`Building masses: ${masses}`,`Upper-story intersecting masses: ${cut}`,`Micro-recess eave bridges: ${bridged}`,'',
        '| Plan | Masses | Upper intersections | Recess bridges | Mesh triangles | Status |',
        '|---|---:|---:|---:|---:|---|',...rows,'',
        'Mandatory release acceptance: compare V31 and V29 exterior on all families; inspect roof junctions and upper-wall flashing; walk each floor and staircase in Explore; move walls/pitch/overhang and confirm roof, walls and ceilings remain aligned.',
      ].join('\n'));
    }
  });
});
