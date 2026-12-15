import type { FloorMaterialId, WallMaterialId } from "../types/architecture";
export const WALL_FINISHES: {id: WallMaterialId; name: string}[] = [
  {id:"plaster-white",name:"Fine White Plaster"}, {id:"plaster-warm",name:"Warm Plaster"},
  {id:"oak-panel",name:"Natural Oak Panel"}, {id:"walnut-panel",name:"Walnut Panel"},
  {id:"brick-red",name:"Exposed Brick"}, {id:"limestone",name:"Limestone"},
  {id:"concrete",name:"Architectural Concrete"}, {id:"siding-charcoal",name:"Charcoal Cladding"}
];
export const FLOOR_FINISHES: {id:FloorMaterialId; name:string}[] = [
  {id:"oak-natural",name:"Natural Oak Hardwood"}, {id:"oak-dark",name:"Dark Walnut Hardwood"},
  {id:"marble-white",name:"White Marble"}, {id:"concrete-polished",name:"Polished Concrete"},
  {id:"ceramic-tile",name:"Ceramic Tile"}, {id:"stone-travertine",name:"Travertine"},
  {id:"outdoor-pavers",name:"Outdoor Pavers"}, {id:"pool-water",name:"Water"}
];
