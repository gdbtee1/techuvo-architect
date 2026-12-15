import type { FloorPlan } from "../../types/architecture";
export type LRoof = { minX:number; maxX:number; minZ:number; maxZ:number;
  missingX:"min"|"max"; missingZ:"min"|"max"; xCut:number; zCut:number };
export function lRoofFromSpaces(plan: FloorPlan): LRoof | null {
  const boxes=(plan.spaces??[]).filter(s=>s.kind==="interior"||s.kind==="garage")
    .filter(s=>s.boundary.length===4).map(s=>{
      const xs=s.boundary.map(p=>p.x), zs=s.boundary.map(p=>p.y);
      return {x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};
    });
  if(boxes.length<3) return null;
  const minX=Math.min(...boxes.map(b=>b.x0)),maxX=Math.max(...boxes.map(b=>b.x1));
  const minZ=Math.min(...boxes.map(b=>b.z0)),maxZ=Math.max(...boxes.map(b=>b.z1));
  const dx=maxX-minX,dz=maxZ-minZ;
  if(dx<2||dz<2) return null;
  const inside=(x:number,z:number)=>boxes.some(b=>x>=b.x0-1e-4&&x<=b.x1+1e-4&&z>=b.z0-1e-4&&z<=b.z1+1e-4);
  const corners=[
    {x:minX+0.03,z:minZ+0.03,missingX:"min" as const,missingZ:"min" as const},
    {x:maxX-0.03,z:minZ+0.03,missingX:"max" as const,missingZ:"min" as const},
    {x:minX+0.03,z:maxZ-0.03,missingX:"min" as const,missingZ:"max" as const},
    {x:maxX-0.03,z:maxZ-0.03,missingX:"max" as const,missingZ:"max" as const}];
  const missing=corners.filter(c=>!inside(c.x,c.z));
  if(missing.length!==1) return null;
  const m=missing[0];
  const nearZ=m.missingZ==="max"?maxZ-0.03:minZ+0.03;
  const nearX=m.missingX==="max"?maxX-0.03:minX+0.03;
  const column=boxes.filter(b=>nearZ>=b.z0-1e-4&&nearZ<=b.z1+1e-4);
  const row=boxes.filter(b=>nearX>=b.x0-1e-4&&nearX<=b.x1+1e-4);
  if(!column.length||!row.length) return null;
  const xCut=m.missingX==="max"?Math.max(...column.map(b=>b.x1)):Math.min(...column.map(b=>b.x0));
  const zCut=m.missingZ==="max"?Math.max(...row.map(b=>b.z1)):Math.min(...row.map(b=>b.z0));
  if(xCut<=minX+0.3||xCut>=maxX-0.3||zCut<=minZ+0.3||zCut>=maxZ-0.3) return null;
  return {minX,maxX,minZ,maxZ,missingX:m.missingX,missingZ:m.missingZ,xCut,zCut};
}
