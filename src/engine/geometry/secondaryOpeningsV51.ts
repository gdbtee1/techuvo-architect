import type { Wall, Opening } from "../../types/architecture";

/**
 * One definition of visible door/window fixtures for inactive floor shells.
 * Matches ArchitecturalWall's validity filter, so invalid wall edits do not
 * spawn a floating door that has no matching cutout.
 */
export function secondaryVisibleOpeningsV51(wall: Wall, openings: readonly Opening[]) {
  const wallLength = Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
  if(!Number.isFinite(wallLength)||wallLength<=0.001) return [];
  return openings.filter(opening => {
    if(opening.wallId!==wall.id) return false;
    if(!Number.isFinite(opening.offset)||!Number.isFinite(opening.width)||
       !Number.isFinite(opening.height)||!Number.isFinite(opening.sillHeight))return false;
    return opening.width>0.01&&opening.height>0.01&&
      opening.offset-opening.width/2>=-0.000001&&
      opening.offset+opening.width/2<=wallLength+0.000001&&
      opening.sillHeight>=0&&opening.sillHeight+opening.height<=wall.height+0.000001;
  }).sort((a,b)=>a.offset-b.offset);
}
