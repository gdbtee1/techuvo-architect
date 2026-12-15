import { describe,it,expect } from 'vitest';
import {secondaryVisibleOpeningsV51} from './secondaryOpeningsV51';
import type {Wall,Opening} from '../../types/architecture';
const wall:Wall={id:'w1',start:{x:0,y:0},end:{x:10,y:0},height:2.7,thickness:0.15};
const door:Opening={id:'door-a',wallId:'w1',type:'door',offset:2,width:0.95,height:2.1,sillHeight:0};
const window:Opening={id:'win-a',wallId:'w1',type:'window',offset:7,width:1.2,height:1.2,sillHeight:0.9};
describe('inactive-level door/window parity',()=>{
 it('keeps door and window fixtures on an inactive level',()=>expect(secondaryVisibleOpeningsV51(wall,[door,window]).map(o=>o.id)).toEqual(['door-a','win-a']));
 it('does not mount openings belonging to other walls',()=>expect(secondaryVisibleOpeningsV51(wall,[{...door,wallId:'other'}])).toHaveLength(0));
 it('rejects floating doors outside wall bounds',()=>expect(secondaryVisibleOpeningsV51(wall,[{...door,offset:10}])).toHaveLength(0));
 it('rejects doors above the wall and non-finite data',()=>expect(secondaryVisibleOpeningsV51(wall,[{...door,sillHeight:1},{...door,offset:NaN}])).toHaveLength(0));
 it('handles rotated walls using Euclidean run length',()=>expect(secondaryVisibleOpeningsV51({...wall,end:{x:6,y:8}},[door])).toHaveLength(1));
});
