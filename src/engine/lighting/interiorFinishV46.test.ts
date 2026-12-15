import {describe,it,expect} from 'vitest';
import {decorativeDetailRepeatV46,normalReliefFactorV46,sunShadowFrustumV46} from './interiorFinishV46';
const rect=(x:number,z:number,w:number,h:number)=>[
 {start:{x,y:z},end:{x:x+w,y:z}},
 {start:{x:x+w,y:z},end:{x:x+w,y:z+h}},
 {start:{x:x+w,y:z+h},end:{x,y:z+h}},
 {start:{x,y:z+h},end:{x,y:z}}
];
describe('V46 decor textures',()=>{
 it('reduces scale only for configured decorative patterns',()=>{
   expect(decorativeDetailRepeatV46('concrete')).toBeGreaterThan(1.5);
   expect(decorativeDetailRepeatV46('library:polyhaven:wallpaper_pattern')).toBe(1.8);
   expect(decorativeDetailRepeatV46('library:polyhaven:brick_floor_003')).toBe(1.35);
   expect(decorativeDetailRepeatV46('oak-natural')).toBe(1);
   expect(decorativeDetailRepeatV46('brick-red')).toBe(1);
   expect(normalReliefFactorV46('concrete')).toBeLessThan(1);
 });
});
describe('V46 sun bounds',()=>{
 it('centers shadow area on a building far from the world origin',()=>{
   const rig=sunShadowFrustumV46({walls:rect(200,-150,25,18)});
   expect(rig.centerX).toBeCloseTo(212.5);expect(rig.centerZ).toBeCloseTo(-141);
   expect(rig.extent).toBeGreaterThan(25);expect(rig.wallCount).toBe(4);
 });
 it('includes upper story and wings in the same shadow camera',()=>{
   const rig=sunShadowFrustumV46({levels:[
    {walls:rect(-30,-10,70,30),elevation:0,height:2.7},
    {walls:rect(-8,0,20,15),elevation:3,height:3.2}
   ]});
   expect(rig.centerY).toBeCloseTo(3.1);expect(rig.extent).toBeGreaterThan(40);
 });
 it('produces finite fallbacks for blank and invalid plans',()=>{
   const rig=sunShadowFrustumV46({walls:[{start:{x:NaN,y:0},end:{x:Infinity,y:10}}]});
   expect(Number.isFinite(rig.extent)).toBe(true);expect(rig.extent).toBeGreaterThan(0);
 });
 it('expands for distant wings rather than silently clipping shadow casters',()=>{
   const small=sunShadowFrustumV46({walls:rect(0,0,10,10)});
   const large=sunShadowFrustumV46({walls:rect(-100,-50,200,100)});
   expect(large.extent).toBeGreaterThan(small.extent);
 });
});
