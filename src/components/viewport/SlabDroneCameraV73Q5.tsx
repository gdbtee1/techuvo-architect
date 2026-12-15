/** V73Q5 temporary perspective drone camera for the actual rendered construction.
 * Operates the same R3F camera; saves/restores its pose, never moves the avatar,
 * inserts no collision meshes and writes no persisted BIM state.
 */
import {useEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {captureRendererClippingV73Q6,applyRendererClippingV73Q6,restoreRendererClippingV73Q6,
 type RendererClippingSnapshotV73Q6} from '../../engine/geometry/droneRendererClippingV73Q6';
import type {FloorPlan} from '../../types/architecture';
import {slabDroneAnglesV73Q5,slabDronePositionV73Q5,slabDroneTargetV73Q5,slabDroneZoomV73Q5,
 type SlabDronePresetV73Q5} from '../../engine/geometry/slabDroneV73Q5';
export type {SlabDronePresetV73Q5};

export default function SlabDroneCameraV73Q5({plan,targetLevelId,preset,focusY,clipMinY,clipMaxY}:{
 plan:FloorPlan;targetLevelId:string;preset:SlabDronePresetV73Q5;
 focusY?:number;clipMinY?:number|null;clipMaxY?:number|null;
}){
 const {camera,gl}=useThree();
 const target=useMemo(()=>slabDroneTargetV73Q5(plan,targetLevelId),[plan,targetLevelId]);
 const focus=useRef(new THREE.Vector3(target.center.x,target.center.y,target.center.z));
 const radius=useRef(target.radius);
 const angles=useRef(slabDroneAnglesV73Q5(preset));
 const keys=useRef(new Set<string>());
 const orbitHeld=useRef(false);
 const savedPose=useRef<{position:THREE.Vector3;quaternion:THREE.Quaternion;up:THREE.Vector3}|null>(null);
 const previousClip=useRef<RendererClippingSnapshotV73Q6|null>(null);
 // Read-only global display clipping. Existing material textures are untouched;
 // the original renderer state is restored when the drone unmounts.
 useEffect(()=>{
  // Renderer clipping is external Three.js state. Capture it once for the drone
  // session, then restore the exact previous state on unmount.
  const saved=captureRendererClippingV73Q6(gl);
  previousClip.current=saved;
  return ()=>restoreRendererClippingV73Q6(gl,saved);
 },[gl]);
 useEffect(()=>{
  // Isolate Three.js renderer writes from hook-owned React values.
  applyRendererClippingV73Q6(gl,clipMinY,clipMaxY);
 },[gl,clipMinY,clipMaxY]);
 useEffect(()=>{if(typeof focusY==='number'&&Number.isFinite(focusY))focus.current.y=focusY;},[focusY]);

 // The old walking camera is restored when this view closes or returns to Plan.
 useEffect(()=>{
  savedPose.current={position:camera.position.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone()};
  const pressedKeys=keys.current;
  return ()=>{
   const saved=savedPose.current;
   if(saved){camera.position.copy(saved.position);camera.quaternion.copy(saved.quaternion);camera.up.copy(saved.up);
    camera.updateMatrixWorld();camera.updateProjectionMatrix();}
   pressedKeys.clear();orbitHeld.current=false;
  };
 },[camera]);
 useEffect(()=>{angles.current=slabDroneAnglesV73Q5(preset);},[preset]);
 useEffect(()=>{
  const element=gl.domElement;
  const pressed=keys.current;
  function typing(event:KeyboardEvent){
   const el=event.target as HTMLElement|null;
   return Boolean(el?.closest('input, textarea, select, [contenteditable="true"]'));
  }
  function onDown(event:KeyboardEvent){
   if(event.metaKey||event.ctrlKey||event.altKey||typing(event))return;
   if(!['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(event.code))return;
   event.preventDefault();pressed.add(event.code);
  }
  function onUp(event:KeyboardEvent){pressed.delete(event.code);}
  function rightDown(event:PointerEvent){
   if(event.button!==2||event.target!==element)return;
   event.preventDefault();orbitHeld.current=true;
  }
  function mouseMove(event:MouseEvent){
   if(!orbitHeld.current)return;
   angles.current.azimuth-=event.movementX*.004;
   angles.current.inclination=Math.max(-Math.PI/2+.02,
    Math.min(Math.PI/2-.02,angles.current.inclination+event.movementY*.004));
  }
  function rightUp(event:PointerEvent){if(event.button===2)orbitHeld.current=false;}
  function contextMenu(event:MouseEvent){if(event.target===element)event.preventDefault();}
  function wheel(event:WheelEvent){
   event.preventDefault();radius.current=slabDroneZoomV73Q5(radius.current,event.deltaY);
  }
  function resetInput(){pressed.clear();orbitHeld.current=false;}
  window.addEventListener('keydown',onDown,true);window.addEventListener('keyup',onUp,true);
  document.addEventListener('pointerdown',rightDown,true);
  document.addEventListener('pointerup',rightUp,true);
  document.addEventListener('mousemove',mouseMove,true);
  element.addEventListener('wheel',wheel,{passive:false,capture:true});
  element.addEventListener('contextmenu',contextMenu);
  window.addEventListener('blur',resetInput);
  return ()=>{
   window.removeEventListener('keydown',onDown,true);window.removeEventListener('keyup',onUp,true);
   document.removeEventListener('pointerdown',rightDown,true);
   document.removeEventListener('pointerup',rightUp,true);
   document.removeEventListener('mousemove',mouseMove,true);
   element.removeEventListener('wheel',wheel,true);
   element.removeEventListener('contextmenu',contextMenu);
   window.removeEventListener('blur',resetInput);
   resetInput();
  };
 },[gl]);
 useFrame((_,dt)=>{
  const speed=Math.min(dt,.06)*(keys.current.has('ShiftLeft')||keys.current.has('ShiftRight')?12:5);
  const horizontalForward=new THREE.Vector3(-Math.sin(angles.current.azimuth),0,-Math.cos(angles.current.azimuth));
  const horizontalRight=new THREE.Vector3(-horizontalForward.z,0,horizontalForward.x);
  const f=Number(keys.current.has('KeyW'))-Number(keys.current.has('KeyS'));
  const r=Number(keys.current.has('KeyD'))-Number(keys.current.has('KeyA'));
  const v=Number(keys.current.has('KeyE'))-Number(keys.current.has('KeyQ'));
  const motion=horizontalForward.multiplyScalar(f).addScaledVector(horizontalRight,r);
  if(motion.lengthSq()>1)motion.normalize();
  focus.current.addScaledVector(motion,speed);
  focus.current.y+=v*speed;
  const position=slabDronePositionV73Q5({x:focus.current.x,y:focus.current.y,z:focus.current.z},
   radius.current,angles.current);
  camera.position.set(position.x,position.y,position.z);
  const nearlyVertical=Math.abs(angles.current.inclination)>Math.PI/2-.08;
  camera.up.set(0,nearlyVertical?0:1,nearlyVertical?(angles.current.inclination>0?-1:1):0);
  camera.lookAt(focus.current);camera.updateMatrixWorld();
 });
 return null;
}
