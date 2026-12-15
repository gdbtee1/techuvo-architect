// TECHUVO_SHARED_CEILINGS_AND_SLABS_V9
// A SINGLE polygon-exact shape, stair cutouts included, supplies both the
// visible 24cm slab and its Rapier trimesh collider. No bounding-box floors.
import * as THREE from "three";
import { subtractFloorSurfaceOpenings } from "./floorSurfaceCutouts";
import type { FloorRect } from "./stairOpeningGeometry";

type Point = { x: number; y: number };
const EPS = 1e-7;
const pointKey = (x: number, z: number) => `${Math.round(x*1e5)}:${Math.round(z*1e5)}`;

export function createArchitecturalSlabSolid(
  boundary: readonly Point[],
  openings: readonly FloorRect[],
  thickness = 0.24
): THREE.BufferGeometry {
  if (boundary.length < 3 || !Number.isFinite(thickness) || thickness <= 0) {
    return new THREE.BufferGeometry();
  }
  const shape = new THREE.Shape();
  boundary.forEach((point, i) => {
    if (i === 0) shape.moveTo(point.x, point.y);
    else shape.lineTo(point.x, point.y);
  });
  shape.closePath();
  const surface = new THREE.ShapeGeometry(shape);
  surface.rotateX(Math.PI / 2);
  const cut = subtractFloorSurfaceOpenings(surface, openings);
  surface.dispose();
  const position = cut.getAttribute("position");
  const triangles: Array<Array<{x:number;z:number}>> = [];
  const edges = new Map<string, {a:{x:number;z:number};b:{x:number;z:number};count:number}>();
  for (let i=0;i+2<position.count;i+=3) {
    const pts = [i,i+1,i+2].map(j => ({x:position.getX(j),z:position.getZ(j)}));
    const [a,b,c] = pts;
    const signed = (b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
    if (Math.abs(signed)<EPS) continue;
    // World-up face normal has the OPPOSITE sign from XZ planar cross.
    if (signed > 0) [pts[1],pts[2]]=[pts[2],pts[1]];
    triangles.push(pts);
    for (let j=0;j<3;j++) {
      const p=pts[j],q=pts[(j+1)%3];
      const pa=pointKey(p.x,p.z), pb=pointKey(q.x,q.z);
      const key=pa<pb?`${pa}/${pb}`:`${pb}/${pa}`;
      const existing=edges.get(key);
      if(existing) existing.count++;
      else edges.set(key,{a:p,b:q,count:1});
    }
  }
  cut.dispose();
  const vertices:number[]=[];
  const uvs:number[]=[];
  const push=(p:{x:number;z:number},y:number)=>{
    vertices.push(p.x,y,p.z);uvs.push(p.x,p.z);
  };
  const face=(a:{x:number;z:number},ay:number,b:{x:number;z:number},by:number,c:{x:number;z:number},cy:number)=>{
    push(a,ay);push(b,by);push(c,cy);
  };
  for(const [a,b,c] of triangles){
    face(a,0,b,0,c,0);
    face(a,-thickness,c,-thickness,b,-thickness);
  }
  // Only perimeter edges get side walls; internal triangulation edges do not.
  for(const {a,b,count} of edges.values()){
    if(count!==1) continue;
    face(a,0,a,-thickness,b,-thickness);
    face(a,0,b,-thickness,b,0);
  }
  const out=new THREE.BufferGeometry();
  out.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  out.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  out.computeVertexNormals();out.computeBoundingBox();out.computeBoundingSphere();
  return out;
}

export function slabColliderData(geometry: THREE.BufferGeometry): [Float32Array,Uint32Array] {
  const attr=geometry.getAttribute("position");
  if (!attr || attr.count===0) return [new Float32Array(),new Uint32Array()];
  if (attr.itemSize!==3) throw new Error("INVALID_SLAB_POSITION_SIZE");
  const vertices=new Float32Array(attr.count*3);
  for(let i=0;i<attr.count;i++){
    vertices.set([attr.getX(i),attr.getY(i),attr.getZ(i)],i*3);
  }
  if(!vertices.every(Number.isFinite)) throw new Error("NONFINITE_SLAB_COLLIDER_VERTEX");
  const index=geometry.getIndex();
  const indices=new Uint32Array(index?.count??attr.count);
  if(indices.length%3!==0) throw new Error("INVALID_SLAB_TRIANGLE_COUNT");
  for(let i=0;i<indices.length;i++){
    const v=index?index.getX(i):i;
    if(!Number.isInteger(v)||v<0||v>=attr.count) throw new Error("INVALID_SLAB_TRIANGLE_INDEX");
    indices[i]=v;
  }
  return [vertices,indices];
}
