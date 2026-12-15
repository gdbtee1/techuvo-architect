import {describe,expect,it} from 'vitest';
import {buildInternalWingRoofV41,wingIdV41} from './roofInternalWingsV41';
import {offsetRoofContourV30F} from './roofEaveAssemblyV30F';
import {solveConnectedRoofZonesV30C,type RoofZoneInputV30C} from './roofZoneGraphV30C';

type Vertex=[number,number];
const shapes:Record<string,Vertex[]>={
  rectangle:[[0,0],[8,0],[8,6],[0,6]],
  L:[[0,0],[12,0],[12,4],[4,4],[4,11],[0,11]],
  T:[[0,0],[12,0],[12,3],[8,3],[8,11],[4,11],[4,3],[0,3]],
  U:[[0,0],[14,0],[14,3],[4,3],[4,9],[14,9],[14,12],[0,12]],
  H:[[0,0],[14,0],[14,4],[11,4],[11,8],[14,8],[14,12],[0,12],[0,8],[3,8],[3,4],[0,4]],
};
const rotate=(points:Vertex[],angle:number)=>points.map(([x,y])=>({
  x:+(x*Math.cos(angle)-y*Math.sin(angle)).toFixed(5),
  y:+(x*Math.sin(angle)+y*Math.cos(angle)).toFixed(5),
}));
const input=(points:{x:number;y:number}[],style:RoofZoneInputV30C['style'],pitch=23):RoofZoneInputV30C=>({
  outer:points,style,pitchDegrees:pitch,baseElevation:3.3,overhangMeters:.65,ridgeDirection:'auto',
});
const integrity=(roof:ReturnType<typeof buildInternalWingRoofV41>)=>{
  if(!roof.shell.ok)return;
  const geo=roof.shell.shell!;
  expect(geo.positions.length%9).toBe(0);
  expect(geo.positions.length).toBeGreaterThan(0);
  expect(geo.positions.every(Number.isFinite)).toBe(true);
  expect(geo.normals.length).toBe(geo.positions.length);
  expect(roof.diagnostics.joiningSeamGaps).toBe(0);
  expect(roof.diagnostics.joiningSteps).toBe(0);
};

describe('V41 internal-wing roof construction, not merely material patches',()=>{
  it('joins geometry for rectangular, L, T, U and H wings across four rotations for Gable, Hip, and Flat',()=>{
    let accepted=0;
    for(const [name,shape] of Object.entries(shapes))
      for(const angle of [0,Math.PI/12,Math.PI/6,Math.PI/4])
        for(const style of ['gable','hip','flat'] as const){
          const r=buildInternalWingRoofV41(input(rotate(shape,angle),style),{scope:name,autoFitWings:true});
          expect(r.shell.ok,`${name}, ${angle}rad, ${style}: ${r.diagnostics.issueCodes.join(',')}`).toBe(true);
          integrity(r);accepted++;
        }
    expect(accepted).toBe(60);
  });
  it('rejects unsupported discontinuous independent Shed wing seams rather than falsely claiming a completed roof',()=>{
    let accepted=0,rejected=0;
    for(const [name,shape] of Object.entries(shapes))
      for(const angle of [0,Math.PI/12,Math.PI/6,Math.PI/4]){
        const r=buildInternalWingRoofV41(input(rotate(shape,angle),'shed',18),{scope:name,autoFitWings:true});
        if(r.shell.ok){integrity(r);accepted++;}
        else{expect(r.diagnostics.issueCodes.some(x=>x.includes('UNCONNECTED_WING_SEAMS')||x.includes('SHED_WING_HIGH_WALL'))).toBe(true);rejected++;}
      }
    expect(accepted+rejected).toBe(20);
    expect(rejected).toBeGreaterThan(0);
  });
  it('preserves the UI wing ID when the customer rotates an existing building',()=>{
    const original=input(rotate(shapes.L,Math.PI/6),'gable');
    const eave=offsetRoofContourV30F(original.outer,original.overhangMeters);
    expect(eave.ok).toBe(true);
    const zones=solveConnectedRoofZonesV30C({...original,outer:eave.eaveContour,overhangMeters:0});
    expect(zones.ok).toBe(true);
    const id=wingIdV41(zones.zones[0].outline,'customer');
    const result=buildInternalWingRoofV41(original,{scope:'customer',autoFitWings:true,
      wingSettings:{[id]:{pitchDegrees:19,fitMode:'exact'}}});
    expect(result.shell.ok,result.diagnostics.issueCodes.join(',')).toBe(true);
    const i=result.diagnostics.wingIds.indexOf(id);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(result.diagnostics.constructedPitches[i]).toBe(19);
  });
  it('enforces exact customer Shed pitch instead of silently flattening a high roof',()=>{
    const plan=input(rotate(shapes.rectangle,0),'shed',50);
    const eaves=offsetRoofContourV30F(plan.outer,plan.overhangMeters);
    expect(eaves.ok).toBe(true);
    const zones=solveConnectedRoofZonesV30C({...plan,outer:eaves.eaveContour,overhangMeters:0});
    expect(zones.ok).toBe(true);
    const id=wingIdV41(zones.zones[0].outline,'customer');
    const exact=buildInternalWingRoofV41(plan,{scope:'customer',autoFitWings:true,
      wingSettings:{[id]:{pitchDegrees:50,fitMode:'exact'}}});
    expect(exact.shell.ok).toBe(false);
    expect(exact.diagnostics.issueCodes).toEqual(expect.arrayContaining([expect.stringContaining('SHED_WING_HIGH_WALL')]));
    const adjusted=buildInternalWingRoofV41(plan,{scope:'customer',autoFitWings:true});
    expect(adjusted.shell.ok).toBe(true);
    expect(adjusted.diagnostics.constructedPitches[0]).toBeLessThan(50);
  });
  it('fails safely on invalid polygons and orphaned wing controls',()=>{
    const crossing=input([{x:0,y:0},{x:8,y:6},{x:8,y:0},{x:0,y:6}],'gable');
    const a=buildInternalWingRoofV41(crossing,{autoFitWings:true});
    expect(a.shell.ok).toBe(false);expect(a.diagnostics.issueCodes.length).toBeGreaterThan(0);
    const b=buildInternalWingRoofV41(input(rotate(shapes.L,0),'gable'),{
      wingSettings:{'area:wing-orphan':{pitchDegrees:18}},autoFitWings:true});
    expect(b.shell.ok).toBe(false);expect(b.diagnostics.issueCodes).toContain('ORPHANED_WING_CONTROL');
  });
});
