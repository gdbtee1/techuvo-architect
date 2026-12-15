// Catalog regression: every style and every building mass, including upper story
// intersections, must produce an intact *candidate*. Separate architectural QA
// remains mandatory. Do not equate closed mesh with wall/ceiling compliance.
import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import type {FloorPlan} from '../../types/architecture';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {buildOverhungRoofEnclosureV30F} from './roofEaveAssemblyV30F';
import {reviewShedRiseV33} from './roofStyleConformerV33';
import {buildRoofPreviewV31} from './roofPreviewV31';
const styles=['hip','gable','shed','flat'] as const;
describe('V33 all roof styles from live wall topology',()=>{
  it('checks every actual built-in mass without treating QA JSONs as floor plans',()=>{
    const dir=join(process.cwd(),'public','templates');let plans=0,masses=0,cases=0;
    for(const name of readdirSync(dir).filter(n=>n.endsWith('.json'))){
      const p=JSON.parse(readFileSync(join(dir,name),'utf8')) as FloorPlan;
      if(typeof p?.id!=='string'||!Array.isArray(p.walls))continue;
      plans++;const topo=compileBuildingTopologyV30A(p);
      expect(topo.safeToCompileRoof,`${name}: invalid wall topology`).toBe(true);
      for(const level of topo.levels)for(const ring of level.boundaries.filter(x=>x.kind==='outer')){
        masses++;
        const upstairs=topo.levels.filter(l=>l.elevation>level.elevation+0.01)
          .flatMap(l=>l.boundaries.filter(b=>b.kind==='outer').map(b=>b.points));
        for(const style of styles){
          cases++;
          const r=buildOverhungRoofEnclosureV30F({outer:ring.points,style,
            pitchDegrees:p.roof?.pitch??25,overhangMeters:p.roof?.overhang??0.5,
            baseElevation:level.elevation+level.height,
            ridgeDirection:p.roof?.ridgeDirection==='x'?'x':p.roof?.ridgeDirection==='z'?'y':'auto'},
            {upperStoryFootprints:upstairs,clipUpperStoriesV30G:true,clipCourtyardVoidsV31:true});
          expect(r.ok,`${name} ${level.name} ${style}: ${r.code} ${r.issues.join('; ')}`).toBe(true);
          expect(r.shell?.unmatchedEdges,`${name} ${style}: open shell`).toBe(0);
        }
      }
    }
    expect(plans).toBeGreaterThanOrEqual(32);
    expect(masses).toBeGreaterThanOrEqual(48);
    expect(cases).toBeGreaterThanOrEqual(192);
    console.info('TECHUVO_V33_GEOMETRY_CANDIDATES',JSON.stringify({plans,masses,cases}));
  });
  it('fails closed on an extremely tall shed rather than presenting a floating roof',()=>{
    const dir=join(process.cwd(),'public','templates');
    const p=JSON.parse(readFileSync(join(dir,'farm_modern_compound_deluxe.json'),'utf8')) as FloorPlan;
    const topo=compileBuildingTopologyV30A(p),lower=topo.levels[0];
    const outer=lower.boundaries.find(b=>b.kind==='outer')!.points;
    const review=reviewShedRiseV33(outer,31,{maxAutomaticRise:4});
    expect(review.ok).toBe(false);expect(review.rise).toBeGreaterThan(4);
    p.roof={...p.roof!,style:'shed',pitch:31};
    const preview=buildRoofPreviewV31(p);
    expect(preview.geometry).toBeNull();
    expect(preview.report.reasons.some(x=>x.includes('SHED_HIGH_WALL_REQUIRED'))).toBe(true);
  });
});
