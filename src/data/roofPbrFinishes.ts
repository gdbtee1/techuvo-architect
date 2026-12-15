// Curated from the downloaded Poly Haven CC0 material collection.
// Do not expose unrelated roofing impostors (e.g. generic rust or asphalt).
// Tile sizes in metres; a roof face repeats using world roof-plane distance.
export const ROOF_PBR_FINISHES = [
  {id:'slate-dark',name:'Dark slate',assetId:'roof_slates_02',kind:'Slate',scale:1.6,tint:'#ffffff',metal:false},
  {id:'slate-gray',name:'Weathered slate',assetId:'roof_slates_03',kind:'Slate',scale:1.6,tint:'#ffffff',metal:false},
  {id:'slate-red',name:'Red slate',assetId:'red_slate_roof_tiles_01',kind:'Slate',scale:1.6,tint:'#ffffff',metal:false},
  {id:'clay-tile',name:'Clay roof tile',assetId:'clay_roof_tiles_02',kind:'Clay & ceramic',scale:1.8,tint:'#ffffff',metal:false},
  {id:'clay-weathered',name:'Weathered clay tile',assetId:'clay_roof_tiles_03',kind:'Clay & ceramic',scale:1.8,tint:'#ffffff',metal:false},
  {id:'ceramic',name:'Ceramic tile',assetId:'ceramic_roof_01',kind:'Clay & ceramic',scale:1.8,tint:'#ffffff',metal:false},
  {id:'grey-roof',name:'Gray roof',assetId:'grey_roof_01',kind:'Roof tiles',scale:1.8,tint:'#ffffff',metal:false},
  {id:'grey-tiles',name:'Gray roof tiles',assetId:'grey_roof_tiles_02',kind:'Roof tiles',scale:1.8,tint:'#ffffff',metal:false},
  {id:'metal-profile',name:'Profiled sheet metal',assetId:'box_profile_metal_sheet',kind:'Metal',scale:2.4,tint:'#ffffff',metal:true},
] as const;
export type RoofPbrId = typeof ROOF_PBR_FINISHES[number]['id'];

export type RoofPbrAssetId = typeof ROOF_PBR_FINISHES[number]["assetId"];
