/** TECHUVO V49 stair envelope: guard panels follow tread elevations and the
 * upper landing, while solid partitions are real textured and collidable
 * geometry. All placement derives from the shared V47 stair-path compiler. */
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import {CuboidCollider,RigidBody,TrimeshCollider} from '@react-three/rapier';
import type {ArchitecturalStaircase,WallMaterialId,BuildingLevel} from '../../types/architecture';
import {type SideV47} from '../../engine/geometry/stairAssemblyV47';
import {type StairEnclosurePanelV50} from '../../engine/geometry/stairConformingEnclosureV50';
import {compileStairConstructionV54} from '../../engine/geometry/stairConstructionV54';
import type {TriangleV24} from '../../engine/geometry/convexFloorVoidV24';
import {surfaceAppearanceV44} from '../../engine/geometry/buildingSurfaceFinishesV44';
import ArchitecturalSurfaceMaterial from './ArchitecturalSurfaceMaterial';

const colors:Record<string,string>={oak:'#b58c5d',walnut:'#65422c',concrete:'#aaa7a2',marble:'#e6e1d9',steel:'#838c95'};
const mag=(edge:SideV47)=>Math.hypot(edge.b.x-edge.a.x,edge.b.y-edge.a.y);
const orientation=(edge:SideV47)=>Math.atan2(edge.b.x-edge.a.x,edge.b.y-edge.a.y);
const center=(edge:SideV47,elevation:number):[number,number,number]=>[(edge.a.x+edge.b.x)/2,elevation,(edge.a.y+edge.b.y)/2];
/** Tapered structural prism with a level-specific bottom and individually
 * evaluated start/end tops. A BoxGeometry already owns full UV coordinates.
 * Recompute vertex normals after shaping the top so textures stay well-lit. */
function sidePrism(edge:SideV47,bottomA:number,bottomB:number,topA:number,topB:number,thickness:number){
 const len=mag(edge),geometry=new THREE.BoxGeometry(thickness,1,len);
 const position=geometry.getAttribute('position') as THREE.BufferAttribute;
 for(let i=0;i<position.count;i++){
  const z=position.getZ(i),upper=position.getY(i)>0;
  const lower=z<0?bottomA:bottomB;
  position.setY(i,upper?Math.max(lower+.035,z<0?topA:topB):lower);
 }
 position.needsUpdate=true;geometry.computeVertexNormals();return geometry;
}
function SideSolid({panel,elevation,finish}:{panel:StairEnclosurePanelV50;elevation:number;finish:WallMaterialId}){
 const {edge,bottomA,bottomB,topA,topB}=panel;
 const len=mag(edge);
 const geo=useMemo(()=>sidePrism(edge,bottomA,bottomB,topA,topB,.12),[edge,bottomA,bottomB,topA,topB]);
 const collision=useMemo(()=>[new Float32Array((geo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array),new Uint32Array(geo.getIndex()!.array as Uint32Array)] as const,[geo]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 if(len<.018)return null;
 return <group position={center(edge,elevation)} rotation={[0,orientation(edge),0]}>
  <mesh geometry={geo} castShadow receiveShadow>
   <ArchitecturalSurfaceMaterial finish={finish} width={len} height={Math.max(topA,topB)-Math.min(bottomA,bottomB)} side={THREE.DoubleSide}/>
  </mesh>
  <RigidBody type="fixed" colliders={false}><TrimeshCollider args={[collision[0],collision[1]]}/></RigidBody>
 </group>;
}
function SideGuard({edge,elevation,glass,metalColor}:{edge:SideV47;elevation:number;glass:boolean;metalColor:string}){
 const len=mag(edge);
 const geo=useMemo(()=>sidePrism(edge,edge.topA+.015,edge.topB+.015,edge.topA+.97,edge.topB+.97,.026),[edge]);
 const collision=useMemo(()=>[new Float32Array((geo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array),new Uint32Array(geo.getIndex()!.array as Uint32Array)] as const,[geo]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 if(len<.018)return null;
 const midHeight=(edge.topA+edge.topB)/2+.97;
 // The local +Z edge runs from a to b. Rotate a thin handrail with the actual
 // slope. Old V47 panels incorrectly ran all the way down to the ground floor.
 const tilt=-Math.atan2(edge.topB-edge.topA,len);
 return <group position={center(edge,elevation)} rotation={[0,orientation(edge),0]}>
  {glass&&<mesh geometry={geo} castShadow receiveShadow>
    <meshPhysicalMaterial color="#a4d7e3" transparent opacity={.26} roughness={.13} metalness={0} side={THREE.DoubleSide} depthWrite={false}/>
  </mesh>}
  <mesh position={[0,midHeight,0]} rotation={[tilt,0,0]} castShadow>
    <boxGeometry args={[.055,.055,len]}/><meshStandardMaterial color={metalColor} metalness={.48} roughness={.35}/>
  </mesh>
  <RigidBody type="fixed" colliders={false}><TrimeshCollider args={[collision[0],collision[1]]}/></RigidBody>
 </group>;
}
/** V54: Only the missing portion of the upper landing is rebuilt. It is a
 * slab with exactly the same triangles for visual and Rapier geometry; when
 * the destination already owns a complete floor this component is absent. */
function LandingInfillV54({triangles,level}:{triangles:TriangleV24[];level:BuildingLevel}){
 const geometry=useMemo(()=>{
  const g=new THREE.BufferGeometry();
  const positions:number[]=[],uvs:number[]=[];
  const edges=new Map<string,{a:{x:number;y:number};b:{x:number;y:number};count:number}>();
  const cross=(a:{x:number;y:number},b:{x:number;y:number},c:{x:number;y:number})=>
    (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const pointKey=(p:{x:number;y:number})=>`${Math.round(p.x*1e5)}:${Math.round(p.y*1e5)}`;
  const push=(p:{x:number;y:number},y:number)=>{positions.push(p.x,y,p.y);uvs.push(p.x,p.y);};
  const face=(a:{x:number;y:number},ay:number,b:{x:number;y:number},by:number,c:{x:number;y:number},cy:number)=>{
   push(a,ay);push(b,by);push(c,cy);
  };
  for(const triangle of triangles){
   let [a,b,c]=triangle;
   if(Math.abs(cross(a,b,c))<1e-7)continue;
   if(cross(a,b,c)>0)[b,c]=[c,b];
   face(a,0,b,0,c,0);face(a,-.24,c,-.24,b,-.24);
   for(const [p,q] of [[a,b],[b,c],[c,a]]){
    const ka=pointKey(p),kb=pointKey(q),key=ka<kb?`${ka}|${kb}`:`${kb}|${ka}`;
    const prev=edges.get(key);
    if(prev)prev.count++;else edges.set(key,{a:p,b:q,count:1});
   }
  }
  for(const {a,b,count} of edges.values())if(count===1){
   face(a,0,a,-.24,b,-.24);face(a,0,b,-.24,b,0);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  g.computeVertexNormals();return g;
 },[triangles]);
 const collision=useMemo(()=>{
  const pos=geometry.getAttribute('position');
  return [new Float32Array(pos.array as Float32Array),new Uint32Array(Array.from({length:pos.count},(_,i)=>i))] as const;
 },[geometry]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 const finish=surfaceAppearanceV44('slab',level.slabFinishV44);
 const upperFloor=useMemo(()=>{
  const first=triangles[0]?.[0];
  if(!first)return undefined;
  return (level.spaces??[]).filter(s=>s.visible!==false&&s.kind!=='void'&&s.floor&&s.boundary?.length>=3)
   .map(s=>({s,dist:Math.hypot(
    s.boundary.reduce((sum,p)=>sum+p.x,0)/s.boundary.length-first.x,
    s.boundary.reduce((sum,p)=>sum+p.y,0)/s.boundary.length-first.y)}))
   .sort((a,b)=>a.dist-b.dist)[0]?.s;
 },[triangles,level.spaces]);
 const topping=useMemo(()=>{
  const g=new THREE.BufferGeometry();const coords:number[]=[],uvs:number[]=[];
  for(const tri of triangles){
   const [a,b,c]=tri;
   const cross=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
   const pts=cross>0?[a,c,b]:[a,b,c];
   for(const p of pts){coords.push(p.x,0,p.y);uvs.push(p.x,p.y);}
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.computeVertexNormals();return g;
 },[triangles]);
 useEffect(()=>()=>topping.dispose(),[topping]);
 if(!triangles.length)return null;
 return <group position={[0,level.elevation,0]} name={`linked-stair-landing-infill:${level.id}`}>
  <mesh geometry={geometry} castShadow receiveShadow>
   <meshStandardMaterial color={finish.color} roughness={finish.roughness} side={THREE.DoubleSide}/>
  </mesh>
  {upperFloor?.floor&&<mesh geometry={topping} position={[0,.035,0]} receiveShadow>
    <ArchitecturalSurfaceMaterial finish={upperFloor.floor.materialId}
      width={2*(upperFloor.floor.scale||1)} height={2*(upperFloor.floor.scale||1)}
      side={THREE.DoubleSide} tint={upperFloor.floor.color}
      surfaceFinishV27={upperFloor.floor.surfaceFinishV27} worldUV floorSurface/>
  </mesh>}
  <RigidBody type="fixed" colliders={false}>
   <TrimeshCollider args={[collision[0],collision[1]]}/>
  </RigidBody>
 </group>;
}
function SolidStep({x,y,z,heading,width,height,depth,finish}:{x:number;y:number;z:number;heading:number;width:number;height:number;depth:number;finish:string}){
 const color=colors[finish]??colors.oak;
 return <RigidBody type="fixed" colliders={false} position={[x,y,z]} rotation={[0,heading,0]}>
  <mesh castShadow receiveShadow>
   <boxGeometry args={[width,height,depth]}/>
   <meshStandardMaterial color={color} roughness={finish==='marble'?.28:.65} metalness={finish==='steel'?.72:0}/>
  </mesh>
  <CuboidCollider args={[width/2,height/2,depth/2]}/>
 </RigidBody>;
}
/** Post locations are sampled by arclength ACROSS adjacent short path edges;
 * the old component spawned two posts per tiny spline segment, which caused
 * the dense intersecting black posts in the grand-twin stair screenshot. */
function guardPostLocations(edges:SideV47[],styles:{left:string;right:string},railStyle:string){
 const groups=new Map<string,SideV47[]>();
 for(const edge of edges){
  const style=styles[edge.side];
  if(style!=='glass'&&(style!=='railing'||railStyle==='none'))continue;
  const key=`${edge.branch}:${edge.side}`;
  groups.set(key,[...(groups.get(key)??[]),edge]);
 }
 const posts:{x:number;y:number;z:number;key:string}[]=[];
 for(const [key,segments] of groups){
  const total=segments.reduce((sum,e)=>sum+mag(e),0);
  const count=Math.max(1,Math.ceil(total/.9));
  for(let index=0;index<=count;index++){
   let position=total*index/count;
   for(const edge of segments){
    const length=mag(edge);
    if(position>length+1e-8){position-=length;continue;}
    const t=Math.min(1,Math.max(0,position/Math.max(length,1e-9)));
    const foot=edge.topA+(edge.topB-edge.topA)*t;
    posts.push({x:edge.a.x+(edge.b.x-edge.a.x)*t,y:foot+.48,z:edge.a.y+(edge.b.y-edge.a.y)*t,key:`${key}:${index}`});
    break;
   }
  }
 }
 return posts;
}
export default function LinkedStairAssemblyV47({stair,elevation,sourceLevel,destinationLevel}:{stair:ArchitecturalStaircase;elevation:number;sourceLevel:BuildingLevel;destinationLevel:BuildingLevel}){
 const construction=useMemo(()=>compileStairConstructionV54(stair,sourceLevel,destinationLevel),[stair,sourceLevel,destinationLevel]);
 const assembly=construction.assembly;
 const treadFinish=stair.design?.finishes?.treadMaterial??stair.material;
 const left=stair.enclosureV47?.left??'railing';
 const right=stair.enclosureV47?.right??'railing';
 const leftFinish=stair.enclosureV47?.leftFinish??'plaster-white';
 const rightFinish=stair.enclosureV47?.rightFinish??'plaster-white';
 const railStyle=stair.design?.railing?.style??'steel';
 const metalColor=railStyle==='timber'?'#825d42':railStyle==='wrought-iron'?'#272c31':railStyle==='cable'?'#788692':'#3d4145';
 const styles={left,right};
 const posts=useMemo(()=>guardPostLocations(assembly.sideEdges,styles,railStyle),[assembly.sideEdges,left,right,railStyle]);
 if(!assembly.steps.length)return null;
 // The stair-owned enclosure terminates at the upper arrival; the remainder
 // of the second-floor corridor is NOT part of the staircase construction.
 // Invalid enclosure data must never make the entire staircase disappear.
 const wallPanels=construction.issues.length?[]:construction.wallPanels;
 return <group name={`linked-stair-assembly:${stair.id}`}>
  {assembly.steps.map(step=><SolidStep key={`step-${step.branch}-${step.index}`}
    x={step.center.x} y={elevation+step.top/2} z={step.center.y} heading={step.heading}
    width={step.width} height={Math.max(.05,step.top)} depth={step.depth} finish={treadFinish}/>)}
  {/* The destination floor is the authoritative landing surface. An extra
      stair-owned landing box with its top at elevation+rise is coplanar with
      that slab, causing z-fighting, floor flicker and doubled colliders.
      Assembly landings remain available for validation and stair-guard edges. */}
  {construction.landingInfill.length>0&&<LandingInfillV54 triangles={construction.landingInfill} level={destinationLevel}/>}
  {wallPanels.map((panel,index)=><SideSolid
   key={`conforming-wall-${panel.edge.branch}-${panel.edge.side}-${index}`}
   panel={panel} elevation={elevation}
   finish={panel.edge.side==='left'?leftFinish:rightFinish}/>)}
  {assembly.sideEdges.map((edge,index)=>{
   const style=edge.side==='left'?left:right;
   return style==='glass'||(style==='railing'&&railStyle!=='none')
    ?<SideGuard key={`guard-${edge.branch}-${edge.side}-${index}`} edge={edge} elevation={elevation} glass={style==='glass'||railStyle==='glass'} metalColor={metalColor}/>
    :null;
  })}
  {posts.map(post=><mesh key={post.key} position={[post.x,elevation+post.y,post.z]} castShadow>
   <cylinderGeometry args={[.022,.022,.91,8]}/>
   <meshStandardMaterial color={metalColor} metalness={railStyle==='timber'?.03:.65} roughness={.36}/>
  </mesh>)}
 </group>;
}
