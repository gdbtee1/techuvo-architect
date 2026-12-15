/** V73Q4. Display-only camera math for the top-down slab cut workspace.
 * Never generates structural geometry or bypasses V73K/V66 validation.
 */
import type {Point2D} from '../../types/architecture';
import {snapCutPointV73Q3} from './slabCut3DV73Q3';
export type PlanCameraV73Q4={center:Point2D;pixelsPerMeter:number};
export function fitSlabCutPlanV73Q4(points:readonly Point2D[],width:number,height:number):PlanCameraV73Q4 {
 const valid=points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
 const xs=valid.map(p=>p.x),ys=valid.map(p=>p.y);
 const minX=xs.length?Math.min(...xs):-6,maxX=xs.length?Math.max(...xs):6;
 const minY=ys.length?Math.min(...ys):-6,maxY=ys.length?Math.max(...ys):6;
 const padding=3;
 return {center:{x:(minX+maxX)/2,y:(minY+maxY)/2},
  pixelsPerMeter:Math.max(.01,Math.min((width-100)/(Math.max(4,maxX-minX)+padding*2),
   (height-100)/(Math.max(4,maxY-minY)+padding*2)))};
}
export function slabWorldToScreenV73Q4(point:Point2D, camera:PlanCameraV73Q4,width:number,height:number):Point2D {
 return {x:width/2+(point.x-camera.center.x)*camera.pixelsPerMeter,
  y:height/2+(point.y-camera.center.y)*camera.pixelsPerMeter};
}
export function slabScreenToWorldV73Q4(point:Point2D,camera:PlanCameraV73Q4,width:number,height:number):Point2D {
 return {x:camera.center.x+(point.x-width/2)/camera.pixelsPerMeter,
  y:camera.center.y+(point.y-height/2)/camera.pixelsPerMeter};
}
/** Don't create degenerate holes from a click with no drag. */
export function slabRectFromDragV73Q4(a:Point2D,b:Point2D):Point2D[]|null {
 const p=snapCutPointV73Q3(a),q=snapCutPointV73Q3(b);
 if(Math.abs(p.x-q.x)<.15||Math.abs(p.y-q.y)<.15)return null;
 const x0=Math.min(p.x,q.x),x1=Math.max(p.x,q.x),y0=Math.min(p.y,q.y),y1=Math.max(p.y,q.y);
 return [{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
}
