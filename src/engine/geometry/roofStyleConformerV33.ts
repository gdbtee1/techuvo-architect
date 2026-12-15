// TECHUVO_STYLE_CONFORMER_V33 — deterministic ridge axis from actual roof geometry.
// Geometry in plan x/y meters. No template name, global room category or fixed wing IDs.
export type RoofP33={x:number;y:number};
export type RoofAxisV33={u:RoofP33;n:RoofP33;min:number;max:number;span:number;ridgeLength:number};
export type RoofPlaneV33={edge:number;a:number;b:number;c:number};
const dot=(a:RoofP33,b:RoofP33)=>a.x*b.x+a.y*b.y;
const finite=(p:RoofP33)=>p!=null&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export function roofAxisV33(pts:readonly RoofP33[],direction:'x'|'y'|'auto'='auto'):RoofAxisV33|null{
  if(pts.length<3||pts.some(p=>!finite(p)))return null;
  const axes:RoofP33[]=direction==='x'?[{x:1,y:0}]:direction==='y'?[{x:0,y:1}]:[];
  if(direction==='auto')for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy);
    if(l<1e-6)continue;
    let u={x:dx/l,y:dy/l};if(u.x< -1e-9||(Math.abs(u.x)<1e-9&&u.y<0))u={x:-u.x,y:-u.y};
    if(!axes.some(q=>Math.abs(dot(q,u))>1-1e-8))axes.push(u);
  }
  let best:RoofAxisV33|null=null;
  for(const u of axes){
    const n={x:-u.y,y:u.x};const projections=pts.map(p=>dot(n,p)),lengths=pts.map(p=>dot(u,p));
    const min=Math.min(...projections),max=Math.max(...projections),span=max-min,
      ridgeLength=Math.max(...lengths)-Math.min(...lengths);
    if(span<1e-6||ridgeLength<1e-6)continue;
    const candidate={u,n,min,max,span,ridgeLength};
    // A narrower cross-span gives a shorter, more practical gable ridge rise.
    if(!best||span<best.span-1e-6||(Math.abs(span-best.span)<1e-6&&ridgeLength>best.ridgeLength+1e-6))best=candidate;
  }
  return best;
}
export function gablePlanesV33(points:readonly RoofP33[],pitch:number,eaveHeight:number,direction:'x'|'y'|'auto'='auto'):{axis:RoofAxisV33;planes:RoofPlaneV33[]}|null{
  if(!Number.isFinite(pitch)||pitch<0||pitch>60||!Number.isFinite(eaveHeight))return null;
  const axis=roofAxisV33(points,direction);if(!axis)return null;
  const rise=Math.tan(pitch*Math.PI/180),{n,min,max}=axis;
  return{axis,planes:[
    {edge:-1,a:n.x*rise,b:n.y*rise,c:eaveHeight-rise*min},
    {edge:-2,a:-n.x*rise,b:-n.y*rise,c:eaveHeight+rise*max},
  ]};
}
export type ShedReviewV33={ok:boolean;code?:'HIGH_WALL_REQUIRED'|'INVALID_INPUT';
  rise:number;span:number;maximumAutomaticRise:number;suggestedMaxPitch:number;direction?:RoofP33};
export function reviewShedRiseV33(points:readonly RoofP33[],pitch:number,options:{direction?:'x'|'y'|'auto';maxAutomaticRise?:number}={}):ShedReviewV33{
  const maxRise=options.maxAutomaticRise??4;
  if(!Number.isFinite(pitch)||pitch<0||pitch>60||!Number.isFinite(maxRise)||maxRise<=0)
    return{ok:false,code:'INVALID_INPUT',rise:NaN,span:0,maximumAutomaticRise:maxRise,suggestedMaxPitch:NaN};
  const axis=roofAxisV33(points,options.direction??'auto');
  if(!axis)return{ok:false,code:'INVALID_INPUT',rise:NaN,span:0,maximumAutomaticRise:maxRise,suggestedMaxPitch:NaN};
  const rise=axis.span*Math.tan(pitch*Math.PI/180);
  const suggestedMaxPitch=Math.atan2(maxRise,axis.span)*180/Math.PI;
  return{ok:rise<=maxRise+1e-6,...(rise>maxRise+1e-6?{code:'HIGH_WALL_REQUIRED' as const}:{}),
    rise,span:axis.span,maximumAutomaticRise:maxRise,suggestedMaxPitch,direction:axis.n};
}

// Clip a convex roof region to the area where one exact plane is no higher
// than its paired plane. Used across *all* zones of one connected building.
// This shares the same ridge elevation between wings instead of re-solving
// a separate gable in every rectangle.
export function clipGableRegionV33(poly:readonly RoofP33[],own:RoofPlaneV33,other:RoofPlaneV33):RoofP33[]{
  if(poly.length<3)return [];
  const d=(p:RoofP33)=>(own.a-other.a)*p.x+(own.b-other.b)*p.y+own.c-other.c;
  const out:RoofP33[]=[];
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length],a=d(p),b=d(q),ip=a<=1e-7,iq=b<=1e-7;
    const hit=()=>{const t=Math.max(0,Math.min(1,a/(a-b)));return {x:p.x+t*(q.x-p.x),y:p.y+t*(q.y-p.y)};};
    if(ip&&iq)out.push({...q});
    else if(ip&&!iq)out.push(hit());
    else if(!ip&&iq)out.push(hit(),{...q});
  }
  const clean:RoofP33[]=[];
  for(const p of out)if(!clean.length||Math.hypot(p.x-clean[clean.length-1].x,p.y-clean[clean.length-1].y)>1e-6)clean.push(p);
  if(clean.length>1&&Math.hypot(clean[0].x-clean[clean.length-1].x,clean[0].y-clean[clean.length-1].y)<1e-6)clean.pop();
  if(clean.length<3)return [];
  const area=clean.reduce((s,p,i)=>s+p.x*clean[(i+1)%clean.length].y-p.y*clean[(i+1)%clean.length].x,0)/2;
  return Math.abs(area)>1e-6?area>0?clean:clean.reverse():[];
}
