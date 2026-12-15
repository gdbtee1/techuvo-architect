/** V73F-R2 — world-space Three.js ghost prism geometry, isolated from React Fast Refresh. */
import * as THREE from 'three';
import type {Point2D} from '../../types/architecture';

export function polygonToGhostGeometryV73F(polygon:readonly Point2D[],topElevation:number,thickness:number):THREE.BufferGeometry {
  if(polygon.length<3 || !Number.isFinite(topElevation) || !(thickness>0) ||
     polygon.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))
    throw new Error('INVALID_GHOST_SOLID');
  const path=new THREE.Shape();
  path.moveTo(polygon[0].x,-polygon[0].y);
  polygon.slice(1).forEach(p=>path.lineTo(p.x,-p.y));
  path.closePath();
  const g=new THREE.ExtrudeGeometry(path,{depth:thickness,bevelEnabled:false,steps:1,curveSegments:1});
  g.rotateX(-Math.PI/2);
  g.translate(0,topElevation-thickness,0);
  g.computeBoundingBox();
  return g;
}
