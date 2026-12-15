import { rotateTranslateSitePointV74, type PlanWallV74, type SiteConfigV74, type PlanPointV74 } from '../site/siteModelV74';
export type CameraBookmarkV74={ id:string;label:string;position:[number,number,number];target:[number,number,number];kind:'exterior'|'interior';verified:boolean };
export type RoomPreviewV74={id:string;name:string;boundary:PlanPointV74[];floorY:number;ceilingHeight?:number};
/** Candidate bookmarks. Interior camera poses must be collision/occlusion checked in the editor. */
export function generateCameraBookmarksV74(
  walls:PlanWallV74[],site:SiteConfigV74,rooms:RoomPreviewV74[]=[],maxLevelY=3.6,
):CameraBookmarkV74[] {
  const points=walls.flatMap(w=>[w.start,w.end]).map(p=>rotateTranslateSitePointV74(p,site.building));
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
  const cx=points.length?(Math.min(...xs)+Math.max(...xs))/2:site.center.x;
  const cz=points.length?(Math.min(...zs)+Math.max(...zs))/2:site.center.z;
  const radius=Math.max(12,Math.hypot(
    points.length?Math.max(...xs)-Math.min(...xs):16,
    points.length?Math.max(...zs)-Math.min(...zs):16,
  )*0.8);
  const ty=Math.max(1.5, maxLevelY*0.45);
  const outward = site.frontEdge === 'north' ? [0,-1] : site.frontEdge === 'east' ? [1,0] :
    site.frontEdge === 'west' ? [-1,0] : [0,1];
  const result:CameraBookmarkV74[]=[
    {id:'site:front-hero',label:'Front 3/4 Hero',
      position:[cx+outward[0]*radius-outward[1]*radius*0.55,Math.max(5,ty+4),cz+outward[1]*radius+outward[0]*radius*0.55],
      target:[cx,ty,cz],kind:'exterior',verified:false},
    {id:'site:rear-elevation',label:'Rear Elevation',
      position:[cx-outward[0]*radius*1.25,Math.max(3.6,ty+1),cz-outward[1]*radius*1.25],
      target:[cx,ty,cz],kind:'exterior',verified:false},
    {id:'site:drone',label:'Drone Bird’s-Eye',position:[cx+radius*0.65,Math.max(24,2.2*radius),cz+radius*0.75],target:[cx,ty,cz],kind:'exterior',verified:false},
  ];
  for(const room of rooms) {
    if(!room.boundary.length) continue;
    const px=room.boundary.reduce((a,b)=>a+b.x,0)/room.boundary.length;
    const pz=room.boundary.reduce((a,b)=>a+b.y,0)/room.boundary.length;
    const p=rotateTranslateSitePointV74({x:px,y:pz},site.building);
    const height=Math.min(1.65, Math.max(0.8,(room.ceilingHeight??2.7)*0.55));
    const angle=site.building.rotationY;
    result.push({id:`room:${room.id}`,label:room.name,position:[p.x,room.floorY+height,p.z],
      target:[p.x+Math.sin(angle),room.floorY+height,p.z-Math.cos(angle)],kind:'interior',verified:false});
  }
  return result;
}
