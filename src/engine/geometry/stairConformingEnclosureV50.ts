/** V50 — local, flight-owned stairwell enclosure.
 *
 * No side-wall panel may extend beyond a flight or its short upper-arrival
 * throat. The rest of the supported upper landing belongs to the house, not
 * to the stair wall. All coordinates are the same plan-space metres and
 * level-relative heights as the V47 assembly.
 */
import type {SideV47, StairAssemblyV47} from './stairAssemblyV47';

export type StairSideTreatmentV50='full-wall'|'half-wall'|'railing'|'glass'|'open';
export type StairEnclosurePanelV50={
 edge:SideV47;
 style:'full-wall'|'half-wall';
 bottomA:number;
 bottomB:number;
 topA:number;
 topB:number;
 zone:'flight'|'arrival-throat';
};
export type StairEnclosureReviewV50={panels:StairEnclosurePanelV50[];issues:string[]};
const DIST_EPS=1e-5;
const DEFAULT_ARRIVAL_THROAT=.18;
const MAX_ARRIVAL_THROAT=.24;
const length=(e:SideV47)=>Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y);
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

/** Compact wall return at the top of the flight. NEVER extend a stair-owned
 * full-height partition across the rest of the room's upper landing. */
export function trimStairArrivalEdgeV50(edge:SideV47,throat=DEFAULT_ARRIVAL_THROAT):SideV47{
 const d=length(edge);
 if(edge.zone!=='landing'||d<=DIST_EPS)return edge;
 const allowed=clamp(throat,0,MAX_ARRIVAL_THROAT);
 const t=Math.min(1,allowed/d);
 return {...edge,b:{x:edge.a.x+(edge.b.x-edge.a.x)*t,y:edge.a.y+(edge.b.y-edge.a.y)*t},
  topB:edge.topA+(edge.topB-edge.topA)*t};
}

/** A full wall rises above the stair walking line by a storey of headroom,
 * terminating at the NEXT level's ceiling at the flight's upper arrival.
 * Thus the top is a slope, NOT a 5.5m-high rectangular hall partition.
 * Its bottom stays on the lower floor for flights and on the second floor
 * for the limited upper-arrival return. */
export function compileStairEnclosureV50(
 assembly:Pick<StairAssemblyV47,'sideEdges'>,
 styles:{left:StairSideTreatmentV50;right:StairSideTreatmentV50},
 options:{rise:number;lowerStoreyHeight:number;upperStoreyHeight:number;arrivalThroat?:number}
):StairEnclosureReviewV50{
 const issues:string[]=[],panels:StairEnclosurePanelV50[]=[];
 const {rise,lowerStoreyHeight,upperStoreyHeight}=options;
 if(![rise,lowerStoreyHeight,upperStoreyHeight].every(v=>Number.isFinite(v)&&v>0))
  return {panels,issues:['INVALID_STAIR_STOREY_HEIGHT']};
 // The flight enclosure is owned by the LOWER storey. The upper floor already
 // owns its gallery partitions. Letting the flight side walls grow to the
 // second-floor CEILING creates giant triangular walls which slice through
 // gallery doors and rooms (reproduced in Modern Luxury Estate Deluxe).
 // Lower flight panels must terminate at the destination-floor elevation.
 const upperCeiling=rise+upperStoreyHeight-.04;
 const headroom=upperStoreyHeight-.04;
 if(headroom<1.9)issues.push('INSUFFICIENT_STAIR_HEADROOM');
 for(const original of assembly.sideEdges){
  const style=styles[original.side];
  if(style!=='full-wall'&&style!=='half-wall')continue;
  const edge=original.zone==='landing'?trimStairArrivalEdgeV50(original,options.arrivalThroat):original;
  const d=length(edge);
  if(d<DIST_EPS)continue;
  const bottomA=edge.zone==='landing'?rise:0;
  const bottomB=bottomA;
  const top=(height:number)=>style==='half-wall'?height+1.05:
   edge.zone==='landing'?upperCeiling:
   // Confine the *flight-owned* partition to the lower storey; upper-level
   // hall partitions are already modeled on the destination level.
   Math.min(rise,Math.max(Math.min(lowerStoreyHeight-.04,rise),height+Math.min(headroom,rise)));
  const topA=top(edge.topA),topB=top(edge.topB);
  if(![edge.a.x,edge.a.y,edge.b.x,edge.b.y,topA,topB].every(Number.isFinite)||topA<bottomA+.03||topB<bottomB+.03){
   issues.push('STAIR_ENCLOSURE_INVALID_PANEL');continue;
  }
  if(edge.zone==='landing'&&d>MAX_ARRIVAL_THROAT+1e-5)issues.push('STAIR_WALL_EXTENDS_BEYOND_ARRIVAL');
  panels.push({edge,style,bottomA,bottomB,topA,topB,zone:edge.zone==='landing'?'arrival-throat':'flight'});
 }
 return {panels,issues:[...new Set(issues)]};
}
