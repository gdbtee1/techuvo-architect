/** V80.4: deterministic wall-endpoint proposals. No plan mutation or commit occurs here. */
export type PointV804={x:number;y:number};
export type EditableWallV804={id:string;start:PointV804;end:PointV804;curveControl?:PointV804|null};
export type HostedOpeningV804={wallId:string;offset:number;width:number};
export type WallEndpointV804='start'|'end';
export type EndpointResultV804={ok:true;point:PointV804;snappedTo:'grid'|'wall'}|
  {ok:false;reason:string};
const distance=(a:PointV804,b:PointV804)=>Math.hypot(a.x-b.x,a.y-b.y);
export function proposeWallEndpointV804(
  wall:EditableWallV804,endpoint:WallEndpointV804,raw:PointV804,
  walls:readonly EditableWallV804[],openings:readonly HostedOpeningV804[],
  snapMeters=0.1,joinMeters=0.2,
):EndpointResultV804{
  if(!Number.isFinite(raw.x)||!Number.isFinite(raw.y)||Math.abs(raw.x)>10000||Math.abs(raw.y)>10000)
    return {ok:false,reason:'Endpoint coordinates must be finite and within the supported modeling range.'};
  if(wall.curveControl)return {ok:false,reason:'Curved walls use the dedicated curved-wall editor.'};
  if(!Number.isFinite(snapMeters)||snapMeters<=0||!Number.isFinite(joinMeters)||joinMeters<0)
    return {ok:false,reason:'Invalid snapping configuration.'};
  let point={x:Math.round(raw.x/snapMeters)*snapMeters,y:Math.round(raw.y/snapMeters)*snapMeters};
  let nearest=joinMeters,joined=false;
  for(const other of walls){
    if(other.id===wall.id)continue;
    for(const candidate of [other.start,other.end]){
      const d=distance(raw,candidate);
      if(d<nearest){nearest=d;point={...candidate};joined=true;}
    }
  }
  const opposite=wall[endpoint==='start'?'end':'start'];
  const len=distance(opposite,point);
  if(!Number.isFinite(len)||len<0.1-1e-9)return {ok:false,reason:'A wall must remain at least 0.10 m long.'};
  if(openings.some(o=>o.wallId===wall.id&&(
    !Number.isFinite(o.offset)||!Number.isFinite(o.width)||o.width<=0||
    o.offset-o.width/2<0.15-1e-6 ||
    o.offset+o.width/2+0.15>len+1e-6)))
    return {ok:false,reason:'A door or window would extend beyond the shortened wall.'};
  // Normalized precision ensures repeated proposals do not drift.
  point={x:Number(point.x.toFixed(6)),y:Number(point.y.toFixed(6))};
  return {ok:true,point,snappedTo:joined?'wall':'grid'};
}
export function sameWallGeometryV804(a:EditableWallV804,b:EditableWallV804,tolerance=0.00001):boolean{
  return a.id===b.id&&distance(a.start,b.start)<=tolerance&&distance(a.end,b.end)<=tolerance;
}
