/** V73Q6-R2: isolate external WebGLRenderer global clipping state from React.
 * Visual-only. No geometry, material definitions, BIM persistence or colliders change.
 */
import * as THREE from 'three';

export type RendererClippingSnapshotV73Q6={
 planes:THREE.Plane[];local:boolean;
};

export function captureRendererClippingV73Q6(renderer:THREE.WebGLRenderer):RendererClippingSnapshotV73Q6{
 return {planes:[...renderer.clippingPlanes],local:renderer.localClippingEnabled};
}

export function applyRendererClippingV73Q6(renderer:THREE.WebGLRenderer,clipMinY?:number|null,clipMaxY?:number|null):void{
 const planes:THREE.Plane[]=[];
 if(typeof clipMinY==='number'&&Number.isFinite(clipMinY))
  planes.push(new THREE.Plane(new THREE.Vector3(0,1,0),-clipMinY));
 if(typeof clipMaxY==='number'&&Number.isFinite(clipMaxY))
  planes.push(new THREE.Plane(new THREE.Vector3(0,-1,0),clipMaxY));
 renderer.clippingPlanes=planes;
 renderer.localClippingEnabled=planes.length>0;
}

export function restoreRendererClippingV73Q6(renderer:THREE.WebGLRenderer,snapshot:RendererClippingSnapshotV73Q6):void{
 renderer.clippingPlanes=[...snapshot.planes];
 renderer.localClippingEnabled=snapshot.local;
}
