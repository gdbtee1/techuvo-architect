import {describe,it,expect} from 'vitest';
import type {Wall,Opening,WallSculptCutV73Q7} from '../../types/architecture';
import {makeWallRectangleV73Q7,makeWallArchV73Q7,reviewWallSculptV73Q7,snapWallPointV73Q7,clockwiseWallHoleV73Q7} from './wallSculptV73Q7';
const wall:Wall={id:'w',start:{x:0,y:0},end:{x:5,y:0},height:3,thickness:0.2};
const rect=makeWallRectangleV73Q7({x:1,y:.5},{x:2.5,y:2.4});
const cut:WallSculptCutV73Q7={id:'a',kind:'rectangle',points:rect};
const window:Opening={id:'window',type:'window',wallId:'w',offset:3.5,width:.8,height:1,sillHeight:1};
describe('V73Q7 wall carving',()=>{
  it('makes deterministic centimeter-safe rectangles',()=>{
    expect(snapWallPointV73Q7({x:1.126,y:-.074})).toEqual({x:1.15,y:-.05});
    expect(rect).toHaveLength(4);
    expect(reviewWallSculptV73Q7(wall,[],[],cut).valid).toBe(true);
  });
  it('rejects cuts that touch the load-bearing envelope edges',()=>{
    expect(reviewWallSculptV73Q7(wall,[],[],{points:makeWallRectangleV73Q7({x:0,y:.5},{x:2,y:2})}).valid).toBe(false);
  });
  it('normalizes clockwise and counterclockwise cut polygons identically',()=>{
    expect(clockwiseWallHoleV73Q7(rect)).toEqual(clockwiseWallHoleV73Q7([...rect].reverse()));
    expect(reviewWallSculptV73Q7(wall,[],[],{points:[...rect].reverse()}).valid).toBe(true);
  });
  it('rejects a self-crossing star cut regardless of apparent convex turns',()=>{
    const star=[{x:2.5,y:2.6},{x:1.62,y:.5},{x:3.3,y:1.95},{x:1.7,y:1.95},{x:3.38,y:.5}];
    expect(reviewWallSculptV73Q7(wall,[],[],{points:star}).valid).toBe(false);
  });
  it('generates a valid convex arched opening',()=>{
    const arch=makeWallArchV73Q7({x:1,y:.5},{x:2.5,y:2.4});
    expect(reviewWallSculptV73Q7(wall,[],[],{points:arch}).valid).toBe(true);
  });
  it('rejects door/window overlap and custom cut overlap',()=>{
    expect(reviewWallSculptV73Q7(wall,[window],[],{points:makeWallRectangleV73Q7({x:3.2,y:.7},{x:4.1,y:2.5})}).valid).toBe(false);
    expect(reviewWallSculptV73Q7(wall,[],[cut],{points:rect}).valid).toBe(false);
  });
  it('preserves separate interior and exterior finishes and allows undo-friendly cut objects',()=>{
    const painted:Wall={...wall,faceFinishesV73O:{positive:'oak-panel',negative:'brick-red'},sculptCutsV73Q7:[cut]};
    expect(painted.faceFinishesV73O?.negative).toBe('brick-red');
    expect(painted.sculptCutsV73Q7?.[0].id).toBe('a');
  });
  it('rejects curved walls and concave or degenerate polygons',()=>{
    expect(reviewWallSculptV73Q7({...wall,curveControl:{x:2,y:1}},[],[],{points:rect}).valid).toBe(false);
    expect(reviewWallSculptV73Q7(wall,[],[],{points:[{x:1,y:1},{x:3,y:1},{x:2,y:1.4},{x:3,y:2},{x:1,y:2}]}).valid).toBe(false);
  });
});
