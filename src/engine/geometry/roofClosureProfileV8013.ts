/** V80.13 — conservative adaptive roof-to-facade profile reconstruction.
 * All output heights are measured against a real roof mesh by `probe`.
 * Samples are subdivided where real facets have a ridge, sharp valley, or
 * a covered/uncovered transition. No gap is bridged by extrapolating heights.
 */
export type RoofProfilePointV8013={x:number;y:number};
export type RoofProfileSampleV8013={p:RoofProfilePointV8013;y:number|null;issue:'missing'|'below-wall'|null};
export type RoofProfileV8013={samples:RoofProfileSampleV8013[];extraSamples:number;probeCalls:number;bounded:boolean};
const lerp=(a:RoofProfilePointV8013,b:RoofProfilePointV8013,t:number):RoofProfilePointV8013=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
/** Errors are reported in the result; no partial geometry is committed when
 * the source is unsafe or the per-facade sampling budget is exceeded. */
export function traceRoofClosureProfileV8013(
  a:RoofProfilePointV8013,b:RoofProfilePointV8013,wallTopMeters:number,
  probe:(point:RoofProfilePointV8013)=>number|null,
):RoofProfileV8013{
  const length=Math.hypot(b.x-a.x,b.y-a.y);
  if(!Number.isFinite(length)||length<1e-5||length>400||
    !Number.isFinite(wallTopMeters)||[a.x,a.y,b.x,b.y].some(v=>!Number.isFinite(v)))
    return{samples:[],extraSamples:0,probeCalls:0,bounded:false};
  const sections=Math.max(1,Math.ceil(length/.8));
  if(sections>500)return{samples:[],extraSamples:0,probeCalls:0,bounded:false};
  const memo=new Map<number,RoofProfileSampleV8013>();
  const budget=1600,minSegment=.035,maxDepth=5,verticalError=.012;
  let limited=false;
  const sample=(t:number):RoofProfileSampleV8013=>{
    const found=memo.get(t);if(found)return found;
    if(memo.size>=budget){limited=true;return{p:lerp(a,b,t),y:null,issue:'missing'};}
    const p=lerp(a,b,t),raw=probe(p);
    const y=raw!==null&&Number.isFinite(raw)?raw:null;
    const value:RoofProfileSampleV8013={p,y,issue:y===null?'missing':y<wallTopMeters-.12?'below-wall':null};
    memo.set(t,value);return value;
  };
  const output:RoofProfileSampleV8013[]=[];
  let splits=0;
  const walk=(t0:number,s0:RoofProfileSampleV8013,t1:number,s1:RoofProfileSampleV8013,depth:number):void=>{
    if(limited){output.push(s1);return;}
    const dist=(t1-t0)*length;
    if(dist<minSegment||depth>=maxDepth){output.push(s1);return;}
    const tm=(t0+t1)/2,sm=sample(tm);
    const covered=(s:RoofProfileSampleV8013)=>s.issue===null;
    const c0=covered(s0),c1=covered(s1),cm=covered(sm);
    // Fully missing intervals never receive invented roof heights. We still
    // sampled the midpoint, detecting islands of real roof coverage.
    const crossing=c0!==c1||c0!==cm||c1!==cm;
    const curved=c0&&c1&&cm&&s0.y!==null&&s1.y!==null&&sm.y!==null&&
      Math.abs(sm.y-(s0.y+s1.y)/2)>verticalError;
    if(!crossing&&!curved){output.push(s1);return;}
    splits++;
    walk(t0,s0,tm,sm,depth+1);walk(tm,sm,t1,s1,depth+1);
  };
  const first=sample(0);output.push(first);
  for(let i=0;i<sections;i++){
    const t0=i/sections,t1=(i+1)/sections;
    walk(t0,sample(t0),t1,sample(t1),0);
  }
  return limited?{samples:[],extraSamples:0,probeCalls:memo.size,bounded:false}:
    {samples:output,extraSamples:splits,probeCalls:memo.size,bounded:true};
}
