// TECHUVO_ENVELOPE_V32 — fail-closed spatial test for opt-in V31 roof preview.
// A mesh can be manifold but float outside the supported building. Top faces must
// remain near the union of wall-derived footprint polygons (allowing designed eaves).
export type P32={x:number;y:number};
export type RoofSupportV32={ok:boolean;sampled:number;unsupported:number;issues:string[]};
const inside=(p:P32,poly:readonly P32[]):boolean=>{
  let hit=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }return hit;
};
const edgeDist=(p:P32,poly:readonly P32[]):number=>{
  let best=Infinity;
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
    const t=den?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/den)):0;
    best=Math.min(best,Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy));
  }
  return best;
};
export function checkRoofFootprintV32(input:{
  positions:readonly number[];normals:readonly number[];
  supportedOuters:readonly (readonly P32[])[];courtyardHoles?:readonly (readonly P32[])[];
  overhangMeters:number;style?:string;buildingMassCount?:number;
}):RoofSupportV32{
  const {positions,normals,supportedOuters,courtyardHoles=[],overhangMeters,style,buildingMassCount=1}=input;
  const issues:string[]=[];
  if(!Number.isFinite(overhangMeters)||overhangMeters<0||overhangMeters>3)
    issues.push('INVALID_OVERHANG');
  if(!positions.length||positions.length%9!==0||positions.length!==normals.length||
    positions.some(x=>!Number.isFinite(x))||normals.some(x=>!Number.isFinite(x)))
    issues.push('INVALID_GEOMETRY');
  if(!supportedOuters.length||supportedOuters.some(r=>r.length<3||r.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y))))
    issues.push('NO_VALID_BUILDING_FOOTPRINT');
  // Global shed direction on a multi-mass, multi-level property is undefined:
  // V31 generated long diagonal sheets in this mode. Require explicit per-zone
  // direction and exposure rules before enabling global shed preview.
  if(style==='shed'&&buildingMassCount>1)issues.push('MULTI_MASS_SHED_REQUIRES_PER_ZONE_DIRECTION');
  if(issues.length)return{ok:false,sampled:0,unsupported:0,issues};
  const limit=overhangMeters+0.25;
  const supported=(p:P32)=>{
    const outer=supportedOuters.some(poly=>inside(p,poly));
    const courtyard=courtyardHoles.some(poly=>inside(p,poly));
    if(outer&&!courtyard)return true;
    // Roof eaves may extend outside external edges or slightly into courtyard.
    const nearest=(courtyard?courtyardHoles:supportedOuters)
      .reduce((d,poly)=>Math.min(d,edgeDist(p,poly)),Infinity);
    return nearest<=limit;
  };
  let sampled=0,unsupported=0;
  for(let i=0;i<positions.length;i+=9){
    const ny=(normals[i+1]+normals[i+4]+normals[i+7])/3;
    if(ny<=0.2)continue; // top faces only; omit underside and fascia.
    const a={x:positions[i],y:positions[i+2]},b={x:positions[i+3],y:positions[i+5]},
      c={x:positions[i+6],y:positions[i+8]};
    const probes=[a,b,c,{x:(a.x+b.x+c.x)/3,y:(a.y+b.y+c.y)/3},
      {x:(a.x+b.x)/2,y:(a.y+b.y)/2},{x:(b.x+c.x)/2,y:(b.y+c.y)/2},
      {x:(c.x+a.x)/2,y:(c.y+a.y)/2}];
    for(const p of probes){sampled++;if(!supported(p))unsupported++;}
  }
  if(!sampled)issues.push('NO_UPWARD_ROOF_FACE_SAMPLES');
  if(unsupported>0)issues.push(`UNSUPPORTED_ROOF_FOOTPRINT_SAMPLES:${unsupported}/${sampled}`);
  return{ok:issues.length===0,sampled,unsupported,issues};
}
