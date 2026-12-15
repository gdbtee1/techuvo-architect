// TECHUVO_ROOF_WALL_CLOSURE_V20
// Conceptual exterior wall / sloped-roof closure derived from ACTUAL roof
// underside geometry. This does not invent a ridge, valley or roof surface.
// It intentionally does not cover courtyards, upper stair voids, or skylights.
import * as THREE from "three";
import type { FloorPlan } from "../../types/architecture";
import { splitFacadeAtUpperFootprintsV808 } from "./roofClosureSpansV808";
import { groupClosureGapsV809, type ClosureGapV809 } from "./roofClosureGapsV809";
import { validateRoofLevelRangesV8012 } from "./roofLevelOwnershipV8012";
import { measuredRoofFacetEdgeV8013 } from "./roofFacetSeamsV8013";
import { traceRoofClosureProfileV8013 } from "./roofClosureProfileV8013";

type Pt = { x: number; y: number };
type Edge = { a: Pt; b: Pt };
type UnderTri = { ax: number; az: number; ay: number; bx: number; bz: number; by: number; cx: number; cz: number; cy: number; minx: number; minz: number; maxx: number; maxz: number; levelId: string | null };
type Level = NonNullable<FloorPlan["levels"]>[number];
export type RoofWallClosureReportV20 = {
  facadeSegments: number;
  closurePanels: number;
  missingRoofSamples: number;
  roofBelowWallSamples: number;
  skippedInteriorEdges: number;
  suppressedUpperStorySamples: number;
  unsupportedGeometry: boolean;
  // Exact sampled facade spans in model X/Z coordinates. Reports, not construction evidence.
  sampledUnresolvedSpanCount: number;
  unresolvedSpanLengthMeters: number;
  sampledUnresolvedSpans: ClosureGapV809[];
  unresolvedSpanReportTruncated: boolean;
  notes: string[];
  // When V19 supplies verified per-story ranges, high pitched roof triangles
  // are queried against their owning story instead of the next floor ceiling.
  storyAwareSamplingV8012: boolean;
  /** Number of extra facade profile splits at real roof slopes / gaps. */
  adaptiveSplitsV8013: number;
  /** Queries that found an actual roof facet within 12mm of a seam. */
  measuredFacetSeamsV8013: number;
};
const EPS = 1e-5;
const CELL = 1.75;
const MAX_FACE_REFS = 1100000;
const MAX_TRIANGLES = 175000;
const q = (n: number) => Math.round(n * 100000) / 100000;
const key = (p: Pt) => `${q(p.x)}:${q(p.y)}`;
const edgeKey = (a: Pt, b: Pt) => key(a) < key(b) ? `${key(a)}|${key(b)}` : `${key(b)}|${key(a)}`;
const len = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
const interp = (a: Pt, b: Pt, t: number): Pt => ({x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t});
const cross = (a: Pt, b: Pt, c: Pt) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const valid = (poly: readonly Pt[]) => poly.length >= 3 && poly.every(p => Number.isFinite(p.x) && Number.isFinite(p.y));
const enclosedSpace = (s: { kind: string; visible: boolean; name: string; boundary: readonly Pt[] }) =>
  valid(s.boundary) && ((s.visible && (s.kind === "interior" || s.kind === "garage")) ||
    (s.kind === "void" && /stairwell/i.test(s.name)));
const inside = (p: Pt, poly: readonly Pt[]) => {
  let result = false;
  for (let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const a=poly[i],b=poly[j];
    if ((a.y>p.y)!==(b.y>p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) result=!result;
  }
  return result;
};
const insideAny = (p: Pt, polys: readonly (readonly Pt[])[]) => polys.some(poly => inside(p,poly));
const pointOnSegment = (p: Pt, a: Pt, b: Pt) => {
  const d=len(a,b);
  return d>EPS && Math.abs(cross(a,b,p))/d<0.0001 &&
    (p.x-a.x)*(p.x-b.x)+(p.y-a.y)*(p.y-b.y)<0.0001;
};
function lineIntersection(a:Pt,b:Pt,c:Pt,d:Pt): Pt|null {
  const vx=b.x-a.x,vy=b.y-a.y,wx=d.x-c.x,wy=d.y-c.y;
  const determinant=vx*wy-vy*wx;
  if(Math.abs(determinant)<EPS)return null;
  const t=((c.x-a.x)*wy-(c.y-a.y)*wx)/determinant;
  const u=((c.x-a.x)*vy-(c.y-a.y)*vx)/determinant;
  return t>EPS&&t<1-EPS&&u>EPS&&u<1-EPS?interp(a,b,t):null;
}
function outerEdges(polys: readonly (readonly Pt[])[], report:RoofWallClosureReportV20): Edge[] {
  const source:Edge[]=[];
  for(const poly of polys)for(let i=0;i<poly.length;i++)source.push({a:poly[i],b:poly[(i+1)%poly.length]});
  if(source.length>850){
    report.unsupportedGeometry=true;
    report.notes.push("Too many facade edges for bounded concept-stage closure; skipped safely");
    return [];
  }
  // Break at intersecting edges and at partial shared walls. This permits a
  // long external facade next to a shorter room without an internal infill.
  const segments = new Map<string,Edge>();
  for(const current of source){
    const pts:Pt[]=[current.a,current.b];
    for(const other of source){
      for(const p of [other.a,other.b]) if(pointOnSegment(p,current.a,current.b))pts.push(p);
      const intersection=lineIntersection(current.a,current.b,other.a,other.b);
      if(intersection)pts.push(intersection);
    }
    const dx=current.b.x-current.a.x,dy=current.b.y-current.a.y,d2=dx*dx+dy*dy;
    if(d2<EPS)continue;
    pts.sort((a,b)=>((a.x-current.a.x)*dx+(a.y-current.a.y)*dy)/d2-
      ((b.x-current.a.x)*dx+(b.y-current.a.y)*dy)/d2);
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i],b=pts[i+1],length=len(a,b);
      if(length<0.02)continue;
      const mid=interp(a,b,.5),nx=-(b.y-a.y)/length,ny=(b.x-a.x)/length;
      const offset=.035;
      const left=insideAny({x:mid.x+nx*offset,y:mid.y+ny*offset},polys);
      const right=insideAny({x:mid.x-nx*offset,y:mid.y-ny*offset},polys);
      if(left===right){report.skippedInteriorEdges++;continue;}
      segments.set(edgeKey(a,b),{a,b});
    }
  }
  return [...segments.values()];
}

class RoofUndersideProbe {
  private faces:UnderTri[]=[];
  private buckets=new Map<string,number[]>();
  public supported=true;
  public storyAware=false;
  public measuredFacetSeamsV8013=0;
  private cell=(v:number)=>Math.floor(v/CELL);
  private bucketKey=(x:number,z:number)=>`${x},${z}`;
  constructor(mesh:THREE.BufferGeometry, expectedLevelIds:readonly string[]){
    const attr=mesh.getAttribute("position");
    if(!attr || attr.count>MAX_TRIANGLES*3){this.supported=false;return;}
    const ranges=validateRoofLevelRangesV8012(mesh.userData.techuvoRoofLevelRangesV8012,
      attr.count,expectedLevelIds);
    this.storyAware=!!ranges;
    let rangeIndex=0;
    let references=0;
    for(let i=0;i+2<attr.count;i+=3){
      while(ranges && rangeIndex+1<ranges.length &&
        i>=ranges[rangeIndex].startVertex+ranges[rangeIndex].vertexCount)rangeIndex++;
      const owner=ranges?ranges[rangeIndex].levelId:null;
      const a=[attr.getX(i),attr.getY(i),attr.getZ(i)],
            b=[attr.getX(i+1),attr.getY(i+1),attr.getZ(i+1)],
            c=[attr.getX(i+2),attr.getY(i+2),attr.getZ(i+2)];
      if([...a,...b,...c].some(v=>!Number.isFinite(v))){this.supported=false;return;}
      const nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);
      const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
      const nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      const magnitude=Math.hypot(nx,ny,nz);
      // Only the underside; ignore top roof finish and vertical fascia.
      if(magnitude<EPS || ny/magnitude>-.15)continue;
      const face:UnderTri={ax:a[0],az:a[2],ay:a[1],bx:b[0],bz:b[2],by:b[1],
        cx:c[0],cz:c[2],cy:c[1],minx:Math.min(a[0],b[0],c[0]),
        minz:Math.min(a[2],b[2],c[2]),maxx:Math.max(a[0],b[0],c[0]),
        maxz:Math.max(a[2],b[2],c[2]),levelId:owner};
      const id=this.faces.length;this.faces.push(face);
      for(let ix=this.cell(face.minx);ix<=this.cell(face.maxx);ix++)
        for(let iz=this.cell(face.minz);iz<=this.cell(face.maxz);iz++){
          const k=this.bucketKey(ix,iz),entries=this.buckets.get(k)??[];
          entries.push(id);this.buckets.set(k,entries);
          if(++references>MAX_FACE_REFS){this.supported=false;this.faces=[];this.buckets.clear();return;}
        }
    }
    if(!this.faces.length)this.supported=false;
  }
  underside(x:number,z:number,minY:number,maxY:number,levelId:string): number|null {
    const ids=this.buckets.get(this.bucketKey(this.cell(x),this.cell(z)))??[];
    let best=Infinity;
    for(const id of ids){
      const t=this.faces[id];
      if(this.storyAware && t.levelId!==levelId)continue;
      if(x<t.minx-EPS||x>t.maxx+EPS||z<t.minz-EPS||z>t.maxz+EPS)continue;
      const d=(t.bz-t.cz)*(t.ax-t.cx)+(t.cx-t.bx)*(t.az-t.cz);
      if(Math.abs(d)<1e-9)continue;
      const u=((t.bz-t.cz)*(x-t.cx)+(t.cx-t.bx)*(z-t.cz))/d;
      const v=((t.cz-t.az)*(x-t.cx)+(t.ax-t.cx)*(z-t.cz))/d;
      const w=1-u-v;
      if(u<-.0001||v<-.0001||w<-.0001)continue;
      const y=u*t.ay+v*t.by+w*t.cy;
      if(y>=minY && y<=maxY && y<best)best=y;
    }
    if(Number.isFinite(best))return best;
    // At a triangulation seam, use the HEIGHT OF A REAL adjacent facet edge.
    // Never extend an imaginary plane across missing surface geometry.
    const near=new Set<number>();
    const bx=this.cell(x),bz=this.cell(z);
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)
      for(const id of this.buckets.get(this.bucketKey(bx+dx,bz+dz))??[])near.add(id);
    let nearest:{height:number;distanceMeters:number}|null=null;
    for(const id of near){
      const t=this.faces[id];
      if(this.storyAware&&t.levelId!==levelId)continue;
      if(x<t.minx-.012||x>t.maxx+.012||z<t.minz-.012||z>t.maxz+.012)continue;
      const hit=measuredRoofFacetEdgeV8013(t,x,z,.012);
      if(hit && hit.height>=minY&&hit.height<=maxY &&
        (nearest===null||hit.distanceMeters<nearest.distanceMeters))nearest=hit;
    }
    if(nearest){this.measuredFacetSeamsV8013++;return nearest.height;}
    return null;
  }
}

const newReport=():RoofWallClosureReportV20=>({facadeSegments:0,closurePanels:0,missingRoofSamples:0,
  roofBelowWallSamples:0,skippedInteriorEdges:0,suppressedUpperStorySamples:0,
  unsupportedGeometry:false,sampledUnresolvedSpanCount:0,unresolvedSpanLengthMeters:0,
  sampledUnresolvedSpans:[],unresolvedSpanReportTruncated:false,notes:[],storyAwareSamplingV8012:false,adaptiveSplitsV8013:0,measuredFacetSeamsV8013:0});
function wallHeight(level:Level,a:Pt,b:Pt){
  const midpoint=interp(a,b,.5);
  const matched=(level.walls??[]).filter(w=>{
    const p=w.start,q=w.end;
    return p&&q&&pointOnSegment(midpoint,p,q);
  }).map(w=>w.height).filter(h=>Number.isFinite(h)&&h>1.5);
  return matched.length?Math.max(...matched):level.height;
}
export function buildRoofWallClosureV20(plan:FloorPlan,roof:THREE.BufferGeometry):{
  geometry:THREE.BufferGeometry; report:RoofWallClosureReportV20
}{
  const report=newReport();const geometry=new THREE.BufferGeometry();
  const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation);
  const probe=new RoofUndersideProbe(roof,levels.map(level=>level.id));
  report.storyAwareSamplingV8012=probe.storyAware;
  if(!probe.supported){report.unsupportedGeometry=true;report.notes.push("Roof is too complex or contains no downward-facing underside; no closure geometry produced");return {geometry,report};}
  const positions:number[]=[],uvs:number[]=[];
  const emit=(a:[number,number,number],b:[number,number,number],c:[number,number,number])=>{
    for(const p of [a,b,c]){positions.push(...p);uvs.push(p[0],p[1]);}
  };
  for(let li=0;li<levels.length;li++){
    const level=levels[li];
    const spaces=(level.spaces??[]).filter(enclosedSpace);
    const polygons=spaces.map(s=>s.boundary);
    const edges=outerEdges(polygons,report);
    const next=levels[li+1];
    const upstairsEnvelope=levels.slice(li+1).flatMap(upper=>(upper.spaces??[])
      .filter(enclosedSpace).map(space=>space.boundary));
    for(const edge of edges){
      const edgeLength=len(edge.a,edge.b);
      if(edgeLength<.0001)continue;
      const center=interp(edge.a,edge.b,.5);
      const nx=-(edge.b.y-edge.a.y)/edgeLength,ny=(edge.b.x-edge.a.x)/edgeLength;
      const inward=insideAny({x:center.x+nx*.05,y:center.y+ny*.05},polygons)?1:-1;
      // Clip at the REAL upper-floor boundaries before sampling the underside.
      // Previously a single masked endpoint could discard an entire .8m panel.
      const parts=splitFacadeAtUpperFootprintsV808(edge.a,edge.b,upstairsEnvelope,
        {x:nx*inward,y:ny*inward});
      if(!parts){
        report.unsupportedGeometry=true;
        report.notes.push('Upper-story facade clipping exceeded its safe geometry budget');
        continue;
      }
      const yBase=level.elevation+wallHeight(level,edge.a,edge.b);
      // Never confuse an upper-story roof with a lower roof: V19 triangles
      // carry level ownership, so a genuinely tall shed/gable underside can
      // be found without an artificial next-floor Y ceiling. Unknown V18
      // meshes preserve the conservative historical cap.
      const maxY=probe.storyAware?yBase+18:next?next.elevation+.22:yBase+18;
      for(const part of parts){
        const length=len(part.a,part.b);
        const steps=Math.max(1,Math.ceil(length/.8));
        if(steps>500){report.unsupportedGeometry=true;report.notes.push('Facade span exceeds safe subdivision budget');continue;}
        report.facadeSegments++;
        if(part.coveredByUpperStory){
          report.suppressedUpperStorySamples+=steps+1;
          continue;
        }
        const insetT=Math.min(.005/Math.max(length,.005),.25);
        const profile=traceRoofClosureProfileV8013(part.a,part.b,yBase,(p)=>{
          const t=((p.x-part.a.x)*(part.b.x-part.a.x)+(p.y-part.a.y)*(part.b.y-part.a.y))/(length*length);
          const s=interp(part.a,part.b,Math.max(insetT,Math.min(1-insetT,t)));
          return probe.underside(s.x+inward*nx*.012,s.y+inward*ny*.012,yBase-.21,maxY,level.id);
        });
        if(!profile.bounded){
          report.unsupportedGeometry=true;
          report.notes.push('Adaptive roof profile exceeded its safe sampling budget; no unverified panel emitted');
          continue;
        }
        report.adaptiveSplitsV8013+=profile.extraSamples;
        const samples=profile.samples;
        for(const sample of samples){
          if(sample.issue==='missing')report.missingRoofSamples++;
          else if(sample.issue==='below-wall')report.roofBelowWallSamples++;
        }
        // Record missing *segments*, not just discrete samples; exact positions
        // let the next construction repair target a real junction, not a template.
        const gaps=groupClosureGapsV809(level.id,samples);
        report.sampledUnresolvedSpanCount+=gaps.length;
        report.unresolvedSpanLengthMeters+=gaps.reduce((sum,g)=>sum+g.lengthMeters,0);
        for(const gap of gaps){
          if(report.sampledUnresolvedSpans.length<400)report.sampledUnresolvedSpans.push(gap);
          else report.unresolvedSpanReportTruncated=true;
        }
        for(let i=0;i<samples.length-1;i++){
          const a=samples[i],b=samples[i+1];
          if(a.y===null||b.y===null||a.issue!==null||b.issue!==null)continue;
          const ay=Math.max(yBase,a.y),by=Math.max(yBase,b.y);
          if(Math.max(ay-yBase,by-yBase)<.012)continue;
          const A:[number,number,number]=[a.p.x,yBase-.02,a.p.y],
                B:[number,number,number]=[b.p.x,yBase-.02,b.p.y],
                C:[number,number,number]=[a.p.x,ay,a.p.y],
                D:[number,number,number]=[b.p.x,by,b.p.y];
          emit(A,B,C);emit(C,B,D);report.closurePanels++;
        }
      }
    }
  }
  if(positions.length){
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
    geometry.computeVertexNormals();
  }
  report.measuredFacetSeamsV8013=probe.measuredFacetSeamsV8013;
  report.unresolvedSpanLengthMeters=Math.round(report.unresolvedSpanLengthMeters*1000)/1000;
  if(report.unresolvedSpanReportTruncated)report.notes.push('Roof gap coordinate report capped at 400 spans; total counts and lengths remain available');
  if(report.missingRoofSamples)report.notes.push(`${report.missingRoofSamples} facade samples lacked a valid roof underside; investigate uncovered junctions`);
  if(report.roofBelowWallSamples)report.notes.push(`${report.roofBelowWallSamples} roof underside samples are below wall top; verify roof/ceiling intersections`);
  return {geometry,report};
}
