import {describe,it,expect} from 'vitest';
import {applyWallFaceFinishV73O,previewWallPaintV73O} from './roomWallFinishesV73O';
import type {Wall} from '../../types/architecture';
function w(id:string,sx:number,sy:number,ex:number,ey:number):Wall{return {id,start:{x:sx,y:sy},end:{x:ex,y:ey},thickness:0.2,height:3,materialId:'plaster-white'};}
const walls=[
 w('bottomLeft',0,0,4,0),w('bottomRight',4,0,8,0),w('right',8,0,8,5),
 w('topRight',8,5,4,5),w('topLeft',4,5,0,5),w('left',0,5,0,0),
 w('partition',4,0,4,5)
];
describe('V73O independent wall face finishes',()=>{
 it('recolors all segments facing left room but not right room side of partition',()=>{
  const p=previewWallPaintV73O(walls,'bottomLeft','positive');
  expect(p.scope).toBe('room');
  const next=applyWallFaceFinishV73O(walls,'bottomLeft','positive','oak-panel');
  expect(next.walls.find(w=>w.id==='bottomLeft')?.faceFinishesV73O?.positive).toBe('oak-panel');
  const partition=next.walls.find(w=>w.id==='partition');
  expect(partition?.faceFinishesV73O?.positive).toBe('oak-panel');
  expect(partition?.faceFinishesV73O?.negative).toBeUndefined();
  expect(next.walls.find(w=>w.id==='right')?.faceFinishesV73O).toBeUndefined();
 });
 it('paints exterior side only and does not modify room-facing side',()=>{
  const painted=applyWallFaceFinishV73O(walls,'bottomLeft','negative','brick-red');
  expect(painted.preview.scope).toBe('exterior');
  expect(painted.walls.find(w=>w.id==='bottomRight')?.faceFinishesV73O?.negative).toBe('brick-red');
  expect(painted.walls.find(w=>w.id==='bottomRight')?.faceFinishesV73O?.positive).toBeUndefined();
  expect(painted.walls.find(w=>w.id==='partition')?.faceFinishesV73O).toBeUndefined();
 });
 it('does not silently recolor ambiguous/open wall faces',()=>{
  const lone=[w('solo',0,0,2,0)];
  const painted=applyWallFaceFinishV73O(lone,'solo','positive','walnut-panel');
  expect(painted.preview.scope).toBe('face');
  expect(painted.walls[0].faceFinishesV73O?.positive).toBe('walnut-panel');
  expect(painted.walls[0].faceFinishesV73O?.negative).toBeUndefined();
 });
 it('does not mutate inputs; exterior and interior edits coexist',()=>{
  const before=JSON.stringify(walls);
  const a=applyWallFaceFinishV73O(walls,'bottomLeft','negative','brick-red');
  const b=applyWallFaceFinishV73O(a.walls,'bottomLeft','positive','oak-panel');
  expect(b.walls.find(w=>w.id==='bottomLeft')?.faceFinishesV73O).toEqual({negative:'brick-red',positive:'oak-panel'});
  expect(JSON.stringify(walls)).toBe(before);
 });
});
