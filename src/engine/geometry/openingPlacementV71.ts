// TECHUVO V71A — Opening.offset is the CENTER of the opening, in metres
// along its host wall baseline. All 2D/3D/generator consumers must agree.
export type OpeningPlacementV71 = {
  offset:number; width:number; height:number; sillHeight:number;
};
const EPS = 0.001;
export function openingWithinWallV71(
  wallLength:number, wallHeight:number, opening:OpeningPlacementV71
):boolean {
  if(!Number.isFinite(wallLength)||!Number.isFinite(wallHeight)||
     wallLength<=0||wallHeight<=0||
     !Number.isFinite(opening.offset)||!Number.isFinite(opening.width)||
     !Number.isFinite(opening.height)||!Number.isFinite(opening.sillHeight)||
     opening.width<=0||opening.height<=0)return false;
  return opening.offset-opening.width/2>=-EPS &&
    opening.offset+opening.width/2<=wallLength+EPS &&
    opening.sillHeight>=-EPS &&
    opening.sillHeight+opening.height<=wallHeight+EPS;
}
export function centeredOpeningOffsetV71(wallLength:number):number {
  if(!Number.isFinite(wallLength)||wallLength<=0)
    throw new Error('Invalid supporting wall length');
  return wallLength/2;
}
