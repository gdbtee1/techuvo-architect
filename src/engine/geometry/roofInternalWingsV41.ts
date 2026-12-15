// TECHUVO_V41 — independently pitched roof wings, exactly clipped into a
// joined top surface and closed by the existing manifold shell compiler.
// We never pretend an intersection is resolved merely because the top mesh
// looks smooth: V30D/30E reject height jumps, gaps and non-manifold surfaces.
import type {RoofZoneInputV30C,RoofZoneV30C,RoofZoneResultV30C} from './roofZoneGraphV30C';
import {solveConnectedRoofZonesV30C} from './roofZoneGraphV30C';
import {solveRoofPlanesV30B,type RoofPointV30B} from './roofPlaneIntersectionsV30B';
import {buildJoinedRoofAssemblyFromZonesV41} from './roofJoinedAssemblyV30D';
import {buildOverhungRoofEnclosureV30F,offsetRoofContourV30F,type EaveShellResultV30F} from './roofEaveAssemblyV30F';
import {reviewShedRiseV33} from './roofStyleConformerV33';

export type WingSettingV41={pitchDegrees?:number;ridgeDirection?:'auto'|'x'|'y';fitMode?:'auto'|'exact'};
export type WingDiagnosticsV41={status:'single-mass'|'joined'|'rejected';wingCount:number;
  candidateTopFaces:number;joiningSeamGaps:number;joiningSteps:number;
  issueCodes:string[];wingIds:string[];requestedPitches:number[];constructedPitches:number[]};
export type WingShellV41={shell:EaveShellResultV30F;diagnostics:WingDiagnosticsV41};
const safePitch=(n:number)=>Number.isFinite(n)&&n>=0&&n<=60;
export const wingIdV41=(poly:readonly RoofPointV30B[],scope="area")=>{
  // Identity is deterministic under vertex rotation and winding reversal.
  const keys=poly.map(p=>`${Math.round(p.x*1000)},${Math.round(p.y*1000)}`).sort();
  let hash=2166136261;for(const c of keys.join('|'))hash=Math.imul(hash^c.charCodeAt(0),16777619);
  return `${scope}:wing-${(hash>>>0).toString(36)}`;
};
const rejected=(code:string,wingIds:string[],pitches:number[],seams=0,steps=0):WingShellV41=>({
  shell:{ok:false,renderReady:false,code,issues:[code],eave:{ok:false,code:'INVALID_FOOTPRINT',
    reason:code,wallContour:[],eaveContour:[],footprintArea:0,eaveArea:0,soffitArea:0,
    wallPerimeter:0,eavePerimeter:0},shell:null,upperStoryIntrusions:0,wallsClipped:false,
    ceilingsSynchronized:false,liveRoofActive:false},
  diagnostics:{status:'rejected',wingCount:wingIds.length,candidateTopFaces:0,
    joiningSeamGaps:seams,joiningSteps:steps,issueCodes:[code],wingIds,requestedPitches:pitches,constructedPitches:pitches},
});
/** Fully connected assembly only: the compiler either produces a closed shell
 * with unique ridge/valley vertices, or reports why the chosen wing layout
 * cannot currently form a physically continuous roof. */
export function buildInternalWingRoofV41(
  input:RoofZoneInputV30C,
  options:{upperStoryFootprints?:RoofPointV30B[][];wingSettings?:Record<string,WingSettingV41>;scope?:string;autoFitWings?:boolean;localFrameDisabled?:boolean}={},
):WingShellV41{
  // Solve in the dominant wall-local frame. Rotating independently-rounded
  // coordinates in world space creates micron slivers at T-vertices and
  // non-manifold roof joints. V39 also does this for whole-building topology;
  // here it keeps standalone customer-created wing regions equally stable.
  if(!options.localFrameDisabled&&input.outer.length>=4){
    const segments=input.outer.map((a,i)=>{
      const b=input.outer[(i+1)%input.outer.length],dx=b.x-a.x,dy=b.y-a.y;
      return{angle:Math.atan2(dy,dx),len:Math.hypot(dx,dy)};
    }).filter(x=>x.len>.01);
    let best={theta:0,score:-1};
    const difference=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(4*(a-b)),Math.cos(4*(a-b)))/4);
    for(const e of segments){
      const peers=segments.filter(x=>difference(e.angle,x.angle)<.001);
      const score=peers.reduce((sum,x)=>sum+x.len,0);
      if(score>best.score){const re=peers.reduce((sum,x)=>sum+x.len*Math.cos(4*x.angle),0),
        im=peers.reduce((sum,x)=>sum+x.len*Math.sin(4*x.angle),0);
        best={theta:Math.atan2(im,re)/4,score};}
    }
    if(Math.abs(best.theta)>1e-5){
      const c=Math.cos(best.theta),ss=Math.sin(best.theta),snap=(v:number)=>Math.round(v*1e4)/1e4;
      const local=(p:RoofPointV30B)=>({x:snap(p.x*c+p.y*ss),y:snap(-p.x*ss+p.y*c)});
      // Reconcile settings with the same *world-space* wing IDs the roof editor
      // displays. A rotated property cannot silently orphan its edited pitch.
      // Match zones by their real centroids after a reversible coordinate change;
      // never substitute a different customer's wing if the topology changes.
      const localInput={...input,outer:input.outer.map(local),holes:input.holes?.map(h=>h.map(local))};
      let adjustedSettings=options.wingSettings;
      let localToWorld=new Map<string,string>();
      const worldEave=offsetRoofContourV30F(input.outer,input.overhangMeters);
      const localEave=offsetRoofContourV30F(localInput.outer,localInput.overhangMeters);
      if(worldEave.ok&&localEave.ok){
        const worldZones=solveConnectedRoofZonesV30C({...input,outer:worldEave.eaveContour,overhangMeters:0});
        const localZones=solveConnectedRoofZonesV30C({...localInput,outer:localEave.eaveContour,overhangMeters:0});
        if(worldZones.ok&&localZones.ok&&worldZones.zones.length===localZones.zones.length){
          const center=(polygon:readonly RoofPointV30B[])=>({
            x:polygon.reduce((a,p)=>a+p.x,0)/polygon.length,
            y:polygon.reduce((a,p)=>a+p.y,0)/polygon.length,
          });
          const available=new Set(worldZones.zones.map((_,i)=>i));
          const mapping=new Map<string,string>();
          for(const zone of localZones.zones){
            const a=center(zone.outline);let chosen=-1,score=Infinity;
            for(const index of available){
              const w=center(worldZones.zones[index].outline),b=local(w);
              const distance=Math.hypot(a.x-b.x,a.y-b.y);
              if(distance<score){score=distance;chosen=index;}
            }
            if(chosen<0||score>.015){mapping.clear();break;}
            available.delete(chosen);
            mapping.set(wingIdV41(zone.outline,options.scope),wingIdV41(worldZones.zones[chosen].outline,options.scope));
          }
          if(mapping.size===localZones.zones.length){
            localToWorld=mapping;
            if(options.wingSettings){
              adjustedSettings={};
              for(const [id,setting] of Object.entries(options.wingSettings)){
                const localId=[...mapping].find(([,worldId])=>worldId===id)?.[0];
                adjustedSettings[localId??id]=setting;
              }
            }
          }
        }
      }
      // If zone enumeration becomes ambiguous, refuse settings rather than
      // accidentally changing a neighboring roof; unsaved defaults still work.
      if(options.wingSettings&&Object.keys(options.wingSettings).length&&!localToWorld.size)
        return rejected('WING_CONTROL_REBIND_REQUIRED',[],[]);
      const result=buildInternalWingRoofV41(localInput,{...options,wingSettings:adjustedSettings,localFrameDisabled:true,
        upperStoryFootprints:options.upperStoryFootprints?.map(h=>h.map(local))});
      result.diagnostics.wingIds=result.diagnostics.wingIds.map(id=>localToWorld.get(id)??id);
      if(result.shell.ok&&result.shell.shell){
        const mesh=result.shell.shell;
        for(let i=0;i<mesh.positions.length;i+=3){
          const x=mesh.positions[i],z=mesh.positions[i+2];
          mesh.positions[i]=x*c-z*ss;mesh.positions[i+2]=x*ss+z*c;
          const nx=mesh.normals[i],nz=mesh.normals[i+2];
          mesh.normals[i]=nx*c-nz*ss;mesh.normals[i+2]=nx*ss+nz*c;
        }
        const world=(p:RoofPointV30B)=>({x:p.x*c-p.y*ss,y:p.x*ss+p.y*c});
        mesh.issues=[...mesh.issues];
        result.shell.eave.wallContour=result.shell.eave.wallContour.map(world);
        result.shell.eave.eaveContour=result.shell.eave.eaveContour.map(world);
      }
      return result;
    }
  }
  const overhang=offsetRoofContourV30F(input.outer,input.overhangMeters);
  if(!overhang.ok)return rejected(`INVALID_EAVES:${overhang.code}`,[],[]);
  const expanded:RoofZoneInputV30C={...input,outer:overhang.eaveContour,overhangMeters:0};
  // The same footprint, including concavities and rotated wing axes, is used
  // to recognize maximal rectangles and convex regions. No template branches.
  const original=solveConnectedRoofZonesV30C(expanded);
  if(!original.ok)return rejected(`UNSUPPORTED_WING_LAYOUT:${original.code}`,[],[]);
  const wings=original.zones;
  const ids=wings.map(w=>wingIdV41(w.outline,options.scope));
  const pitches=wings.map((_,i)=>options.wingSettings?.[ids[i]]?.pitchDegrees??input.pitchDegrees);
  if(pitches.some(p=>!safePitch(p)))return rejected('INVALID_WING_PITCH',ids,pitches);
  const unknown=Object.keys(options.wingSettings??{}).filter(k=>!ids.includes(k));
  if(unknown.length)return rejected('ORPHANED_WING_CONTROL',ids,pitches);
  const requestedPitches=[...pitches];
  const faces:RoofZoneV30C[]=[];
  for(let i=0;i<wings.length;i++){
    const zone=wings[i];let localPitch=pitches[i];const direction=options.wingSettings?.[ids[i]]?.ridgeDirection??input.ridgeDirection??'auto';
    if(input.style==='shed'){
      // IMPORTANT: limit rise PER WING, rather than on the whole connected mass.
      const rise=reviewShedRiseV33(zone.outline,localPitch,{direction,maxAutomaticRise:4});
      if(!rise.ok){
        const mode=options.wingSettings?.[ids[i]]?.fitMode??'auto';
        if(mode==='exact'||!options.autoFitWings||!Number.isFinite(rise.suggestedMaxPitch))
          return rejected(`SHED_WING_HIGH_WALL:${ids[i]}:${rise.rise.toFixed(2)}m`,ids,pitches);
        localPitch=Math.max(.5,Math.min(localPitch,rise.suggestedMaxPitch-.15));
        pitches[i]=+localPitch.toFixed(3);
      }
    }
    const solved=solveRoofPlanesV30B({outer:zone.outline,style:input.style,
      pitchDegrees:localPitch,ridgeDirection:direction,baseElevation:input.baseElevation,overhangMeters:0});
    if(!solved.ok)return rejected(`INVALID_WING_PLANES:${ids[i]}:${solved.code}`,ids,pitches);
    faces.push({...zone,id:ids[i],roofFaces:solved.faces});
  }
  const graph:RoofZoneResultV30C={...original,zones:faces,issues:[],readiness:'intersection-ready',discontinuitySamples:0};
  const joined=buildJoinedRoofAssemblyFromZonesV41(expanded,graph);
  if(!joined.ok)return rejected(`UNCONNECTED_WING_SEAMS:${joined.code}`,ids,pitches,
    joined.seamGapSamples,joined.steppedSeamSamples);
  const shell=buildOverhungRoofEnclosureV30F(input,{upperStoryFootprints:options.upperStoryFootprints,
    clipUpperStoriesV30G:true,clipCourtyardVoidsV31:true,joinedRoofV41:joined});
  if(!shell.ok)return rejected(`WING_SHELL_INVALID:${shell.code??shell.shell?.code}`,ids,pitches);
  return{shell,diagnostics:{status:wings.length>1?'joined':'single-mass',wingCount:wings.length,
    candidateTopFaces:joined.joinedFaces.length,joiningSeamGaps:0,joiningSteps:0,
    issueCodes:[],wingIds:ids,requestedPitches,constructedPitches:pitches}};
}
