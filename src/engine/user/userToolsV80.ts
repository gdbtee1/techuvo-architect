// V80.1: UI-only routing metadata. Does not mutate architectural plan geometry.
export type UserToolV80 = 'rooms'|'walls'|'door'|'window'|'stairs'|'roof'|'porch'|'landscape'|'materials'|'furnish'|'print'|'walk';
export type UserToolViewV80 = '2d'|'3d'|'split';
export type UserToolRouteV80 = { id: UserToolV80; label: string; view: UserToolViewV80;
  action: 'select'|'tool'|'roof'|'porch'|'landscape'|'materials'|'furnish'|'print'|'walk';
  tool?: 'wall'|'select'|'door'|'window'|'staircase'; instruction: string; };
export const USER_TOOLS_V80: readonly UserToolRouteV80[] = [
  {id:'rooms',label:'Rooms',view:'split',action:'select',tool:'select',instruction:'Select a room in the floor plan to inspect and rename it. Draw or move walls to change its shape; room areas recalculate from the saved walls.'},
  {id:'walls',label:'Walls',view:'split',action:'tool',tool:'wall',instruction:'Draw walls in 2D, or click a wall in 3D and drag its cyan endpoint handles. Nearby connected endpoints update together; invalid edits are rejected.'},
  {id:'door',label:'Doors',view:'split',action:'tool',tool:'door',instruction:'Click an existing wall in the floor plan to place a door. Select the door to edit its size and finish.'},
  {id:'window',label:'Windows',view:'split',action:'tool',tool:'window',instruction:'Click an existing wall to place a window. Select it to adjust available glazing and opening options.'},
  {id:'stairs',label:'Stairs',view:'split',action:'tool',tool:'staircase',instruction:'Choose a position on the floor plan. Staircases connect levels and require a valid upper-floor opening.'},
  {id:'roof',label:'Roof',view:'split',action:'roof',instruction:'Use the existing Roof Designer to adjust roof construction. Techuvo validates supported settings before saving.'},
  {id:'porch',label:'Porch',view:'3d',action:'porch',instruction:'The Porches & patios controls are open in the 3D view. Choose a porch, patio or deck, then set dimensions and finish.'},
  {id:'landscape',label:'Land',view:'3d',action:'landscape',instruction:'The Site controls are open. Choose acreage, grass or soil, trees, and the sky environment.'},
  {id:'materials',label:'Finishes',view:'3d',action:'materials',tool:'select',instruction:'Click a wall or other supported surface in 3D. Use Object Properties to change its material or finish.'},
  {id:'furnish',label:'Furniture',view:'3d',action:'furnish',instruction:'Use the existing furniture catalog to browse and place supported assets.'},
  {id:'print',label:'Print',view:'3d',action:'print',instruction:'Select an architectural sheet and print at Actual Size, or save a preliminary vector PDF.'},
  {id:'walk',label:'Walk',view:'3d',action:'walk',instruction:'Explore the property using the existing walkthrough and Walk + Edit controls.'},
];
export function userToolV80(id:UserToolV80):UserToolRouteV80 {
  const route=USER_TOOLS_V80.find(x=>x.id===id);
  if(!route)throw new Error('Unsupported user tool: '+id);
  return route;
}
