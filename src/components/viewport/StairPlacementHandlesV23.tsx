// TECHUVO_STAIR_3D_MOVE_HANDLES_V23
// Layout mode only. Drag preview is non-destructive; release commits only
// after the placement solver validates floor/landing/wall clearances.
import {useMemo,useRef,useState} from "react";
import * as THREE from "three";
import type {ThreeEvent} from "@react-three/fiber";
import {Html} from "@react-three/drei";
import type {FloorPlan, ArchitecturalStaircase} from "../../types/architecture";
import {reviewStairPositionV23,type P23} from "../../engine/geometry/stairPlacementV23";
import {commitStairPlacementV23} from "../../store/commitStairPlacementV23";
import {useArchitectStore} from "../../store/useArchitectStore";

function StairMoveHandle({plan,stair,elevation}:{plan:FloorPlan;stair:ArchitecturalStaircase;elevation:number}){
 const [preview,setPreview]=useState<P23|null>(null);
 const [hover,setHover]=useState(false);
 const start=useRef<{hit:THREE.Vector3;position:P23}|null>(null);
 const plane=useMemo(()=>new THREE.Plane(new THREE.Vector3(0,1,0),-elevation),[elevation]);
 const result=preview?reviewStairPositionV23(plan,stair.id,preview):null;
 const move=(e:ThreeEvent<PointerEvent>)=>{
   if(!start.current)return;
   e.stopPropagation();
   const hit=e.ray.intersectPlane(plane,new THREE.Vector3());
   if(!hit)return;
   const base=start.current;
   const snap=(v:number)=>Math.round(v*10)/10;
   setPreview({x:snap(base.position.x+hit.x-base.hit.x),y:snap(base.position.y+hit.z-base.hit.z)});
 };
 const release=(e:ThreeEvent<PointerEvent>,commit:boolean)=>{
   if(!start.current)return;
   e.stopPropagation();
   if(commit&&preview&&result?.ok)commitStairPlacementV23(stair.id,preview);
   start.current=null;setPreview(null);
   try{(e.target as unknown as {releasePointerCapture?:(id:number)=>void}).releasePointerCapture?.(e.pointerId);}catch{/* pointer capture may already be lost */}
 };
 return <group>
   <mesh position={[stair.position.x,elevation+0.15,stair.position.y]}
     onPointerOver={e=>{e.stopPropagation();setHover(true);}}
     onPointerOut={()=>{if(!start.current)setHover(false);}}
     onPointerDown={e=>{
       e.stopPropagation();
       const hit=e.ray.intersectPlane(plane,new THREE.Vector3());
       if(!hit)return;
       start.current={hit:hit.clone(),position:{...stair.position}};
       setPreview({...stair.position});
       (e.target as unknown as {setPointerCapture?:(id:number)=>void}).setPointerCapture?.(e.pointerId);
     }}
     onPointerMove={move}
     onPointerUp={e=>release(e,true)}
     onPointerCancel={e=>release(e,false)}>
     <sphereGeometry args={[0.24,16,12]}/>
     <meshStandardMaterial color="#00d2e0" emissive="#168b94" emissiveIntensity={hover?0.5:0.15} transparent opacity={hover?0.95:0.65} depthTest={false}/>
   </mesh>
   {preview&&<group position={[preview.x,elevation+0.06,preview.y]} rotation={[0,-THREE.MathUtils.degToRad(stair.rotation),0]}>
     <mesh>
       <boxGeometry args={[stair.width,0.05,stair.length]}/>
       <meshBasicMaterial color={result?.ok?"#00d2e0":"#e05b63"} transparent opacity={0.38} depthWrite={false}/>
     </mesh>
     <Html center position={[0,1.15,0]} style={{pointerEvents:'none',width:230,padding:'8px 10px',background:'#132b31',color:'#fff',fontSize:12,fontFamily:'sans-serif',borderRadius:0}}>
       {result?.ok?'Release to relocate staircase':(result?.reasons[0]??'Invalid placement')}
     </Html>
   </group>}
 </group>;
}
export default function StairPlacementHandlesV23({plan,enabled}:{plan:FloorPlan;enabled:boolean}){
 const activeTool=useArchitectStore(s=>s.activeTool);
 if(!enabled||(activeTool!=='select'&&activeTool!=='staircase'))return null;
 return <group>{(plan.levels??[]).filter(level=>level.id===plan.activeLevelId).flatMap(level=>(level.staircases??[]).filter(stair=>stair.visible!==false).map(stair=><StairMoveHandle key={stair.id} stair={stair} elevation={level.elevation} plan={plan}/>))}</group>;
}
