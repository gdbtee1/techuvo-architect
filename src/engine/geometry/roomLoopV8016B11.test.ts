import {describe,it,expect} from 'vitest';
import {sanitizeRoomLoopV8016B11 as clean} from './roomLoopV8016B11';
const p=(x:number,y:number)=>({x,y});
const square=[p(0,0),p(4,0),p(4,4),p(0,4)];
describe('guarded loop sanitation',()=>{
 it('preserves a square',()=>expect(clean(square)).toEqual(square));
 it('removes exact nested retraces',()=>expect(clean([square[0],p(1,1),p(2,2),p(1,1),...square])).toEqual(square));
 it('rejects crossings',()=>expect(clean([p(0,0),p(4,4),p(0,4),p(4,0),p(5,0)])).toBeNull());
 it('rejects touching independent loops',()=>expect(clean([p(0,0),p(4,0),p(4,4),p(0,4),p(0,0),p(-2,0),p(-2,-2),p(0,-2)])).toBeNull());
 it('rejects nonfinite points',()=>expect(clean([...square,p(NaN,0)])).toBeNull());
});
