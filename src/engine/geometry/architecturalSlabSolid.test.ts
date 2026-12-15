import {describe,it,expect} from "vitest";
import {createArchitecturalSlabSolid} from "./architecturalSlabSolid";
import {createArchitecturalCeilingSurface} from "./architecturalCeilingGeometry";
const rect=(x0:number,z0:number,x1:number,z1:number)=>[
  {x:x0,y:z0},{x:x1,y:z0},{x:x1,y:z1},{x:x0,y:z1}
];
function topTriangles(geometry:ReturnType<typeof createArchitecturalSlabSolid>){
  const p=geometry.getAttribute("position");
  return Array.from({length:Math.floor(p.count/3)},(_,i)=>[0,1,2].map(k=>({
    x:p.getX(i*3+k),y:p.getY(i*3+k),z:p.getZ(i*3+k)
  }))).filter(tri=>tri.every(p=>Math.abs(p.y)<1e-6));
}
describe("shared architectural slab / ceiling geometry",()=>{
  it("does not fill a nonrectangular reentrant wing",()=>{
    const poly=[{x:0,y:0},{x:8,y:0},{x:8,y:3},{x:3,y:3},{x:3,y:7},{x:0,y:7}];
    const g=createArchitecturalSlabSolid(poly,[]);
    expect(topTriangles(g).length).toBeGreaterThan(0);
    for(const t of topTriangles(g)){
      const x=t.reduce((s,p)=>s+p.x,0)/3;
      const z=t.reduce((s,p)=>s+p.z,0)/3;
      expect(x>3.01&&z>3.01).toBe(false);
    }
    g.dispose();
  });
  it("cuts the stairwell from rendered AND collider geometry",()=>{
    const hole={minX:4,maxX:6,minZ:4,maxZ:7};
    const g=createArchitecturalSlabSolid(rect(0,0,10,10),[hole]);
    for(const t of topTriangles(g)){
      const x=t.reduce((s,p)=>s+p.x,0)/3;
      const z=t.reduce((s,p)=>s+p.z,0)/3;
      expect(x>hole.minX+1e-4&&x<hole.maxX-1e-4&&z>hole.minZ+1e-4&&z<hole.maxZ-1e-4).toBe(false);
    }
    expect(topTriangles(g).length).toBeGreaterThan(0);
    g.dispose();
  });
  it("exposes lower floor ceiling only outside the upper footprint",()=>{
    const g=createArchitecturalCeilingSurface(rect(0,0,10,10),[rect(0,0,5,10)],[]);
    const p=g.getAttribute("position");
    expect(p.count).toBeGreaterThan(0);
    for(let i=0;i+2<p.count;i+=3){
      const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3;
      expect(x).toBeGreaterThanOrEqual(5-1e-5);
    }
    g.dispose();
  });
});
