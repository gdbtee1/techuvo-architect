// TECHUVO_STAIR_FLOOR_FINISH_PARITY_V26
// The active 3D floor finish must never cover a stair opening in the
// V25 structural slab/Rapier trimesh. It is derived from THE SAME slab.
import {clipFloorFinishV8016B5} from './floorFinishBoundsV8016B5';
import type {TriangleV24} from './convexFloorVoidV24';
import * as THREE from 'three';
import {createLinkedStairSlabV25} from './stairSlabParityV25';
import type {FloorOpeningV24} from './linkedStairVoidsV24';
import type {FloorRect} from './stairOpeningGeometry';

type P={x:number;y:number};
export function createStairFloorFinishV26(
  boundary:readonly P[],
  legacy:readonly FloorRect[],
  linked:readonly FloorOpeningV24[],
  metersPerTextureRepeat=1,
  wallMasks:readonly P[][]=[],
):THREE.BufferGeometry {
  if(!Number.isFinite(metersPerTextureRepeat)||metersPerTextureRepeat<=0)
    throw new Error('INVALID_TEXTURE_SCALE');
  const slab=createLinkedStairSlabV25(boundary,legacy,linked);
  const p=slab.getAttribute('position');
  const positions:number[]=[],uvs:number[]=[];
  const triangles:TriangleV24[]=[];
  // Keep only the top, horizontal triangles. No new floor colliders.
  for(let i=0;i+2<p.count;i+=3){
    if(Math.abs(p.getY(i))>1e-5||Math.abs(p.getY(i+1))>1e-5||Math.abs(p.getY(i+2))>1e-5) continue;
    triangles.push([0,1,2].map(j=>({x:p.getX(i+j),y:p.getZ(i+j)})) as TriangleV24);
  }
  for(const triangle of clipFloorFinishV8016B5(triangles,wallMasks))for(const {x,y:z} of triangle){
    positions.push(x,0,z);uvs.push(x/metersPerTextureRepeat,z/metersPerTextureRepeat);
  }
  slab.dispose();
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}
