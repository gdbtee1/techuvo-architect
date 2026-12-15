import {describe,it,expect,beforeAll} from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {createLinkedStairSlabV25} from './stairSlabParityV25';
import {createStairFloorFinishV26} from './stairFloorFinishV26';
import {slabColliderData} from './architecturalSlabSolid';
import {slabTopYV67,finishedFloorYV67} from './verticalAssemblyV67';
import type {FloorOpeningV24} from './linkedStairVoidsV24';
const rect=[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
const l=[{x:0,y:0},{x:10,y:0},{x:10,y:3},{x:3,y:3},{x:3,y:10},{x:0,y:10}];
const hole={minX:4,maxX:6,minZ:3,maxZ:7};
const diamond:FloorOpeningV24={id:'manual',staircaseId:'',sourceLevelId:'u',destinationLevelId:'u',kind:'stairwell',source:'manual',polygon:[{x:5,y:3},{x:7,y:5},{x:5,y:7},{x:3,y:5}],bounds:{minX:3,maxX:7,minZ:3,maxZ:7},rotation:0,clearance:0};
type Probe=[number,number,boolean];
function probe(boundary:typeof rect,legacy:typeof hole[],linked:FloorOpeningV24[],datum:number,points:Probe[]){
 const slab=createLinkedStairSlabV25(boundary,legacy,linked);
 const finish=createStairFloorFinishV26(boundary,legacy,linked);
 const [vertices,indices]=slabColliderData(slab);
 const world=new RAPIER.World({x:0,y:-9.81,z:0});
 const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
 const structural=new THREE.Mesh(slab,material);structural.position.y=slabTopYV67(datum);structural.updateMatrixWorld(true);
 const surface=new THREE.Mesh(finish,material);surface.position.y=finishedFloorYV67(datum);surface.updateMatrixWorld(true);
 try{
  world.createCollider(RAPIER.ColliderDesc.trimesh(vertices,indices).setTranslation(0,datum,0));
  world.step();
  for(const [x,z,expected] of points){
   const origin={x,y:datum+2,z};const direction={x:0,y:-1,z:0};
   const ray=new THREE.Raycaster(new THREE.Vector3(x,origin.y,z),new THREE.Vector3(0,-1,0),0,4);
   const visual=ray.intersectObject(structural,false)[0];
   const finished=ray.intersectObject(surface,false)[0];
   const hit=world.castRay(new RAPIER.Ray(origin,direction),4,true);
   expect(Boolean(visual),`slab at ${x},${z}`).toBe(expected);
   expect(Boolean(finished),`finish at ${x},${z}`).toBe(expected);
   expect(Boolean(hit),`physics at ${x},${z}`).toBe(expected);
   if(expected){expect(hit!.timeOfImpact).toBeCloseTo(visual.distance,4);expect(finished.point.y).toBeCloseTo(finishedFloorYV67(datum),4);}
  }
 }finally{world.free();slab.dispose();finish.dispose();material.dispose();}
}
describe('B14 floor surface and Rapier ray parity',()=>{
 beforeAll(async()=>{await RAPIER.init();});
 it('preserves concave footprint and outdoor recess at ground datum',()=>probe(l,[],[],0,[[1,8,true],[8,1,true],[8,8,false],[-1,1,false]]));
 it('preserves rectangular stair opening at elevated datum',()=>probe(rect,[hole],[],3.9,[[2,2,true],[5,5,false],[5,8,true],[8,5,true]]));
 it('preserves rotated polygon opening at another elevation',()=>probe(rect,[],[diamond],7.4,[[5,5,false],[3.2,3.2,true],[8,8,true],[5,4,false]]));
 it('rebuilds support when a footprint shrinks',()=>probe(rect.map(p=>({x:p.x/2,y:p.y})),[],[],3.9,[[2,2,true],[8,2,false]]));
 it('ignores invalid legacy rectangles consistently',()=>probe(rect,[{minX:NaN,maxX:6,minZ:3,maxZ:7}],[],0,[[5,5,true],[2,2,true]]));
 it('returns empty collider data for empty geometry',()=>{const g=new THREE.BufferGeometry();expect(slabColliderData(g).map(a=>a.length)).toEqual([0,0]);g.dispose();});
 it('preserves actual index order',()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,1,0,1,0,0,1],3));g.setIndex([0,2,1,0,3,2]);expect(Array.from(slabColliderData(g)[1])).toEqual([0,2,1,0,3,2]);g.dispose();});
 it('rejects nonfinite vertices',()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,NaN,0,1],3));expect(()=>slabColliderData(g)).toThrow('NONFINITE');g.dispose();});
});
