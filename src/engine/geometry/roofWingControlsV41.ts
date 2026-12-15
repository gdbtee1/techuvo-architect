// Exact UI IDs originate from the same eave-conditioned wall polygon as the
// runtime compiler; names and template order are never used for roof ownership.
import type {FloorPlan,Point2D} from '../../types/architecture';
import {listRoofAreasV40} from './roofAreaIdentityV40';
import {offsetRoofContourV30F} from './roofEaveAssemblyV30F';
import {solveConnectedRoofZonesV30C} from './roofZoneGraphV30C';
import {wingIdV41} from './roofInternalWingsV41';
export type RoofWingControlV41={id:string;areaId:string;levelId:string;levelName:string;
  boundary:Point2D[];areaM2:number};
export function listRoofWingsV41(plan:FloorPlan):RoofWingControlV41[]{
  const list:RoofWingControlV41[]=[];
  const style=plan.roof?.style??'gable';
  const direction=plan.roof?.ridgeDirection==='z'?'y':plan.roof?.ridgeDirection??'auto';
  for(const area of listRoofAreasV40(plan)){
    const eaves=offsetRoofContourV30F(area.boundary,plan.roof?.overhang??.5);
    if(!eaves.ok)continue;
    const zones=solveConnectedRoofZonesV30C({outer:eaves.eaveContour,
      style,pitchDegrees:plan.roof?.pitch??25,baseElevation:area.elevation+2.7,
      overhangMeters:0,ridgeDirection:direction});
    if(!zones.ok)continue;
    for(const zone of zones.zones)list.push({id:wingIdV41(zone.outline,area.id),
      areaId:area.id,levelId:area.levelId,levelName:area.levelName,
      boundary:zone.outline,areaM2:zone.area});
  }
  return list;
}
