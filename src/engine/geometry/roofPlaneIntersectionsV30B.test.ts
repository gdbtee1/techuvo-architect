import {describe,it,expect} from 'vitest';
import {solveRoofPlanesV30B, type RoofPointV30B, type RoofMassV30B} from './roofPlaneIntersectionsV30B';
const rect:RoofPointV30B[]=[{x:0,y:0},{x:12,y:0},{x:12,y:8},{x:0,y:8}];
const mass=(style:RoofMassV30B['style']='hip',o:Partial<RoofMassV30B>={}):RoofMassV30B=>({outer:rect,baseElevation:3,style,pitchDegrees:25,overhangMeters:0,...o});
const rotate=(p:RoofPointV30B,angle:number)=>({x:Math.cos(angle)*p.x-Math.sin(angle)*p.y,y:Math.sin(angle)*p.x+Math.cos(angle)*p.y});
describe('V30B explicit roof-plane intersection solver (geometry only)',()=>{
 it('hip: builds four true planar faces whose 2D area equals footprint',()=>{
   const r=solveRoofPlanesV30B(mass());expect(r.ok).toBe(true);expect(r.faces).toHaveLength(4);expect(r.area).toBeCloseTo(96,4);
   for(const face of r.faces) for(let i=0;i<face.outline.length;i++){
     const p=face.outline[i];expect(face.elevations[i]).toBeCloseTo(face.plane.a*p.x+face.plane.b*p.y+face.plane.c,7);
   }
 });
 it('gable: two sloped planes meet at a continuous ridge',()=>{
   const r=solveRoofPlanesV30B(mass('gable',{ridgeDirection:'x'}));expect(r.ok).toBe(true);expect(r.faces).toHaveLength(2);
   expect(r.area).toBeCloseTo(96,5);
   const zs=r.faces.flatMap(f=>f.elevations);expect(Math.max(...zs)).toBeGreaterThan(3.5);
 });
 it('the plan Z ridge axis maps to the planar Y axis without swapping orientation',()=>{
   const r=solveRoofPlanesV30B(mass('gable',{ridgeDirection:'y'}));expect(r.ok).toBe(true);expect(r.faces).toHaveLength(2);expect(r.area).toBeCloseTo(96,5);
 });
 it('shed and flat: plane counts and elevations',()=>{
   const shed=solveRoofPlanesV30B(mass('shed'));expect(shed.ok).toBe(true);expect(shed.faces).toHaveLength(1);
   const flat=solveRoofPlanesV30B(mass('flat'));expect(flat.ok).toBe(true);expect(flat.faces).toHaveLength(1);
   expect(flat.faces[0].elevations.every(h=>Math.abs(h-3)<1e-8)).toBe(true);
 });
 it('edits: pitched faces rise while footprint remains stable',()=>{
   const a=solveRoofPlanesV30B(mass('hip'));
   const b=solveRoofPlanesV30B(mass('hip',{pitchDegrees:40}));
   expect(a.ok&&b.ok).toBe(true);expect(a.area).toBeCloseTo(b.area,5);
   expect(Math.max(...b.faces.flatMap(f=>f.elevations))).toBeGreaterThan(Math.max(...a.faces.flatMap(f=>f.elevations)));
 });
 it('overhang rebuilds physical eaves and increases area',()=>{
   const a=solveRoofPlanesV30B(mass());const b=solveRoofPlanesV30B(mass('hip',{overhangMeters:.5}));
   expect(a.ok&&b.ok).toBe(true);expect(b.area).toBeCloseTo(13*9,3);expect(b.area).toBeGreaterThan(a.area);
 });
 it('rotated convex property works without template names',()=>{
   const r=solveRoofPlanesV30B(mass('hip',{outer:rect.map(p=>rotate(p,Math.PI/5))}));
   expect(r.ok).toBe(true);expect(r.area).toBeCloseTo(96,4);expect(r.faces).toHaveLength(4);
 });
 it('separate detached masses can be solved independently',()=>{
   const a=solveRoofPlanesV30B(mass());const b=solveRoofPlanesV30B(mass('hip',{outer:rect.map(p=>({x:p.x+50,y:p.y+3}))}));
   expect(a.ok&&b.ok).toBe(true);expect(a.area+b.area).toBeCloseTo(192,4);
 });
 it('fails closed on concave L-shaped footprint instead of inventing valleys',()=>{
   const r=solveRoofPlanesV30B(mass('hip',{outer:[{x:0,y:0},{x:8,y:0},{x:8,y:3},{x:4,y:3},{x:4,y:7},{x:0,y:7}]}));
   expect(r.ok).toBe(false);expect(r.code).toBe('CONCAVE_REQUIRES_ZONING');
 });
 it('fails closed on courtyard',()=>{
   const r=solveRoofPlanesV30B(mass('hip',{holes:[[{x:2,y:2},{x:4,y:2},{x:4,y:4},{x:2,y:4}]]}));
   expect(r.ok).toBe(false);expect(r.code).toBe('HOLE_REQUIRES_ZONING');
 });
 it('rejects self intersection and invalid controls',()=>{
   expect(solveRoofPlanesV30B(mass('hip',{outer:[{x:0,y:0},{x:4,y:4},{x:0,y:4},{x:4,y:0}]})).ok).toBe(false);
   expect(solveRoofPlanesV30B(mass('hip',{pitchDegrees:-3})).code).toBe('INVALID_SETTINGS');
   expect(solveRoofPlanesV30B(mass('hip',{overhangMeters:4})).code).toBe('INVALID_SETTINGS');
 });
});
