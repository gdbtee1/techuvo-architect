import {describe, expect, it} from 'vitest';
import {canCaptureNavigationKeyV73M,isFormFieldV73M,nextFreeLookV73M,navigationIntentV73M} from './editNavigationV73M';

describe('V73M walk and free-look input contract',()=>{
 it('keeps walking enabled in unlocked edit and normal locked walkthrough',()=>{
  expect(canCaptureNavigationKeyV73M('KeyW',{editing:true,pointerLocked:false,typing:false,shortcut:false})).toBe(true);
  expect(canCaptureNavigationKeyV73M('KeyW',{editing:false,pointerLocked:true,typing:false,shortcut:false})).toBe(true);
  expect(canCaptureNavigationKeyV73M('KeyW',{editing:false,pointerLocked:false,typing:false,shortcut:false})).toBe(false);
 });
 it('never intercepts form typing, browser shortcuts, or unrelated keys',()=>{
  expect(canCaptureNavigationKeyV73M('KeyS',{editing:true,pointerLocked:false,typing:true,shortcut:false})).toBe(false);
  expect(canCaptureNavigationKeyV73M('KeyW',{editing:true,pointerLocked:false,typing:false,shortcut:true})).toBe(false);
  expect(canCaptureNavigationKeyV73M('KeyQ',{editing:true,pointerLocked:false,typing:false,shortcut:false})).toBe(false);
  expect(isFormFieldV73M({tagName:'INPUT'} as unknown as EventTarget)).toBe(true);
  expect(isFormFieldV73M({tagName:'TEXTAREA'} as unknown as EventTarget)).toBe(true);
  expect(isFormFieldV73M({tagName:'BUTTON'} as unknown as EventTarget)).toBe(false);
 });
 it('preserves forward/strafing and sprint while a draft is active',()=>{
  expect(navigationIntentV73M(new Set(['KeyW','KeyD','ShiftLeft']),true)).toEqual({x:1,z:-1,sprint:true});
  expect(navigationIntentV73M(new Set(['KeyW','KeyD','ShiftLeft']),false)).toEqual({x:0,z:0,sprint:false});
 });
 it('rotates without pointer lock and limits pitch',()=>{
  expect(nextFreeLookV73M(0,0,100,-20)).toEqual({yaw:-.2,pitch:.04});
  expect(nextFreeLookV73M(0,1.49,0,-400).pitch).toBe(1.5);
  expect(nextFreeLookV73M(0,-1.49,0,400).pitch).toBe(-1.5);
  expect(nextFreeLookV73M(1,.5,Infinity,0)).toEqual({yaw:1,pitch:.5});
 });
});
