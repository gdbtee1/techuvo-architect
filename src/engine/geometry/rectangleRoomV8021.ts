import type {Point2D} from "../../types/architecture";
// Requested area and width refer to wall centerlines, not net interior finish.
export function rectangleRoomV8021(origin:Point2D, areaFt2:number, widthFt:number):Point2D[]|null {
  const lengthFt=areaFt2/widthFt;
  if(![origin.x,origin.y,areaFt2,widthFt,lengthFt].every(Number.isFinite) ||
    widthFt<3 || lengthFt<3 || widthFt>300 || lengthFt>300 ||
    Math.abs(origin.x)>10000 || Math.abs(origin.y)>10000)return null;
  const w=widthFt*.3048,l=lengthFt*.3048;
  return [{...origin},{x:origin.x+w,y:origin.y},{x:origin.x+w,y:origin.y+l},{x:origin.x,y:origin.y+l}];
}
