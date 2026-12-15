/** V80.4: direct 3D endpoint handles for a selected straight wall.
 * Drag is an unsaved preview; release calls the existing validated updateWall store action.
 * No wall meshes, colliders or room geometries are independently mutated.
 */
import {useEffect,useRef,useState} from 'react';
import {Line} from '@react-three/drei';
import {useThree,type ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import {useArchitectStore} from '../../store/useArchitectStore';
import type {Wall,Opening} from '../../types/architecture';
import {proposeWallEndpointV804,sameWallGeometryV804,
  type PointV804,type WallEndpointV804,type EndpointResultV804} from '../../engine/geometry/directWallEndpointV804';

type CaptureTarget={setPointerCapture:(id:number)=>void;hasPointerCapture:(id:number)=>boolean;releasePointerCapture:(id:number)=>void};
function getCaptureTarget(event:ThreeEvent<PointerEvent>):CaptureTarget|null{
  const target=event.target as unknown as Partial<CaptureTarget>|null;
  return target&&typeof target.setPointerCapture==='function'&&
    typeof target.hasPointerCapture==='function'&&typeof target.releasePointerCapture==='function'
    ?target as CaptureTarget:null;
}
type Session={which:WallEndpointV804;origin:Wall;candidate:EndpointResultV804|null;
  capture:CaptureTarget;pointerId:number};
const rise=1.35;
function notify(message:string){window.dispatchEvent(new CustomEvent('techuvo:v804:wall-status',{detail:{message}}));}
function lockOrbit(active:boolean){window.dispatchEvent(new CustomEvent('techuvo:v804:wall-drag',{detail:{active}}));}
export default function DirectWallHandlesV804({wall,allWalls,openings,elevation}:{
  wall:Wall;allWalls:readonly Wall[];openings:readonly Opening[];elevation:number;
}){
  const updateWall=useArchitectStore(s=>s.updateWall);
  const {gl}=useThree();
  const [preview,setPreview]=useState<Partial<Record<WallEndpointV804,PointV804>>>({});
  const [invalid,setInvalid]=useState(false);
  const drag=useRef<Session|null>(null);
  const lineWall={...wall,start:preview.start??wall.start,end:preview.end??wall.end};
  const height=elevation+rise;
  function surface(event:ThreeEvent<PointerEvent>):PointV804|null{
    const hit=event.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-height),new THREE.Vector3());
    return hit?{x:hit.x,y:hit.z}:null;
  }
  function finish(){
    const session=drag.current;
    drag.current=null;
    if(session){try{if(session.capture.hasPointerCapture(session.pointerId))
      session.capture.releasePointerCapture(session.pointerId);}catch{/* browser already canceled pointer */}}
    setPreview({});setInvalid(false);gl.domElement.style.cursor='';lockOrbit(false);
  }
  useEffect(()=>{
    const cancel=(e:KeyboardEvent)=>{if(e.key==='Escape'&&drag.current){finish();notify('Wall drag canceled.');}};
    window.addEventListener('keydown',cancel);
    return ()=>{window.removeEventListener('keydown',cancel);lockOrbit(false);};
  },[gl]);
  function start(event:ThreeEvent<PointerEvent>,which:WallEndpointV804){
    if(event.button!==0||drag.current)return;
    const capture=getCaptureTarget(event);
    if(!capture){notify('3D drag unavailable; use endpoint handles in the floor plan.');return;}
    event.stopPropagation();
    try{capture.setPointerCapture(event.pointerId);}catch{notify('Pointer capture unavailable.');return;}
    drag.current={which,origin:wall,candidate:null,capture,pointerId:event.pointerId};
    lockOrbit(true);gl.domElement.style.cursor='grabbing';
    notify('Drag the cyan endpoint; release to validate. Escape cancels.');
  }
  function move(event:ThreeEvent<PointerEvent>){
    const session=drag.current;
    if(!session)return;
    event.stopPropagation();
    const point=surface(event);
    if(!point)return;
    const candidate=proposeWallEndpointV804(session.origin,session.which,point,allWalls,openings);
    session.candidate=candidate;
    setInvalid(!candidate.ok);
    setPreview(candidate.ok?{[session.which]:candidate.point}:{});
  }
  function end(event:ThreeEvent<PointerEvent>){
    const session=drag.current;
    if(!session)return;
    event.stopPropagation();
    const candidate=session.candidate;
    if(!candidate){finish();notify('Wall unchanged.');return;}
    if(!candidate.ok){finish();notify('Wall edit rejected: '+candidate.reason);return;}
    const current=useArchitectStore.getState().plan.walls.find(w=>w.id===session.origin.id);
    if(!current||!sameWallGeometryV804(current,session.origin)){
      finish();notify('Wall changed elsewhere during the drag. Try again.');return;
    }
    const before=current[session.which];
    if(Math.hypot(before.x-candidate.point.x,before.y-candidate.point.y)<0.00001){
      finish();notify('Wall unchanged.');return;
    }
    updateWall(current.id,{[session.which]:candidate.point});
    const applied=useArchitectStore.getState().plan.walls.find(w=>w.id===current.id);
    const accepted=Boolean(applied&&Math.hypot(applied[session.which].x-candidate.point.x,
      applied[session.which].y-candidate.point.y)<0.002);
    finish();
    notify(accepted?'Wall updated; adjoining endpoints and rooms use the existing construction engine. Undo is available.':
      'Edit rejected by building-integrity validation. No wall change saved.');
  }
  function handle(which:WallEndpointV804){
    const pt=lineWall[which];
    return <mesh key={which} position={[pt.x,height,pt.y]} name={`v804-wall-handle:${wall.id}:${which}`}
      onPointerDown={e=>start(e,which)} onPointerMove={move} onPointerUp={end}
      onPointerCancel={()=>{if(drag.current){finish();notify('Wall edit canceled.');}}}
      onLostPointerCapture={()=>{if(drag.current){finish();notify('Wall drag canceled after losing pointer capture.');}}}
      onPointerOver={e=>{e.stopPropagation();if(!drag.current)gl.domElement.style.cursor='grab';}}
      onPointerOut={()=>{if(!drag.current)gl.domElement.style.cursor='';}}>
      <sphereGeometry args={[0.20,12,10]}/>
      <meshBasicMaterial color={invalid?'#e56b55':'#00d2e0'} depthTest={false}/>
    </mesh>;
  }
  return <group name={`v804-direct-wall:${wall.id}`}>
    <Line points={[[lineWall.start.x,height,lineWall.start.y],[lineWall.end.x,height,lineWall.end.y]]}
      color={invalid?'#e56b55':'#00d2e0'} lineWidth={3} depthTest={false}/>
    {handle('start')}{handle('end')}
  </group>;
}
