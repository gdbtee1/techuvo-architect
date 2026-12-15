/**
 * TECHUVO V28 — experimental arbitrary-angle joined-roof geometry kernel.
 * No THREE dependency. Not automatically connected to the production renderer.
 *
 * Builds a closed polygon-union roof mesh from visible room footprints,
 * subtracting upstairs masks; all roof triangles and fascia derive from ONE
 * conforming tessellation. Use the returned world-space coordinates to create
 * THREE.BufferGeometry after the installer/source adapter is verified.
 *
 * This models CONCEPT roofing, not certified construction, flashing, actual
 * truss loads, gutters, snow loads, or a precise straight skeleton.
 */
export type PointV28 = { x: number; y: number };
export type RoofStyleV28 = 'flat'|'hip'|'gable'|'shed';
export type SpaceV28 = { name:string; kind:string; visible:boolean; boundary:PointV28[] };
export type LevelV28 = { elevation:number; height:number; spaces:SpaceV28[]; walls?:{height:number}[] };
export type PlanV28 = { levels:LevelV28[]; roof?:{style?:string; pitch?:number; overhang?:number; ridgeDirection?:string} };
export type RoofResultV28 = {positions:number[];uv:number[]; stats:{roofTriangles:number;boundarySegments:number;levels:number;roofArea2D:number;nonManifoldEdges:number;maxEdgeIncidence:number;maxHeight:number;minHeight:number;warnings:string[]}};

type Seg={a:PointV28;b:PointV28};
type Trap={xl:number;xr:number;lowL:number;highL:number;lowR:number;highR:number};
type T2=[PointV28,PointV28,PointV28];
const EPS=1e-7, Q=1e6, MAX_POLYS=1200, MAX_SEGS=9000, MAX_TRAPS=120000;
const q=(x:number)=>Math.round(x*Q)/Q;
const k=(p:PointV28)=>`${q(p.x)}:${q(p.y)}`;
const ek=(a:PointV28,b:PointV28)=> k(a)<k(b)?`${k(a)}|${k(b)}`:`${k(b)}|${k(a)}`;
const cross=(a:PointV28,b:PointV28,c:PointV28)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const area=(a:PointV28,b:PointV28,c:PointV28)=>cross(a,b,c)*0.5;
function inside(p:PointV28,poly:PointV28[]) {
  let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const a=poly[i],b=poly[j];
    if ((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }return hit;
}
function hull(points:PointV28[]):PointV28[]{
 const a=points.map(p=>({x:q(p.x),y:q(p.y)})).sort((u,v)=>u.x-v.x||u.y-v.y);
 const uniq=a.filter((p,i)=>!i||p.x!==a[i-1].x||p.y!==a[i-1].y);
 if(uniq.length<3)return uniq;
 const lower:PointV28[]=[],upper:PointV28[]=[];
 for(const p of uniq){while(lower.length>1&&cross(lower[lower.length-2],lower[lower.length-1],p)<=EPS)lower.pop();lower.push(p);}
 for(let i=uniq.length-1;i>=0;i--){const p=uniq[i];while(upper.length>1&&cross(upper[upper.length-2],upper[upper.length-1],p)<=EPS)upper.pop();upper.push(p);}
 lower.pop();upper.pop();return lower.concat(upper);
}
function expand(polys:PointV28[][],overhang:number){
 if(overhang<=EPS)return polys;
 const all=[...polys];
 for(const poly of polys)for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],pts:PointV28[]=[];
  for(const p of [a,b])for(const dx of [-overhang,overhang])for(const dy of [-overhang,overhang])pts.push({x:p.x+dx,y:p.y+dy});
  all.push(hull(pts));
 }
 return all;
}
function segments(polys:PointV28[][]):Seg[]{return polys.flatMap(poly=>poly.map((a,i)=>({a,b:poly[(i+1)%poly.length]})));}
function uniq(v:number[],eps=1e-6){const arr=v.map(q).sort((a,b)=>a-b);return arr.filter((a,i)=>i===0||Math.abs(a-arr[i-1])>eps);}
function yAt(s:Seg,x:number){const dx=s.b.x-s.a.x;return s.a.y+(x-s.a.x)*(s.b.y-s.a.y)/dx;}
function intersectionX(a:Seg,b:Seg){
 const vx=a.b.x-a.a.x,vy=a.b.y-a.a.y,wx=b.b.x-b.a.x,wy=b.b.y-b.a.y;
 const den=vx*wy-vy*wx;if(Math.abs(den)<EPS)return null;
 const dx=b.a.x-a.a.x,dy=b.a.y-a.a.y;
 const t=(dx*wy-dy*wx)/den,u=(dx*vy-dy*vx)/den;
 if(t<=EPS||t>=1-EPS||u<=EPS||u>=1-EPS)return null;
 return a.a.x+vx*t;
}
function collectCuts(segs:Seg[],all:PointV28[][],step:number){
 const vx=all.flatMap(poly=>poly.map(p=>p.x));const min=Math.min(...vx),max=Math.max(...vx);
 const x=[...vx];
 for(let v=min;v<=max;v+=step)x.push(v);x.push(max);
 // Segment crossings are topology events: splitting at their X coordinates
 // prevents the active boundary order from changing inside one sweep strip.
 for(let i=0;i<segs.length;i++)for(let j=i+1;j<segs.length;j++){
  const a=segs[i],b=segs[j];
  if(Math.max(Math.min(a.a.x,a.b.x),Math.min(b.a.x,b.b.x))>Math.min(Math.max(a.a.x,a.b.x),Math.max(b.a.x,b.b.x))-EPS)continue;
  const v=intersectionX(a,b);if(v!==null)x.push(v);
 }
 return uniq(x);
}
function strips(lower:PointV28[][],upper:PointV28[][],step:number,limit:number):Trap[]{
 const polys=[...lower,...upper],ss=segments(polys);if(ss.length>MAX_SEGS)throw Error('roof polygon vertex limit exceeded');
 const xx=collectCuts(ss,polys,step), out:Trap[]=[];
 for(let i=0;i+1<xx.length;i++){
  const xl=xx[i],xr=xx[i+1],xm=(xl+xr)*0.5;if(xr-xl<EPS)continue;
  const lines=ss.filter(s=>Math.abs(s.b.x-s.a.x)>EPS&&Math.min(s.a.x,s.b.x)<xm&&Math.max(s.a.x,s.b.x)>xm)
    .map(s=>({s,y:yAt(s,xm)})).sort((a,b)=>a.y-b.y);
  const ys=uniq(lines.map(v=>v.y));
  let active:{low:{s:Seg;y:number};high:{s:Seg;y:number}}|null=null;
  const flush=()=>{if(!active)return;
    const {low,high}=active;out.push({xl,xr,lowL:yAt(low.s,xl),highL:yAt(high.s,xl),lowR:yAt(low.s,xr),highR:yAt(high.s,xr)});active=null;
  };
  for(let j=0;j+1<ys.length;j++){
   const lo=ys[j],hi=ys[j+1];if(hi-lo<EPS)continue;
   const p={x:xm,y:(lo+hi)*.5};
   const on=lower.some(poly=>inside(p,poly))&&!upper.some(poly=>inside(p,poly));
   if(!on){flush();continue;}
   const low=lines.find(v=>Math.abs(v.y-lo)<1e-5),high=lines.find(v=>Math.abs(v.y-hi)<1e-5);
   if(!low||!high)throw Error('roof sweep lost a boundary segment');
   if(active){active.high=high;}else{active={low,high};}
  }
  flush();if(out.length>limit)throw Error('roof sweep complexity limit exceeded');
 }
 return out;
}
function meshFromTraps(traps:Trap[],grid:number):T2[]{
 const at=new Map<number,number[]>();
 for(const t of traps){for(const [x,lo,hi] of [[t.xl,t.lowL,t.highL],[t.xr,t.lowR,t.highR]]){
  const vs=at.get(x)||[];vs.push(lo,hi);at.set(x,vs);
 }}
 // Add common world-grid splits to create enough interior vertices for roof pitch.
 const minY=Math.min(...traps.flatMap(t=>[t.lowL,t.lowR])),maxY=Math.max(...traps.flatMap(t=>[t.highL,t.highR]));
 const yGrid:number[]=[];for(let y=Math.floor(minY/grid)*grid;y<=maxY+grid;y+=grid)yGrid.push(q(y));
 for(const [x,values] of at)at.set(x,uniq([...values,...yGrid]));
 const triangles:T2[]=[];
 for(const t of traps){
  const ys=(x:number,lo:number,hi:number)=>uniq([lo,hi,...(at.get(x)||[]).filter(v=>v>lo+EPS&&v<hi-EPS)]);
  const left=ys(t.xl,t.lowL,t.highL).map(y=>({x:t.xl,y}));
  const right=ys(t.xr,t.lowR,t.highR).map(y=>({x:t.xr,y}));
  let li=0,ri=0;
  while(li+1<left.length||ri+1<right.length){
   const lnext=li+1<left.length?(left[li+1].y-t.lowL)/Math.max(EPS,t.highL-t.lowL):Infinity;
   const rnext=ri+1<right.length?(right[ri+1].y-t.lowR)/Math.max(EPS,t.highR-t.lowR):Infinity;
   let a=left[li],b=right[ri],c:PointV28;
   if(lnext<=rnext){c=left[++li];}else{c=right[++ri];}
   const ar=area(a,b,c);if(Math.abs(ar)<1e-8)continue;
   triangles.push(ar>0?[a,b,c]:[a,c,b]);
  }
 }
 return triangles;
}
function edgeData(tris:T2[]){
 const edges=new Map<string,{a:PointV28;b:PointV28;count:number}>();
 for(const t of tris)for(const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){
  const key=ek(a,b),e=edges.get(key);if(e)e.count++;else edges.set(key,{a,b,count:1});
 }
 return edges;
}
function distSegment(p:PointV28,a:PointV28,b:PointV28){
 const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
 const t=den<EPS?0:Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/den));
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
function roofOne(level:LevelV28,upper:PointV28[][],settings:{style:RoofStyleV28;pitch:number;overhang:number;ridgeDirection:string},step:number){
 const rooms=(level.spaces||[]).filter(s=>s.boundary?.length>=3 && ((s.visible&&(s.kind==='interior'||s.kind==='garage'))||(s.kind==='void'&&/stairwell/i.test(s.name))))
  .map(s=>s.boundary);
 if(!rooms.length)return null;
 for(const poly of [...rooms,...upper])for(const p of poly)if(!Number.isFinite(p.x)||!Number.isFinite(p.y))throw Error('invalid roof footprint vertex');
 const lower=expand(rooms,settings.overhang),polyCount=lower.length+upper.length;
 if(polyCount>MAX_POLYS)throw Error('roof polygon count exceeded');
 const traps=strips(lower,upper,step,MAX_TRAPS);
 if(!traps.length)return null;
 const triangles=meshFromTraps(traps,step),edges=edgeData(triangles);
 const boundaries=[...edges.values()].filter(e=>e.count===1);
 const bxs=boundaries.flatMap(e=>[e.a.x,e.b.x]),bys=boundaries.flatMap(e=>[e.a.y,e.b.y]);
 const minX=Math.min(...bxs),maxX=Math.max(...bxs),minY=Math.min(...bys),maxY=Math.max(...bys);
 const wallHeight=Math.max(level.height,...(level.walls||[]).map(w=>w.height).filter(Number.isFinite));
 const base=level.elevation+wallHeight+0.12,tan=Math.tan(settings.pitch*Math.PI/180);
 const alongZ=settings.ridgeDirection==='z'||(settings.ridgeDirection!=='x'&&(maxY-minY)>=(maxX-minX));
 const H=(p:PointV28)=>{
  let run=0;
  if(settings.style==='hip')run=boundaries.reduce((d,e)=>Math.min(d,distSegment(p,e.a,e.b)),Infinity);
  else if(settings.style==='gable'){
   // Gable slopes across the ridge; select the end-most eaves normal to it.
   const edges=boundaries.filter(e=>alongZ?Math.abs(e.a.x-e.b.x)<Math.abs(e.a.y-e.b.y):Math.abs(e.a.y-e.b.y)<Math.abs(e.a.x-e.b.x));
   run=(edges.length?edges:boundaries).reduce((d,e)=>Math.min(d,distSegment(p,e.a,e.b)),Infinity);
  } else if(settings.style==='shed')run=alongZ?p.x-minX:p.y-minY;
  return base+Math.max(0,run)*tan;
 };
 const pos:number[]=[],uv:number[]=[],thickness=0.18;
 const put=(a:PointV28,b:PointV28,c:PointV28,da=0,db=0,dc=0)=>{for(const [p,d] of [[a,da],[b,db],[c,dc]] as const){pos.push(p.x,H(p)+d,p.y);uv.push(p.x,p.y);}};
 // Plan coordinates are x/y, while THREE world positions are x/height/z.
 // Reverse planar CCW winding so the roof TOP points upward in world space.
 for(const [a,b,c] of triangles){put(c,b,a);put(a,b,c,-thickness,-thickness,-thickness);}
 // Every exposed footprint edge gets exterior-facing fascia, with world-meter
 // U along the edge and V across actual elevation (no collapsed vertical UVs).
 const addFascia=(vertices:[PointV28,number,number][])=>{
  for(const [p,down,u] of vertices){const elevation=H(p)+down;
   pos.push(p.x,elevation,p.y);uv.push(u,elevation);
  }
 };
 for(const e of boundaries){
  const a=e.a,b=e.b,len=Math.hypot(a.x-b.x,a.y-b.y);
  addFascia([[a,0,0],[b,-thickness,len],[a,-thickness,0]]);
  addFascia([[a,0,0],[b,0,len],[b,-thickness,len]]);
 }
 const meshEdges=new Map<string,number>();let minh=Infinity,maxh=-Infinity;
 const kk=(i:number)=>`${q(pos[i])}:${q(pos[i+1])}:${q(pos[i+2])}`;
 for(let i=0;i<pos.length;i+=9){
  for(let j=0;j<3;j++){const u=kk(i+j*3),v=kk(i+((j+1)%3)*3),name=u<v?`${u}|${v}`:`${v}|${u}`;meshEdges.set(name,(meshEdges.get(name)||0)+1);}
  for(let j=1;j<9;j+=3){minh=Math.min(minh,pos[i+j]);maxh=Math.max(maxh,pos[i+j]);}
 }
 const wrong=[...meshEdges.values()].filter(n=>n!==2);
 const footprintArea=triangles.reduce((sum,t)=>sum+Math.abs(area(...t)),0);
 return {pos,uv,stats:{roofTriangles:triangles.length,boundarySegments:boundaries.length,roofArea2D:footprintArea,nonManifoldEdges:wrong.length,maxEdgeIncidence:Math.max(...meshEdges.values()),maxHeight:maxh,minHeight:minh},twoDEdges:[...edges.values()].filter(e=>e.count!==2)};
}
/**
 * Explicitly opt-in candidate; never replace the live renderer until browser and
 * roof-wall closure tests prove this topology is correct on the installed source.
 */
export function buildCandidateRoofV28(plan:PlanV28,opts?:{gridSize?:number}):RoofResultV28{
 const step=opts?.gridSize??0.9;
 if(!Number.isFinite(step)||step<0.3||step>2)throw Error('gridSize must be 0.3–2m');
 const settings={style:(['flat','hip','gable','shed'].includes(plan.roof?.style||'')?plan.roof?.style:'gable') as RoofStyleV28,
  pitch:Math.max(0,Math.min(45,plan.roof?.pitch??25)),overhang:Math.max(0,Math.min(1.5,plan.roof?.overhang??0.6)),ridgeDirection:plan.roof?.ridgeDirection||'auto'};
 const levels=[...(plan.levels||[])].sort((a,b)=>a.elevation-b.elevation),pos:number[]=[],uv:number[]=[],warnings:string[]=[];
 let stats={roofTriangles:0,boundarySegments:0,levels:0,roofArea2D:0,nonManifoldEdges:0,maxEdgeIncidence:0,maxHeight:-Infinity,minHeight:Infinity,warnings};
 for(let i=0;i<levels.length;i++){
  const upper=levels.slice(i+1).flatMap(l=>l.spaces.filter(s=>s.boundary?.length>=3&&((s.visible&&(s.kind==='interior'||s.kind==='garage'))||(s.kind==='void'&&/stairwell/i.test(s.name)))).map(s=>s.boundary));
  const a=roofOne(levels[i],upper,settings,step);if(!a)continue;
  pos.push(...a.pos);uv.push(...a.uv);stats.roofTriangles+=a.stats.roofTriangles;stats.boundarySegments+=a.stats.boundarySegments;
  stats.roofArea2D+=a.stats.roofArea2D;stats.nonManifoldEdges+=a.stats.nonManifoldEdges;
  stats.maxEdgeIncidence=Math.max(stats.maxEdgeIncidence,a.stats.maxEdgeIncidence);
  stats.maxHeight=Math.max(stats.maxHeight,a.stats.maxHeight);stats.minHeight=Math.min(stats.minHeight,a.stats.minHeight);stats.levels++;
  if(a.twoDEdges.some(e=>e.count>2))warnings.push(`Level ${i+1}: overlapping roof triangles`);
 }
 if(stats.levels===0)warnings.push('No roofable levels');
 if(stats.nonManifoldEdges)warnings.push(`${stats.nonManifoldEdges} open/non-manifold 3D edges`);
 if(pos.length>1_800_000)throw Error('roof vertex budget exceeded');
 return {positions:pos,uv,stats};
}
