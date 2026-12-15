/** V80.3: in-scene, transaction-safe editing of authored rectangular exterior platforms.
 * Pointer movement previews a ghost only; no architectural store mutation until pointer release.
 * 3D editing is disabled in Explore and all helpers are hidden from render captures.
 */
import {useEffect,useMemo,useRef,useState} from 'react';
import {useThree, type ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import {getPlatformSizeV76, type OutdoorPlatformV76} from '../../engine/exterior/outdoorPlatformsV76';
import {proposeDirectPlatformV803,hasPlatformGeometryChangedV803,
  type ExteriorHandleV803,type LotBoundsV803} from '../../engine/exterior/directPlatformV803';
import {useArchitectStore} from '../../store/useArchitectStore';

/** React Three Fiber exposes a synthetic capture target on ThreeEvent.target.
 * Its public type can be EventTarget|null, which does not expose the R3F capture API.
 * Validate the method shape instead of pretending it is a DOM Element.
 */
type PointerCaptureTargetV803={
  setPointerCapture:(pointerId:number)=>void;
  hasPointerCapture:(pointerId:number)=>boolean;
  releasePointerCapture:(pointerId:number)=>void;
};
function pointerCaptureTargetV803(event:ThreeEvent<PointerEvent>):PointerCaptureTargetV803|null{
  const candidate=event.target as unknown as Partial<PointerCaptureTargetV803>|null;
  if(!candidate||typeof candidate.setPointerCapture!=='function'||
     typeof candidate.hasPointerCapture!=='function'||
     typeof candidate.releasePointerCapture!=='function')return null;
  return candidate as PointerCaptureTargetV803;
}
type DragSession={handle:ExteriorHandleV803;start:THREE.Vector3;
  original:OutdoorPlatformV76;candidate:OutdoorPlatformV76|null;reason:string;
  captureTarget:PointerCaptureTargetV803;pointerId:number};
const PLANE=new THREE.Plane(new THREE.Vector3(0,1,0),0);
const color='#00c7d6';
function notify(message:string){
  window.dispatchEvent(new CustomEvent('techuvo:v803:platform-status',{detail:{message}}));
}
function lockOrbit(active:boolean){
  window.dispatchEvent(new CustomEvent('techuvo:v803:platform-drag',{detail:{active}}));
}
export default function DirectExteriorHandlesV803({platform,lot}:{platform:OutdoorPlatformV76;lot:LotBoundsV803}){
  const update=useArchitectStore(s=>s.updateOutdoorPlatformV76);
  const {gl}=useThree();
  const [preview,setPreview]=useState<OutdoorPlatformV76|null>(null);
  const [invalid,setInvalid]=useState(false);
  const drag=useRef<DragSession|null>(null);
  const [active,setActive]=useState(false);
  const geometry=preview??platform;
  const {x,z,width,depth}=getPlatformSizeV76(geometry);
  const y=geometry.elevation+(geometry.thickness??.11)+0.25;
  const corners=useMemo(()=>([
    {id:'min-min',px:x-width/2,pz:z-depth/2},
    {id:'min-max',px:x-width/2,pz:z+depth/2},
    {id:'max-min',px:x+width/2,pz:z-depth/2},
    {id:'max-max',px:x+width/2,pz:z+depth/2},
  ] as const),[x,z,width,depth]);
  const finish=()=>{
    const session=drag.current;
    drag.current=null;
    // Clear the synthetic capture on completion, Esc or cancellation.
    // Capture can already be lost when the browser cancels the pointer.
    if(session){
      try{
        if(session.captureTarget.hasPointerCapture(session.pointerId))
          session.captureTarget.releasePointerCapture(session.pointerId);
      }catch{/* Capture was already released by the event layer. */}
    }
    setPreview(null);setInvalid(false);setActive(false);
    gl.domElement.style.cursor='';lockOrbit(false);
  };
  useEffect(()=>{
    const cancel=(e:KeyboardEvent)=>{if(e.key==='Escape'&&drag.current){finish();notify('Direct edit canceled; building unchanged.');}};
    window.addEventListener('keydown',cancel);
    return ()=>{window.removeEventListener('keydown',cancel);lockOrbit(false);};
  },[gl]);
  function atSurface(event:ThreeEvent<PointerEvent>,height:number):THREE.Vector3|null{
    const p=PLANE.clone();p.constant=-height;
    return event.ray.intersectPlane(p,new THREE.Vector3());
  }
  function start(event:ThreeEvent<PointerEvent>,handle:ExteriorHandleV803){
    if(event.button!==0||drag.current)return;
    const origin=atSurface(event,platform.elevation);
    if(!origin)return;
    const target=pointerCaptureTargetV803(event);
    if(!target){notify('Drag unavailable: pointer capture is not supported by the active 3D event layer.');return;}
    event.stopPropagation();
    try{target.setPointerCapture(event.pointerId);}
    catch{notify('Drag unavailable: pointer capture could not start.');return;}
    drag.current={handle,start:origin,original:platform,candidate:platform,reason:'',
      captureTarget:target,pointerId:event.pointerId};
    setActive(true);lockOrbit(true);gl.domElement.style.cursor='grabbing';
    notify('Dragging preview — release to save, Esc to cancel.');
  }
  function move(event:ThreeEvent<PointerEvent>){
    const state=drag.current;
    if(!state)return;
    event.stopPropagation();
    const hit=atSurface(event,state.original.elevation);
    if(!hit)return;
    const proposed=proposeDirectPlatformV803(state.original,state.handle,
      hit.x-state.start.x,hit.z-state.start.z,lot);
    state.candidate=proposed.platform;state.reason=proposed.reason;
    setPreview(proposed.platform);setInvalid(!proposed.platform);
  }
  function end(event:ThreeEvent<PointerEvent>){
    const state=drag.current;
    if(!state)return;
    event.stopPropagation();
    const candidate=state.candidate;
    const changed=Boolean(candidate&&hasPlatformGeometryChangedV803(state.original,candidate));
    // All committed edits go through the existing store action, retaining single-step Undo/Redo.
    const ok=changed&&candidate?update(state.original.id,getPlatformSizeV76(candidate)):true;
    const message=!candidate?`Not saved: ${state.reason||'Invalid position.'}`:
      !ok?'Edit rejected by the construction store.':changed?'Platform updated. Undo is available.':'No geometry change.';
    finish();notify(message);
  }
  function handleMesh(id:ExteriorHandleV803,px:number,pz:number,radius:number){
    return <mesh key={id} position={[px,y,pz]} name={`v803-platform-handle:${id}`}
      onPointerDown={(e:ThreeEvent<PointerEvent>)=>start(e,id)} onPointerMove={move} onPointerUp={end}
      onPointerCancel={()=>{if(drag.current){finish();notify('Direct edit canceled; building unchanged.');}}}
      onLostPointerCapture={()=>{if(drag.current){finish();notify('Direct edit canceled; pointer capture lost.');}}}
      onPointerOver={()=>{if(!active)gl.domElement.style.cursor='grab';}}
      onPointerOut={()=>{if(!active)gl.domElement.style.cursor='';}}>
      <sphereGeometry args={[radius,10,8]}/>
      <meshBasicMaterial color={invalid?'#d95036':color} depthTest={false}/>
    </mesh>;
  }
  return <group name="techuvo:v803:direct-platform-handles" userData={{techuvoHideFromCapture:true}}>
    {active&&preview&&<mesh position={[x,preview.elevation+(preview.thickness??.11)/2,z]}>
      <boxGeometry args={[width,preview.thickness??.11,depth]}/>
      <meshBasicMaterial color={color} opacity={.3} transparent depthWrite={false} depthTest={false}/>
    </mesh>}
    {active&&invalid&&<mesh position={[x,y,z]}>
      <boxGeometry args={[width,.02,depth]}/>
      <meshBasicMaterial color="#d95036" opacity={.17} transparent depthWrite={false}/>
    </mesh>}
    {handleMesh('move',x,z,.22)}
    {corners.map(c=>handleMesh(c.id,c.px,c.pz,.16))}
  </group>;
}
