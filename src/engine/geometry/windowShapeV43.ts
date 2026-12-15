/** Normalized [0..1] polygon, counter-clockwise on a wall's local XY plane.
 * Absent shape means legacy rectangular window. No rectangle-shaped wall
 * simplification is permitted when a custom polygon is present.
 */
import type { Opening, Point2D, Wall } from '../../types/architecture';

const point = (x:number,y:number):Point2D=>({x,y});
export const WINDOW_SHAPES_V43 = {
  rectangle:[point(0,0),point(1,0),point(1,1),point(0,1)],
  triangle:[point(0,0),point(1,0),point(0.5,1)],
  trapezoid:[point(0,0),point(1,0),point(0.82,1),point(0.18,1)],
  pentagon:[point(0,0),point(1,0),point(1,0.65),point(0.5,1),point(0,0.65)],
  diamond:[point(0.5,0),point(1,0.5),point(0.5,1),point(0,0.5)],
  hexagon:[point(0.22,0),point(0.78,0),point(1,0.5),point(0.78,1),point(0.22,1),point(0,0.5)],
} as const satisfies Record<string, readonly Point2D[]>;
export type WindowPresetV43=keyof typeof WINDOW_SHAPES_V43;
export const WINDOW_PRESET_LABELS_V43:Record<WindowPresetV43,string>={rectangle:'Rectangle',triangle:'Triangle',trapezoid:'Trapezoid',pentagon:'Pentagon / House shape',diamond:'Diamond',hexagon:'Hexagon'};
export function windowPointsV43(opening:Opening):Point2D[]{
  return (opening.type==='window' && opening.shapePoints?.length ? opening.shapePoints : WINDOW_SHAPES_V43.rectangle).map(p=>({...p}));
}
export function windowPresetV43(name:WindowPresetV43):Point2D[]{return WINDOW_SHAPES_V43[name].map(p=>({...p}));}
function cross(a:Point2D,b:Point2D,c:Point2D){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
function intersects(a:Point2D,b:Point2D,c:Point2D,d:Point2D){
  const o1=cross(a,b,c),o2=cross(a,b,d),o3=cross(c,d,a),o4=cross(c,d,b);
  return o1*o2 < -1e-10 && o3*o4 < -1e-10;
}
export function windowPolygonIssueV43(points:readonly Point2D[]):string|null{
  if(points.length<3||points.length>16) return 'Window requires 3–16 vertices';
  if(points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1)) return 'Vertices must remain within the opening';
  const area=points.reduce((sum,p,i)=>sum+p.x*points[(i+1)%points.length].y-p.y*points[(i+1)%points.length].x,0)/2;
  if(area<0.04) return 'Window polygon is too small or backwards';
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    if(Math.hypot(a.x-b.x,a.y-b.y)<0.055) return 'Window vertices are too close';
    for(let j=i+1;j<points.length;j++){
      if(j===i||(i+1)%points.length===j||(j+1)%points.length===i) continue;
      if(intersects(a,b,points[j],points[(j+1)%points.length])) return 'Window polygon crosses itself';
    }
  }
  return null;
}
export function validateWindowCutV43(opening:Opening,wall:Wall):string|null {
  if(opening.type!=='window'||!opening.shapePoints?.length)return null;
  if(wall.curveControl)return 'Custom window cuts require a straight wall';
  return windowPolygonIssueV43(opening.shapePoints);
}
export function windowWallLocalPointsV43(opening:Opening):Point2D[]{
  return windowPointsV43(opening).map(p=>({x:opening.offset-opening.width/2+p.x*opening.width,y:opening.sillHeight+p.y*opening.height}));
}
export function dragWindowVertexV43(opening:Opening,index:number,along:number,height:number):Point2D[]|null{
  const current=windowPointsV43(opening);
  if(index<0||index>=current.length||!Number.isFinite(along)||!Number.isFinite(height))return null;
  const x=(along-(opening.offset-opening.width/2))/opening.width;
  const y=(height-opening.sillHeight)/opening.height;
  const updated=current.map(p=>({...p}));
  updated[index]={x:Math.max(0.01,Math.min(0.99,x)),y:Math.max(0.01,Math.min(0.99,y))};
  return windowPolygonIssueV43(updated)?null:updated;
}

export function matchingWindowPresetV43(points:readonly Point2D[]|undefined):WindowPresetV43|'custom'{
  if(!points?.length)return 'rectangle';
  for(const [name,preset] of Object.entries(WINDOW_SHAPES_V43)){
    if(preset.length===points.length && preset.every((p,i)=>Math.abs(p.x-points[i].x)<0.00001&&Math.abs(p.y-points[i].y)<0.00001))return name as WindowPresetV43;
  }
  return 'custom';
}
export function insertWindowVertexV43(points:readonly Point2D[]):Point2D[]|null{
  if(points.length<3||points.length>=16)return null;
  let edge=0,maxLength=-Infinity;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];const length=Math.hypot(a.x-b.x,a.y-b.y);
    if(length>maxLength){maxLength=length;edge=i;}
  }
  const a=points[edge],b=points[(edge+1)%points.length];
  const next=points.map(p=>({...p}));
  next.splice(edge+1,0,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  return windowPolygonIssueV43(next)?null:next;
}
export function removeWindowVertexV43(points:readonly Point2D[]):Point2D[]|null{
  if(points.length<=3)return null;
  const next=points.slice(0,-1).map(p=>({...p}));
  return windowPolygonIssueV43(next)?null:next;
}
