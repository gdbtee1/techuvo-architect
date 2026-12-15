/** Vertex-only draft operations. These never write BIM/plan state. */
import type {Point2D} from '../../types/architecture';
export function replaceSlabVertexV73L(poly:readonly Point2D[],index:number,point:Point2D):Point2D[]{
 if(index<0||index>=poly.length||!Number.isFinite(point.x)||!Number.isFinite(point.y))return poly.map(p=>({...p}));
 return poly.map((p,i)=>i===index?{x:point.x,y:point.y}:{...p});
}
export function addSlabVertexV73L(poly:readonly Point2D[],edgeIndex:number):Point2D[]{
 if(poly.length<3||poly.length>=16||edgeIndex<0||edgeIndex>=poly.length)return poly.map(p=>({...p}));
 const next=poly[(edgeIndex+1)%poly.length],prev=poly[edgeIndex];
 return [...poly.slice(0,edgeIndex+1).map(p=>({...p})),
  {x:(prev.x+next.x)/2,y:(prev.y+next.y)/2},
  ...poly.slice(edgeIndex+1).map(p=>({...p}))];
}
export function removeSlabVertexV73L(poly:readonly Point2D[],index:number):Point2D[]{
 if(poly.length<=3||index<0||index>=poly.length)return poly.map(p=>({...p}));
 return poly.filter((_,i)=>i!==index).map(p=>({...p}));
}
