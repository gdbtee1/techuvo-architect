/** V55: a full stairwall is continuous between the two LEVEL elevations.
 * The path owns its length: never extrapolate into another room. Half walls
 * remain tread-following guards. Upper arrival returns remain independently
 * clipped against the destination's actual partitions.
 */
import type {StairEnclosurePanelV50} from './stairConformingEnclosureV50';
const EPS=1e-5;
export function fullStoryStairWallsV55(
 panels:readonly StairEnclosurePanelV50[],rise:number
):StairEnclosurePanelV50[]{
 if(!Number.isFinite(rise)||rise<=0)throw new Error('INVALID_STAIR_STORY_RISE');
 return panels.map(p=>{
  if(p.style!=='full-wall'||p.zone!=='flight')return p;
  // Top of the stair-owned wall reaches the destination floor consistently;
  // an earlier tapered panel exposed the upper stair from the hall.
  const cap=rise-.018;
  if(p.edge.topA>rise+EPS||p.edge.topB>rise+EPS||cap<=Math.max(p.bottomA,p.bottomB)+EPS)
   throw new Error('INVALID_STAIR_FULL_WALL_PROFILE');
  return {...p,bottomA:0,bottomB:0,topA:cap,topB:cap};
 });
}
