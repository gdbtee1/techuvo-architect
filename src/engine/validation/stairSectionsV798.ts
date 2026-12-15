/**
 * V79.8: geometry-derived, unfolded stair section and line/solid intersections.
 * Canonical V47 treads and V73P slab solids are the only geometry authorities.
 * Distances/clearances are in metres, Y upwards. Sections are NTS; computed
 * dimensions are model measurements, never engineering/code certification.
 * This tests finitely many longitudinal transects across each tread: it is
 * not a complete swept-volume collision/cross-section proof.
 */
import type {ArchitecturalStaircase,BuildingLevel,FloorPlan,Point2D} from '../../types/architecture';
import {compileStairAssemblyV47,type StepV47} from '../geometry/stairAssemblyV47';
import {compileLevelSlabAssemblyV73P,type LevelSlabAssemblyV73P} from '../geometry/slabConstructionV73P';
import {classifyModeledSlabAtPointV797} from './stairHeadroomV797';

export const STAIR_SECTION_TARGET_V798 = 2.05;
const EPS=1e-8;
const rnd=(n:number)=>Math.round(n*1000)/1000;
export type StairSectionIssueV798={severity:'error'|'review';code:string;owner:string;levelId:string;message:string;clearanceMeters?:number};
export type StairSectionSampleV798={branch:number;step:number;fromMeters:number;toMeters:number;state:'solid'|'clear'|'uncertain';clearanceMeters?:number};
export type StairSectionEntryV798={stairId:string;levelId:string;stairName:string;branch:number;svg:string;minimumMeasuredMeters:number|null;samples:StairSectionSampleV798[]};
export type StairSectionsReportV798={version:'79.8';units:'meters';sheets:StairSectionEntryV798[];findings:StairSectionIssueV798[];checkedStairs:number;headroomCertified:false;structuralApproved:false;codeApproved:false};
const distance=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
const at=(a:Point2D,b:Point2D,t:number):Point2D=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const cross=(a:Point2D,b:Point2D)=>a.x*b.y-a.y*b.x;
const minus=(a:Point2D,b:Point2D):Point2D=>({x:a.x-b.x,y:a.y-b.y});
const finite=(n:number)=>Number.isFinite(n);
const xml=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]??c));
function slabPolygons(slab:LevelSlabAssemblyV73P):Point2D[][]{
  const legacy=slab.cutouts.legacy.map(h=>[{x:h.minX,y:h.minZ},{x:h.maxX,y:h.minZ},{x:h.maxX,y:h.maxZ},{x:h.minX,y:h.maxZ}]);
  return [...slab.regions.map(r=>r.boundary),...slab.cutouts.linked.map(h=>h.polygon),...legacy];
}
/** All crossings of a finite line segment against authored slab outline edges.
 * Collinear overlap is ambiguous and never asserted as a collision. */
export function segmentBreakpointsV798(a:Point2D,b:Point2D,polygons:readonly (readonly Point2D[])[]):{values:number[];uncertain:boolean}{
  const dir=minus(b,a),den=dir.x*dir.x+dir.y*dir.y;
  if(den<EPS)return {values:[0,1],uncertain:true};
  const values=[0,1];let uncertain=false;
  for(const poly of polygons){
    if(poly.length<3){uncertain=true;continue;}
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length];
      if(![p.x,p.y,q.x,q.y].every(finite)){uncertain=true;continue;}
      const edge=minus(q,p),w=minus(p,a),det=cross(dir,edge);
      if(Math.abs(det)<EPS){
        if(Math.abs(cross(w,dir))<EPS){uncertain=true;}
        continue;
      }
      const t=cross(w,edge)/det,u=cross(w,dir)/det;
      if(t>=-EPS&&t<=1+EPS&&u>=-EPS&&u<=1+EPS)values.push(Math.max(0,Math.min(1,t)));
    }
  }
  values.sort((x,y)=>x-y);
  return {values:values.filter((v,i)=>i===0||v-values[i-1]>1e-7),uncertain};
}
function treadTransect(step:StepV47,lateral:number){
  const ca=Math.cos(step.heading),sa=Math.sin(step.heading);
  const across={x:ca*lateral*step.width,y:-sa*lateral*step.width};
  const forward={x:sa*step.depth/2,y:ca*step.depth/2};
  const c={x:step.center.x+across.x,y:step.center.y+across.y};
  return {a:{x:c.x-forward.x,y:c.y-forward.y},b:{x:c.x+forward.x,y:c.y+forward.y}};
}
/** Classify entire longitudinal intervals, rather than three arbitrary
 * points on each tread. The separate transects do NOT cover the full width. */
export function classifyTreadIntervalsV798(step:StepV47,slab:LevelSlabAssemblyV73P,relativeSlabBottom:number):StairSectionSampleV798[]{
  const polygons=slabPolygons(slab),samples:StairSectionSampleV798[]=[];
  for(const across of [-0.32,0,0.32]){
    const {a,b}=treadTransect(step,across),distanceMeters=distance(a,b);
    const broken=segmentBreakpointsV798(a,b,polygons);
    for(let i=1;i<broken.values.length;i++){
      const start=broken.values[i-1],end=broken.values[i];
      if(end-start<1e-8)continue;
      const midpoint=at(a,b,(start+end)/2);
      const geom=classifyModeledSlabAtPointV797(midpoint,slab);
      // Very short intervals or collinear edges are insufficient evidence.
      const state=broken.uncertain||((end-start)*distanceMeters<0.04)?'uncertain':geom;
      samples.push({branch:step.branch,step:step.index+1,fromMeters:rnd(start*step.depth),toMeters:rnd(end*step.depth),state,
        ...(state==='solid'?{clearanceMeters:rnd(relativeSlabBottom-step.top)}:{})});
    }
  }
  return samples;
}
function sectionSvg(stair:ArchitecturalStaircase,branch:number,steps:StepV47[],samples:StairSectionSampleV798[],upper:BuildingLevel,source:BuildingLevel,slab:LevelSlabAssemblyV73P,paperWidthMm:number,paperHeightMm:number):string{
  const w=1120,h=Math.max(480,Math.round(w*paperHeightMm/paperWidthMm)),padL=95,padT=110,padR=72,padB=120;
  const total=steps.reduce((a,s)=>a+s.depth,0);
  const rise=Math.max(0.2,upper.elevation-source.elevation);
  const bottomY=slab.slabBottomY-source.elevation;
  const usableW=w-padL-padR,usableH=h-padT-padB;
  const pixelsPerMeter=Math.max(1,Math.min(usableW/Math.max(total,1),usableH/Math.max(rise+0.7,2)));
  const px=(v:number)=>padL+v*pixelsPerMeter;
  const py=(v:number)=>h-padB-v*pixelsPerMeter;
  const top=steps[steps.length-1]?.top??rise;
  let x=0;const paths:string[]=[];const fills:string[]=[];const labels:string[]=[];
  const marked=new Set<number>();
  for(const step of steps){
    const a=x,b=x+step.depth,stepObstruction=samples.filter(s=>s.step===step.index+1&&s.state==='solid'&&s.clearanceMeters!==undefined&&s.clearanceMeters<STAIR_SECTION_TARGET_V798-0.01);
    paths.push(`<path d="M${px(a)},${py(step.top)} H${px(b)}" stroke="#17212a" stroke-width="2" fill="none"/>`);
    if(stepObstruction.length){
      fills.push(`<rect x="${px(a)}" y="${py(bottomY)}" width="${Math.max(1,px(b)-px(a))}" height="5" fill="#c23934"/>`);
      marked.add(step.index+1);
    }
    if(step.index===0||step.index===steps.length-1||step.index%3===0){
      labels.push(`<text x="${px((a+b)/2)}" y="${py(step.top)-8}" font-family="sans-serif" font-size="10" fill="#586570" text-anchor="middle">${step.index+1}</text>`);
    }
    x=b;
  }
  // Graphic is an unfolded stair-flight section, not a true orthographic
  // cut for turning/curved stairs and not a construction document.
  const min=samples.filter(s=>s.state==='solid'&&s.clearanceMeters!==undefined).reduce<number|null>((m,s)=>m===null?Number(s.clearanceMeters):Math.min(m,Number(s.clearanceMeters)),null);
  const heightTicks=Array.from({length:Math.ceil(Math.max(2,rise+0.4)*2)+1},(_,i)=>i*0.5).filter(v=>v<=rise+0.7);
  const tickSvg=heightTicks.map(v=>`<line x1="${padL-8}" x2="${padL}" y1="${py(v)}" y2="${py(v)}" stroke="#6c7a82"/><text x="${padL-13}" y="${py(v)+4}" text-anchor="end" font-size="11" fill="#52636d">${v.toFixed(1)} m</text>`).join('');
  const footer=`Original geometry: ${steps.length} V47 treads · Rise ${(top).toFixed(3)} m · Unfolded run ${total.toFixed(3)} m · Slab underside ${bottomY.toFixed(3)} m above lower finished level`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${paperWidthMm}mm" height="${paperHeightMm}mm" viewBox="0 0 ${w} ${h}">
    <rect width="${w}" height="${h}" fill="white"/><text x="44" y="45" font-family="sans-serif" font-size="23" font-weight="bold" fill="#10191e">${xml(stair.name)} — Stair Section ${branch+1}</text>
    <text x="44" y="69" font-family="sans-serif" font-size="14" fill="#43535c">${xml(source.name)} to ${xml(upper.name)} · PRELIMINARY UNFOLDED SECTION — NOT TO SCALE</text>
    <line x1="${padL}" y1="${py(0)}" x2="${px(total)}" y2="${py(0)}" stroke="#8f9da6" stroke-width="1.5"/>
    <line x1="${padL}" y1="${py(bottomY)}" x2="${px(total)}" y2="${py(bottomY)}" stroke="#9b7657" stroke-width="2" stroke-dasharray="7 5"/>
    <text x="${px(total)}" y="${py(bottomY)-8}" text-anchor="end" font-family="sans-serif" font-size="11" fill="#9b7657">Upper floor modeled slab underside</text>
    ${tickSvg}${fills.join('')}${paths.join('')}${labels.join('')}
    <text x="45" y="${h-77}" font-family="sans-serif" font-size="13" fill="#17212a">${xml(footer)}</text>
    <text x="45" y="${h-54}" font-family="sans-serif" font-size="13" fill="${marked.size?'#c23934':'#596a74'}">${marked.size?`Potential modeled slab obstruction on tread(s): ${[...marked].join(', ')}.`:'No modeled slab obstruction confirmed along the tested longitudinal transects.'} ${min===null?'':'Minimum modeled slab clearance '+min.toFixed(3)+' m.'}</text>
    <text x="45" y="${h-31}" font-family="sans-serif" font-size="12" fill="#687985">NOT FOR CONSTRUCTION OR PERMIT. Does not test beams, ceiling finishes, roof undersides, all tread widths or local code. Professional review required.</text>
    <rect x="18" y="18" width="${w-36}" height="${h-36}" stroke="#73818a" stroke-width="1.5" fill="none"/>
  </svg>`;
}
export function buildStairSectionsV798(plan:FloorPlan,paperWidthMm:number,paperHeightMm:number):StairSectionsReportV798{
  const sheets:StairSectionEntryV798[]=[],findings:StairSectionIssueV798[]=[];
  const levels=plan.levels??[],byId=new Map(levels.map(l=>[l.id,l]));
  let checkedStairs=0;
  for(const source of levels)for(const stair of source.staircases??[]){
    if(stair.visible===false)continue;
    checkedStairs++;
    const owner=`${source.id}/${stair.id}`;
    const add=(severity:StairSectionIssueV798['severity'],code:string,message:string,clearanceMeters?:number)=>findings.push({severity,code,owner,levelId:source.id,message,...(clearanceMeters===undefined?{}:{clearanceMeters:rnd(clearanceMeters)})});
    const upper=byId.get(stair.destinationLevelId);
    if(!upper||stair.assemblyVersion!==47){add('review','STAIR_SECTION_GEOMETRY_UNAVAILABLE',`Stair ${stair.name}: destination level or V47 geometry is not available.`);continue;}
    const rise=upper.elevation-source.elevation;
    if(!finite(rise)||rise<=0){add('review','STAIR_SECTION_INVALID_RISE',`Stair ${stair.name}: invalid level elevations.`);continue;}
    const assembly=compileStairAssemblyV47({...stair,totalRise:rise},rise);
    if(assembly.issues.length||!assembly.steps.length){add('review','STAIR_SECTION_PATH_UNRESOLVED',`Stair ${stair.name}: ${assembly.issues.join(', ')||'no valid treads'}.`);continue;}
    let slab:LevelSlabAssemblyV73P;
    try{slab=compileLevelSlabAssemblyV73P(plan,upper.id);}catch{add('review','STAIR_SECTION_SLAB_COMPILER_FAILED',`Stair ${stair.name}: upper floor slab could not be compiled.`);continue;}
    if(slab.source==='missing'||slab.issues.length||slab.rejectedCutouts.length||!slab.regions.length){
      add('review','STAIR_SECTION_SLAB_UNRESOLVED',`Stair ${stair.name}: upper slab geometry is missing or has rejected cutouts.`);continue;
    }
    const relativeSlabBottom=slab.slabBottomY-source.elevation;
    const all=assembly.steps.flatMap(s=>classifyTreadIntervalsV798(s,slab,relativeSlabBottom));
    const bad=all.filter(s=>s.state==='solid'&&s.clearanceMeters!==undefined&&s.clearanceMeters<STAIR_SECTION_TARGET_V798-0.01);
    if(bad.length){const m=Math.min(...bad.map(s=>Number(s.clearanceMeters)));
      add('error','STAIR_SECTION_SLAB_OBSTRUCTION',`Stair ${stair.name}: at least one tested tread transect has only ${rnd(m)} m below the modeled upper slab (design target ${STAIR_SECTION_TARGET_V798} m).`,m);
    }
    if(all.some(s=>s.state==='uncertain'))add('review','STAIR_SECTION_BOUNDARY_UNCERTAIN',`Stair ${stair.name}: segment boundaries contain unverified regions near slab/cutout edges.`);
    for(const branch of [...new Set(assembly.steps.map(s=>s.branch))]){
      const steps=assembly.steps.filter(s=>s.branch===branch).sort((a,b)=>a.index-b.index);
      const samples=all.filter(s=>s.branch===branch);
      const minimum=samples.filter(s=>s.state==='solid'&&s.clearanceMeters!==undefined).reduce<number|null>((m,s)=>m===null?Number(s.clearanceMeters):Math.min(m,Number(s.clearanceMeters)),null);
      sheets.push({stairId:stair.id,levelId:source.id,stairName:stair.name,branch,minimumMeasuredMeters:minimum,samples,
        svg:sectionSvg(stair,branch,steps,samples,upper,source,slab,paperWidthMm,paperHeightMm)});
    }
    add('review','STAIR_SECTION_NOT_CERTIFIED',`Stair ${stair.name}: section only measures modeled structural slab against selected tread paths; beams, soffits, ceilings and local code remain unverified.`);
  }
  return {version:'79.8',units:'meters',sheets,findings,checkedStairs,headroomCertified:false,structuralApproved:false,codeApproved:false};
}
