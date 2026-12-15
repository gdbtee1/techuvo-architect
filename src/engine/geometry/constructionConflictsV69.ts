/** TECHUVO_V69 — non-mutating, level-agnostic construction conflict audit.
 * The model is the source of truth. This audit does NOT clip a wall, generate a
 * roof, change a collider, or conclude that every tall wall is a mistake.
 * It reports places where two distinct level-owned wall solids would intersect.
 */
export type AuditPointV69 = {x:number; y:number};
export type AuditWallV69 = {
  id:string;
  start:AuditPointV69;
  end:AuditPointV69;
  height:number;
  thickness:number;
  curveControl?:AuditPointV69;
};
export type AuditSpaceV69={id:string;elevation:number;visible:boolean;kind:string};
export type AuditLevelV69={id:string;name?:string;elevation:number;height:number;
  walls:readonly AuditWallV69[];spaces?:readonly AuditSpaceV69[]};
export type AuditPlanV69={id?:string; activeLevelId?:string;
  walls:readonly AuditWallV69[];spaces?:readonly AuditSpaceV69[];
  levels?:readonly AuditLevelV69[]};
export type ConflictTypeV69 =
  |'INVALID_LEVEL'|'INVALID_WALL'|'REUSED_WALL_ID'
  |'WALL_OVERRUN'|'COPLANAR_WALL_SOLIDS'|'INTERSECTING_WALL_SOLIDS'
  |'STALE_SPACE_DATUM';
export type ConstructionIssueV69={
  type:ConflictTypeV69;
  severity:'error'|'warning';
  levelIds:string[];
  wallIds:string[];
  metres?:number;
  detail:string;
};
export type ConstructionReportV69={
  levelCount:number;
  wallCount:number;
  checkedCrossLevelPairs:number;
  issues:ConstructionIssueV69[];
  truncated:boolean;
  notes:string[];
};
const EPS=.002;
const MAX_WALLS=5000;
const MAX_ISSUES=120;
const MAX_CANDIDATE_PAIRS=250000;
const finite=(v:number)=>Number.isFinite(v);
const validPoint=(p:AuditPointV69)=>p!=null&&finite(p.x)&&finite(p.y)&&Math.abs(p.x)<100000&&Math.abs(p.y)<100000;
const validWall=(w:AuditWallV69)=>w!=null&&typeof w.id==='string'&&validPoint(w.start)&&validPoint(w.end)&&
  finite(w.height)&&w.height>0&&w.height<1000&&finite(w.thickness)&&w.thickness>0&&w.thickness<10&&
  (!w.curveControl||validPoint(w.curveControl))&&Math.hypot(w.end.x-w.start.x,w.end.y-w.start.y)>EPS;
type FlatWall={wall:AuditWallV69;level:AuditLevelV69;bottom:number;top:number};
const dot=(a:AuditPointV69,b:AuditPointV69)=>a.x*b.x+a.y*b.y;
const sub=(a:AuditPointV69,b:AuditPointV69)=>({x:a.x-b.x,y:a.y-b.y});
const cross=(a:AuditPointV69,b:AuditPointV69)=>a.x*b.y-a.y*b.x;
const dist=(a:AuditPointV69,b:AuditPointV69)=>Math.hypot(a.x-b.x,a.y-b.y);
function projectionOverlap(a:AuditWallV69,b:AuditWallV69):number {
  const v=sub(a.end,a.start),len=Math.hypot(v.x,v.y);
  const u={x:v.x/len,y:v.y/len};
  const p=dot(sub(b.start,a.start),u),q=dot(sub(b.end,a.start),u);
  return Math.max(0,Math.min(len,Math.max(p,q))-Math.max(0,Math.min(p,q)));
}
function planarRelation(a:AuditWallV69,b:AuditWallV69):'coplanar'|'intersecting'|null {
  // Curved walls need tessellated mesh analysis. Never treat a chord as a solid.
  if(a.curveControl||b.curveControl)return null;
  const va=sub(a.end,a.start),vb=sub(b.end,b.start);
  const la=Math.hypot(va.x,va.y),lb=Math.hypot(vb.x,vb.y);
  const parallel=Math.abs(cross(va,vb))/(la*lb)<.002;
  const separation=Math.abs(cross(va,sub(b.start,a.start)))/la;
  if(parallel&&separation<.008&&projectionOverlap(a,b)>.05)return 'coplanar';
  // Conservative SAT-like segment separation: endpoints or genuine crossings.
  // Intersection reports a solid-volume *candidate*, not duplicate faces.
  const orientation1=cross(va,sub(b.start,a.start));
  const orientation2=cross(va,sub(b.end,a.start));
  const orientation3=cross(vb,sub(a.start,b.start));
  const orientation4=cross(vb,sub(a.end,b.start));
  const crossing=orientation1*orientation2<0&&orientation3*orientation4<0;
  if(crossing)return 'intersecting';
  function segmentDistance(p:AuditPointV69,w:AuditWallV69){
    const d=sub(w.end,w.start),t=Math.max(0,Math.min(1,dot(sub(p,w.start),d)/dot(d,d)));
    return dist(p,{x:w.start.x+t*d.x,y:w.start.y+t*d.y});
  }
  const closest=Math.min(segmentDistance(a.start,b),segmentDistance(a.end,b),
    segmentDistance(b.start,a),segmentDistance(b.end,a));
  return closest+EPS<(a.thickness+b.thickness)/2?'intersecting':null;
}
/**
 * Limit checks to level-owned, non-degenerate walls; active editor arrays override
 * the active snapshot. Complexity O(walls²) in the worst case with vertical culling.
 */
export function auditConstructionConflictsV69(plan:AuditPlanV69):ConstructionReportV69 {
  const notes=[
    'Cross-level intersections are candidates: tall atrium, shaft and parapet walls may be intentional.',
    'This model audit cannot prove GPU z-fighting, duplicate generated roof meshes or Rapier collider parity.',
    'Curved wall mesh intersections require a separate tessellation audit; no wall is modified.',
  ];
  const report:ConstructionReportV69={levelCount:0,wallCount:0,checkedCrossLevelPairs:0,
    issues:[],truncated:false,notes};
  const add=(issue:ConstructionIssueV69)=>{
    if(report.issues.length>=MAX_ISSUES){report.truncated=true;return;}
    report.issues.push(issue);
  };
  const levels:AuditLevelV69[]=(plan.levels?.length?plan.levels:[{
    id:'legacy-ground',name:'Ground Floor',elevation:0,height:2.8,walls:plan.walls,spaces:plan.spaces,
  }]).map(level=>level.id===plan.activeLevelId?{
    ...level,walls:plan.walls,spaces:plan.spaces??level.spaces,
  }:level).slice();
  report.levelCount=levels.length;
  for(const l of levels){
    if(!finite(l.elevation)||!finite(l.height)||l.height<=0){
      add({type:'INVALID_LEVEL',severity:'error',levelIds:[l.id],wallIds:[],
        detail:`${l.name??l.id}: invalid elevation or floor-to-floor height`});
    }
  }
  const flat:FlatWall[]=[];const byId=new Map<string,string>();
  for(const l of levels){
    for(const w of l.walls??[]){
      report.wallCount++;
      if(!validWall(w)||!finite(l.elevation)){
        add({type:'INVALID_WALL',severity:'error',levelIds:[l.id],wallIds:[w?.id??'?'],
          detail:`${l.name??l.id}: wall has invalid coordinates or dimensions`});continue;
      }
      const previousLevel=byId.get(w.id);
      if(previousLevel&&previousLevel!==l.id){
        add({type:'REUSED_WALL_ID',severity:'error',levelIds:[previousLevel,l.id],wallIds:[w.id],
          detail:`Wall ID ${w.id} is reused in more than one level`});
      }else byId.set(w.id,l.id);
      flat.push({wall:w,level:l,bottom:l.elevation,top:l.elevation+w.height});
    }
    for(const s of l.spaces??[]){
      if(s.visible&&(s.kind==='interior'||s.kind==='garage')&&finite(s.elevation)&&finite(l.elevation)
        &&Math.abs(s.elevation-l.elevation)>.03){
        add({type:'STALE_SPACE_DATUM',severity:'warning',levelIds:[l.id],wallIds:[],
          metres:Math.abs(s.elevation-l.elevation),
          detail:`Space ${s.id} has stored elevation ${s.elevation.toFixed(3)} m instead of level ${l.elevation.toFixed(3)} m`});
      }
    }
  }
  if(report.wallCount>MAX_WALLS){
    report.truncated=true;
    report.notes.push('Geometry exceeds 5,000 walls; pairwise analysis was skipped for editor responsiveness.');
    return report;
  }
  const sorted=[...levels].filter(l=>finite(l.elevation)&&finite(l.height)&&l.height>0)
    .sort((a,b)=>a.elevation-b.elevation);
  // Overrunning the next datum is independent of whether another wall overlaps.
  for(let i=0;i+1<sorted.length;i++){
    const lower=sorted[i],upper=sorted[i+1];
    for(const w of lower.walls??[]){
      if(!validWall(w))continue;
      const overrun=lower.elevation+w.height-upper.elevation;
      if(overrun>.02)add({type:'WALL_OVERRUN',severity:'warning',levelIds:[lower.id,upper.id],
        wallIds:[w.id],metres:overrun,
        detail:`Wall extends ${overrun.toFixed(3)} m above ${upper.name??upper.id}'s floor datum; may be intentional`});
    }
  }
  // Pairwise checks only when the actual vertical wall solids intersect.
  for(let i=0;i<flat.length;i++){
    const a=flat[i];
    for(let j=i+1;j<flat.length;j++){
      const b=flat[j];if(a.level.id===b.level.id)continue;
      const overlap=Math.min(a.top,b.top)-Math.max(a.bottom,b.bottom);
      if(overlap<=EPS)continue;
      report.checkedCrossLevelPairs++;
      if(report.checkedCrossLevelPairs>MAX_CANDIDATE_PAIRS){
        report.truncated=true;
        report.notes.push('Pairwise analysis stopped at 250,000 vertical candidate pairs. Use a smaller subset or spatial index.');
        return report;
      }
      const relation=planarRelation(a.wall,b.wall);
      if(!relation)continue;
      add({type:relation==='coplanar'?'COPLANAR_WALL_SOLIDS':'INTERSECTING_WALL_SOLIDS',
        severity:relation==='coplanar'?'error':'warning',
        levelIds:[a.level.id,b.level.id],wallIds:[a.wall.id,b.wall.id],metres:overlap,
        detail:relation==='coplanar'
          ?`Coincident wall baselines with ${overlap.toFixed(3)} m vertical overlap can generate duplicate wall faces`
          :`Intersecting cross-level wall solids overlap vertically by ${overlap.toFixed(3)} m; inspect intentional connections`,
      });
    }
  }
  return report;
}
