/** V67 canonical vertical datum and diagnostic geometry. Metres, Y-up.
 * Geometry producers share these values; no template-specific adjustment.
 * Do NOT conflate structural slab top and rendered finished-floor height.
 */
export const STRUCTURAL_SLAB_DEPTH_V67 = 0.24;
export const FINISHED_FLOOR_OFFSET_V67 = 0.035;
export const BASEBOARD_HEIGHT_V67 = 0.10;
export const BASEBOARD_DEPTH_V67 = 0.024;

export type VerticalLevelV67 = {
  id:string;
  elevation:number;
  height:number;
  walls:readonly {id:string;height:number}[];
};
const finite=(n:number)=>Number.isFinite(n);
function validLevel(level:VerticalLevelV67):boolean {
  return finite(level.elevation) && finite(level.height) && level.height>0 &&
    level.walls.every(w=>finite(w.height)&&w.height>0);
}
/** A slab's **top** is at the level datum; its solid extends downward. */
export const slabTopYV67=(datum:number):number=>datum;
export const slabBottomYV67=(datum:number):number=>datum-STRUCTURAL_SLAB_DEPTH_V67;
/** This is the visual finish plane, NOT a second collision surface. */
export const finishedFloorYV67=(datum:number):number=>datum+FINISHED_FLOOR_OFFSET_V67;
export const baseboardCenterYV67=(datum:number):number=>finishedFloorYV67(datum)+BASEBOARD_HEIGHT_V67/2;
/** When only local coordinates are needed inside an elevated level group. */
export const localFinishOffsetV67=():number=>FINISHED_FLOOR_OFFSET_V67;
/** The next new story must not start inside existing wall geometry.
 * Intentional double-height/parapet walls remain untouched; new levels start above them.
 * Existing saved level positions are NEVER rewritten by this calculation.
 */
export function nextUnobstructedLevelDatumV67(levels:readonly VerticalLevelV67[]):number {
  if(!levels.every(validLevel))throw new Error('INVALID_LEVEL_VERTICAL_GEOMETRY');
  return Math.max(0,...levels.map(l=>l.elevation+Math.max(l.height,...l.walls.map(w=>w.height))));
}
/** Keep copied walls and their parent level height consistent; no silent clipping. */
export function copiedLevelHeightV67(walls:readonly {height:number}[],fallback=2.8):number {
  if(!finite(fallback)||fallback<=0||!walls.every(w=>finite(w.height)&&w.height>0))
    throw new Error('INVALID_COPIED_LEVEL_HEIGHT');
  return Math.max(fallback,...walls.map(w=>w.height));
}
export type WallIntrusionV67={lowerLevelId:string;upperLevelId:string;wallId:string;overrun:number};
/** Reports *possible* wall crossings. Does not alter intentional tall walls. */
export function findWallIntrusionsV67(levels:readonly VerticalLevelV67[],tolerance=0.002):WallIntrusionV67[]{
  const sorted=[...levels].filter(validLevel).sort((a,b)=>a.elevation-b.elevation);
  const issues:WallIntrusionV67[]=[];
  for(let i=0;i+1<sorted.length;i++){
    const low=sorted[i],upper=sorted[i+1];
    for(const wall of low.walls){
      const overrun=low.elevation+wall.height-upper.elevation;
      if(overrun>tolerance)issues.push({lowerLevelId:low.id,upperLevelId:upper.id,wallId:wall.id,overrun});
    }
  }
  return issues;
}
