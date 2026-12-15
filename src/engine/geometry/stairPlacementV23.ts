// TECHUVO_STAIR_PLACEMENT_V23
// Conservative staircase movement: one atomic operation updates the stair,
// linked upper void and upper landing. Geometry uses metres in X/Z plan space.
// Concept-stage safety gate; NOT a structural code compliance certification.
export type P23 = { x: number; y: number };
type Wall23 = { start: P23; end: P23; thickness?: number };
type Space23 = { id: string; name: string; kind: string; boundary: P23[]; visible?: boolean };
type Stair23 = {id:string;position:P23;rotation:number;width:number;length:number;type:string;sourceLevelId:string;destinationLevelId:string;totalRise:number;stepCount:number;landingDepth:number;visible?:boolean};
type Level23 = {id:string;elevation:number;walls?:Wall23[];spaces?:Space23[];staircases?:Stair23[]};
export type Plan23 = {levels?:Level23[]};
export type PlacementV23 = {ok:boolean; reasons:string[]; warnings:string[]; linkedVoid:boolean; newStair?:Stair23};
const EPS = 1e-7;
const dist=(a:P23,b:P23)=>Math.hypot(a.x-b.x,a.y-b.y);
function inside(p:P23, poly:readonly P23[]):boolean {
  if(poly.length<3)return false;
  let hit=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    const d=(p.x-a.x)*(b.y-a.y)-(p.y-a.y)*(b.x-a.x);
    if(Math.abs(d)<1e-7&&p.x>=Math.min(a.x,b.x)-EPS&&p.x<=Math.max(a.x,b.x)+EPS&&p.y>=Math.min(a.y,b.y)-EPS&&p.y<=Math.max(a.y,b.y)+EPS)return true;
    if(((a.y>p.y)!==(b.y>p.y))&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }
  return hit;
}
function orient(a:P23,b:P23,c:P23):number{return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)}
function onSeg(a:P23,b:P23,c:P23){return Math.abs(orient(a,b,c))<EPS&&c.x>=Math.min(a.x,b.x)-EPS&&c.x<=Math.max(a.x,b.x)+EPS&&c.y>=Math.min(a.y,b.y)-EPS&&c.y<=Math.max(a.y,b.y)+EPS}
function crosses(a:P23,b:P23,c:P23,d:P23):boolean {
 const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);
 return o1*o2 < -EPS && o3*o4 < -EPS || onSeg(a,b,c)||onSeg(a,b,d)||onSeg(c,d,a)||onSeg(c,d,b);
}
function pointSegmentDist(p:P23,a:P23,b:P23):number{
 const dx=b.x-a.x,dy=b.y-a.y,dd=dx*dx+dy*dy;
 const t=dd?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/dd)):0;
 return dist(p,{x:a.x+t*dx,y:a.y+t*dy});
}
function segmentPolyWallCollision(poly:P23[], wall:Wall23):boolean{
 const a=wall.start,b=wall.end,margin=Math.max(0,wall.thickness??0.15)/2+0.04;
 if(poly.some(p=>pointSegmentDist(p,a,b)<margin))return true;
 if(inside(a,poly)||inside(b,poly))return true;
 for(let i=0;i<poly.length;i++)if(crosses(poly[i],poly[(i+1)%poly.length],a,b))return true;
 return false;
}
function rect(center:P23,width:number,length:number,rotation:number):P23[]{
 const ang=-rotation*Math.PI/180,c=Math.cos(ang),s=Math.sin(ang);
 return [[-width/2,-length/2],[width/2,-length/2],[width/2,length/2],[-width/2,length/2]].map(([x,y])=>({x:center.x+x*c-y*s,y:center.y+x*s+y*c}));
}
const centroid=(poly:readonly P23[]):P23=>({x:poly.reduce((s,p)=>s+p.x,0)/poly.length,y:poly.reduce((s,p)=>s+p.y,0)/poly.length});
function translate(poly:readonly P23[],dx:number,dy:number):P23[]{return poly.map(p=>({x:p.x+dx,y:p.y+dy}));}
function locate(plan:Plan23,id:string){
 for(const level of plan.levels??[]){const stair=level.staircases?.find(s=>s.id===id);if(stair){const upper=plan.levels?.find(l=>l.id===stair.destinationLevelId);return {source:level,upper,stair};}}
 return null;
}
// Only one explicitly linked stairwell + landing are eligible. Ambiguous labels
// or multiple matching cores must be inspected rather than moved automatically.
function linkedSpaces(upper:Level23|undefined,stair:Stair23){
 const spaces=upper?.spaces??[];
 const voids=spaces.filter(s=>/open stairwell void/i.test(s.name) && s.boundary?.length>=3 && dist(centroid(s.boundary),stair.position)<stair.length/2+2);
 const landings=spaces.filter(s=>/open upper stair landing/i.test(s.name) && s.boundary?.length>=3 && dist(centroid(s.boundary),stair.position)<stair.length/2+5);
 return {voids,landings};
}
export function reviewStairPositionV23(plan:Plan23,id:string,position:P23,forceValidate=false):PlacementV23 {
 const found=locate(plan,id),reasons:string[]=[];
 if(!found)return {ok:false,reasons:['Staircase not found'],warnings:[],linkedVoid:false};
 const {source,upper,stair}=found;
 const warnings:string[]=[];
 if(stair.type==='straight' && stair.totalRise>3.835) warnings.push('The uninterrupted rise exceeds the 2021 IRC 3.835 m residential guidance. Consider an intermediate landing; confirm local code.');
 if(!forceValidate&&dist(position,stair.position)<1e-6)return {ok:true,reasons:[],warnings,linkedVoid:linkedSpaces(upper,stair).voids.length===1,newStair:stair};
 if(!Number.isFinite(position.x)||!Number.isFinite(position.y))reasons.push('Position must be finite');
 if(!upper||upper.elevation<=source.elevation)reasons.push('A valid upper level is required');
 if(stair.type!=='straight')reasons.push('Only straight-flight movements are enabled in this first-stage placement tool. U, L, bifurcated and curved stairs require exact per-flight geometry.');
 if(!Number.isFinite(stair.width)||!Number.isFinite(stair.length)||stair.width<0.8||stair.length<2.0)reasons.push('Stair width or run is invalid');
 if(!Number.isFinite(stair.rotation)||!Number.isFinite(stair.totalRise)||stair.totalRise<=0||stair.stepCount<2)reasons.push('Stair rise, rotation or step count is invalid');
 if(reasons.length)return {ok:false,reasons,warnings,linkedVoid:false};
 const usedWidth=stair.type==='u-shaped'?2*stair.width+0.1:stair.width;
 const body=rect(position,usedWidth,stair.length,stair.rotation);
 const entrance=rect(position,usedWidth+0.1,stair.length+0.05,stair.rotation);
 const roomSource=(source.spaces??[]).filter(s=>s.visible!==false&&(s.kind==='interior'||s.kind==='garage')&&s.boundary?.length>=3&& !/stairwell void/i.test(s.name));
 if(!roomSource.length)reasons.push('Floor topology must be detected before placement');
 if(roomSource.length&&!roomSource.some(s=>entrance.every(p=>inside(p,s.boundary))))reasons.push('Stair footprint must fit inside a clear connected ground-floor space');
 for(const w of source.walls??[]){if(segmentPolyWallCollision(body,w)){reasons.push('Staircase intersects a ground-floor wall');break;}}
 const destination=upper!;
 const {voids,landings}=linkedSpaces(destination,stair);
 if(voids.length!==landings.length||(voids.length!==0&&voids.length!==1))reasons.push('Upper stairwell/landing linkage is ambiguous');
 const linkedVoid=voids.length===1&&landings.length===1;
 // A generated template has permanent void/landing room polygons. Moving just
 // the stair would leave an old hole; the linked polygons must move atomically.
 const occupiedUpper=(destination.spaces??[]).filter(s=>s.visible!==false&&(s.kind==='interior'||s.kind==='garage')&&s.boundary?.length>=3&&!/open upper stair landing/i.test(s.name));
 if(linkedVoid) {
   // Fixed preconstructed stair cores include upper partitions and an old void.
   // Dragging their room polygons without rebuilding their connected walls is
   // unsafe, so this first-stage tool intentionally rejects that change.
   reasons.push('Prebuilt stair core has fixed upper partitions. Use the linked stairwell remodeling workflow before relocating it.');
 } else {
   // For a manually added staircase, the existing renderer derives a floor
   // cutout from the stair itself. Its top exit must land on existing upper
   // floor geometry: never generate a floating upper landing implicitly.
   const ang=-stair.rotation*Math.PI/180,dxForward=-Math.sin(ang),dyForward=Math.cos(ang);
   const landingDepth=Math.max(0.95,stair.landingDepth);
   const landingCenter={x:position.x+dxForward*(stair.length/2+landingDepth/2+0.15),y:position.y+dyForward*(stair.length/2+landingDepth/2+0.15)};
   const landing=rect(landingCenter,usedWidth,landingDepth,stair.rotation);
   if(!occupiedUpper.some(s=>landing.every(p=>inside(p,s.boundary))))reasons.push('No solid upper-floor landing supports this stair exit');
   if((destination.walls??[]).some(w=>segmentPolyWallCollision(landing,w)))reasons.push('Stair exit landing intersects an upper-floor wall');
   if((destination.walls??[]).some(w=>segmentPolyWallCollision(body,w)))reasons.push('Proposed stairwell opening intersects an upper-floor partition');
 }
 for(const other of source.staircases??[]){if(other.id===id||other.visible===false)continue;
  const otherWidth=other.type==='u-shaped'?other.width*2+0.1:other.width;
  if(rect(other.position,otherWidth,other.length,other.rotation).some(p=>inside(p,body)))reasons.push('Staircase overlaps another staircase');
 }
 return {ok:reasons.length===0,reasons,warnings,linkedVoid,newStair:{...stair,position:{...position}}};
}
export function relocateStairAssemblyV23<T extends Plan23>(plan:T,id:string,position:P23):T|null {
 const check=reviewStairPositionV23(plan,id,position);
 if(!check.ok)return null;
 const existing=locate(plan,id);
 if(existing&&dist(position,existing.stair.position)<1e-6)return plan;
 const found=locate(plan,id)!;
 const dx=position.x-found.stair.position.x,dy=position.y-found.stair.position.y;
 const {voids,landings}=linkedSpaces(found.upper,found.stair);
 const movedIds=new Set([...voids,...landings].map(s=>s.id));
 const levels=(plan.levels??[]).map(level=>{
   if(level.id===found.source.id)return {...level,staircases:(level.staircases??[]).map(s=>s.id===id?{...s,position:{...position}}:s)};
   if(level.id===found.upper?.id)return {...level,spaces:(level.spaces??[]).map(s=>movedIds.has(s.id)?{...s,boundary:translate(s.boundary,dx,dy)}:s)};
   return level;
 });
 return {...plan,levels} as T;
}
