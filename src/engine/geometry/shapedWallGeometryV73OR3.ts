/** Shared custom-window wall profile and mesh geometry.
 * Used by visual surfaces, Rapier colliders and geometry tests.
 * Kept outside React component modules for reliable Fast Refresh.
 */
import * as THREE from 'three';
import type {Wall,Opening} from '../../types/architecture';
import {windowWallLocalPointsV43,validateWindowCutV43} from './windowShapeV43';
import {reviewWallSculptV73Q7,clockwiseWallHoleV73Q7} from './wallSculptV73Q7';

export function hasShapedWindowV43(wall:Wall,openings:Opening[]):boolean{
  return !wall.curveControl && (openings.some(o=>o.wallId===wall.id&&o.type==='window'&&Array.isArray(o.shapePoints)&&o.shapePoints.length>=3) || (wall.sculptCutsV73Q7?.some(c=>reviewWallSculptV73Q7(wall,openings,wall.sculptCutsV73Q7??[],c,c.id).valid)??false));
}
/** Shared exact 2D cut profile for collider extrusion and independent face coatings. */
export function buildShapedWallOutlineV73O(wall:Wall,openings:Opening[]):THREE.Shape|null{
  if(!hasShapedWindowV43(wall,openings))return null;
  const length=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
  if(length<0.1||wall.height<0.1||wall.thickness<=0)return null;
  const shape=new THREE.Shape();
  shape.moveTo(-length/2,0);shape.lineTo(length/2,0);shape.lineTo(length/2,wall.height);shape.lineTo(-length/2,wall.height);shape.closePath();
  const valid=openings.filter(o=>o.wallId===wall.id&&o.width>0.01&&o.height>0.01&&o.offset-o.width/2>=0&&o.offset+o.width/2<=length&&o.sillHeight>=0&&o.sillHeight+o.height<=wall.height&&!validateWindowCutV43(o,wall));
  for(const opening of valid){
    const vertices=windowWallLocalPointsV43(opening);
    const hole=new THREE.Path();
    for(let i=vertices.length-1;i>=0;i--){
      const p=vertices[i];if(i===vertices.length-1)hole.moveTo(p.x-length/2,p.y);else hole.lineTo(p.x-length/2,p.y);
    }
    hole.closePath();shape.holes.push(hole);
  }
  // Independent custom wall holes are extruded through the wall body itself.
  // Both the visible wall and Rapier collider consume this same outline.
  for(const cut of wall.sculptCutsV73Q7??[]){
    if(!reviewWallSculptV73Q7(wall,openings,wall.sculptCutsV73Q7??[],cut,cut.id).valid)continue;
    const hole=new THREE.Path();
    const clockwise=clockwiseWallHoleV73Q7(cut.points);
    clockwise.forEach((v,i)=>{
      if(i===0)hole.moveTo(v.x-length/2,v.y);
      else hole.lineTo(v.x-length/2,v.y);
    });
    hole.closePath();shape.holes.push(hole);
  }
  return shape;
}
export function buildShapedWallGeometryV43(wall:Wall,openings:Opening[]):THREE.BufferGeometry|null{
  if(!hasShapedWindowV43(wall,openings))return null;
  const length=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
  if(length<0.1||wall.height<0.1||wall.thickness<=0)return null;
  const shape=buildShapedWallOutlineV73O(wall,openings);
  if(!shape)return null;
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:wall.thickness,bevelEnabled:false,curveSegments:1,steps:1});
  geometry.translate(0,0,-wall.thickness/2);
  return geometry;
}
export function solidTrianglesV43(geometry:THREE.BufferGeometry):[Float32Array,Uint32Array]{
  const p=geometry.getAttribute('position');
  const positions=new Float32Array(p.array.length);
  for(let i=0;i<p.array.length;i++)positions[i]=Number(p.array[i]);
  const index=geometry.getIndex();
  return [positions,index?new Uint32Array(index.array):Uint32Array.from({length:p.count},(_,i)=>i)];
}
