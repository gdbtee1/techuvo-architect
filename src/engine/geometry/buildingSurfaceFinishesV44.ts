/** V44: surface finish choices belong to the building level, not the roof or floor mesh. */
export const CEILING_FINISHES_V44 = [
  {id:"paint-white",label:"Painted white drywall",color:"#f0eee9",roughness:.96},
  {id:"paint-warm",label:"Warm ivory drywall",color:"#eee2cd",roughness:.96},
  {id:"plaster",label:"Architectural plaster",color:"#dfd9cf",roughness:.98},
  {id:"concrete",label:"Exposed concrete ceiling",color:"#b4b4b0",roughness:1},
  {id:"wood",label:"Natural timber ceiling",color:"#ba9670",roughness:.86},
] as const;
export const SLAB_FINISHES_V44 = [
  {id:"unfinished-concrete",label:"Unfinished concrete slab",color:"#b6b6af",roughness:.94},
  {id:"polished-concrete",label:"Polished concrete",color:"#a5a6a3",roughness:.7},
  {id:"light-stone",label:"Light stone surface",color:"#ded7c9",roughness:.86},
  {id:"white",label:"White painted surface",color:"#f0eee9",roughness:.94},
] as const;
export type CeilingFinishIdV44 = typeof CEILING_FINISHES_V44[number]["id"];
export type SlabFinishIdV44 = typeof SLAB_FINISHES_V44[number]["id"];
export type BuildingSurfaceV44 = {kind:"ceiling"|"slab";levelId:string};
export function isBuildingSurfaceFinishV44(kind: BuildingSurfaceV44["kind"],id:string):boolean {
  return kind==="ceiling" ? CEILING_FINISHES_V44.some(x=>x.id===id) :
    SLAB_FINISHES_V44.some(x=>x.id===id);
}
export function surfaceAppearanceV44(kind:BuildingSurfaceV44["kind"],id?:string){
  if(kind==="ceiling")return CEILING_FINISHES_V44.find(x=>x.id===id)??CEILING_FINISHES_V44[0];
  return SLAB_FINISHES_V44.find(x=>x.id===id)??SLAB_FINISHES_V44[0];
}
