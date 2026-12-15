/** V80.11 — actual-triangle-aware lower roof support for upper-story junctions.
 * A lower roof can physically extend past the walls carrying it (an eave).
 * Looking only at lower wall footprints drops valid roof-to-upper-wall junctions.
 * This routine NEVER guesses a roof height: it consumes measured values from
 * already constructed roof triangles. Invalid / missing measurements remain
 * explicit, leaving the existing envelope gate to reject unsafe geometry.
 */
export type RoofPointV8011 = {x:number;y:number};
export type RoofSurfaceV8011 = {
  elevation:number;
  outer:readonly RoofPointV8011[];
  surface:{height:(x:number,z:number)=>number|null};
};
export type RoofSupportMatchV8011<T> = {
  needed:boolean;
  height:number|null;
  layer:T|null;
  beyondWallFootprint:boolean;
};
/** Highest physical lower roof at the sampled exterior point wins.
 * `withinFootprint` must implement the same topological convention used by
 * the calling construction engine (including its boundary tolerance).
 */
export function matchLowerRoofSurfaceV8011<T extends RoofSurfaceV8011>(
  lowerLayers:readonly T[], exterior:RoofPointV8011,
  withinFootprint:(point:RoofPointV8011,ring:readonly RoofPointV8011[])=>boolean,
):RoofSupportMatchV8011<T>{
  if(!Number.isFinite(exterior.x)||!Number.isFinite(exterior.y))
    return{needed:false,height:null,layer:null,beyondWallFootprint:false};
  let hasWallFootprint=false;
  let selected:T|null=null, selectedHeight:number|null=null;
  let selectedInside=false;
  for(const layer of lowerLayers){
    const inside=withinFootprint(exterior,layer.outer);
    if(inside)hasWallFootprint=true;
    // The actual roof triangles can extend beyond a wall footprint.
    // A footprint alone is NOT enough to infer an underside elevation.
    const h=layer.surface.height(exterior.x,exterior.y);
    if(h===null||!Number.isFinite(h))continue;
    if(selected===null||layer.elevation>selected.elevation){
      selected=layer;selectedHeight=h;selectedInside=inside;
    }
  }
  return{
    needed:hasWallFootprint||selected!==null,
    height:selectedHeight,
    layer:selected,
    beyondWallFootprint:selected!==null&&!selectedInside,
  };
}
