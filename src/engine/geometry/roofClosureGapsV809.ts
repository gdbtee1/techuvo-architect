/** V80.9 - locate missing V20 underside/closure spans in model meters.
 * Reports only; does not fabricate any construction geometry.
 * One interval is unresolved when either endpoint sample is unresolved.
 */
export type ClosurePointV809 = {x:number;y:number};
export type ClosureProbeV809 = {p:ClosurePointV809;issue:'missing'|'below-wall'|null};
export type ClosureGapV809 = {levelId:string;reason:'no-roof-underside'|'roof-below-wall';
  a:ClosurePointV809;b:ClosurePointV809;lengthMeters:number};
const round=(n:number)=>Math.round(n*1000)/1000;
export function groupClosureGapsV809(levelId:string,samples:readonly ClosureProbeV809[]):ClosureGapV809[]{
  if(samples.length<2)return [];
  const gaps:ClosureGapV809[]=[];
  const clone=(p:ClosurePointV809)=>({x:round(p.x),y:round(p.y)});
  let active:ClosureGapV809|null=null;
  for(let i=0;i<samples.length-1;i++){
    const p=samples[i],q=samples[i+1];
    const length=Math.hypot(q.p.x-p.p.x,q.p.y-p.p.y);
    if(!Number.isFinite(length)||length<1e-7||!Number.isFinite(p.p.x)||!Number.isFinite(p.p.y)||
       !Number.isFinite(q.p.x)||!Number.isFinite(q.p.y)){
      if(active){gaps.push(active);active=null;} continue;
    }
    const issue=p.issue==='missing'||q.issue==='missing'?'no-roof-underside':
      p.issue==='below-wall'||q.issue==='below-wall'?'roof-below-wall':null;
    if(!issue){if(active){gaps.push(active);active=null;}continue;}
    if(active&&active.reason===issue){active.b=clone(q.p);active.lengthMeters=round(active.lengthMeters+length);}
    else {if(active)gaps.push(active);
      active={levelId,reason:issue,a:clone(p.p),b:clone(q.p),lengthMeters:round(length)};}
  }
  if(active)gaps.push(active);
  return gaps;
}
