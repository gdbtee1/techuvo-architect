import { lRoofFromSpaces, type LRoof } from "../../../engine/roof/detectLRoof";
import AdvancedRoofMesh from "./AdvancedRoofMesh";
import AdaptiveRoofMesh from "./AdaptiveRoofMesh";
import AdaptiveRoofShell from "./AdaptiveRoofShell";
import AdaptiveGableWalls from "./AdaptiveGableWalls";
import AdaptiveShedWalls from "./AdaptiveShedWalls";
import { useMemo, useEffect } from "react";
import { useTexture } from "@react-three/drei";
import { ROOF_PBR_FINISHES, type RoofPbrAssetId } from "../../../data/roofPbrFinishes";
import * as THREE from "three";
import type { FloorPlan, RoofConfig } from "../../../types/architecture";

interface Props { plan: FloorPlan; visible?: boolean }

const FINISH_COLORS: Record<RoofConfig["finish"], string> = {
  "shingle-charcoal": "#42484b",
  "shingle-weathered": "#77736d",
  "metal-black": "#252d32",
  "metal-bronze": "#695849",
  "clay-terracotta": "#b45b40",
  "slate-gray": "#626b70",
};

// Simple roof planes on a rectangular envelope. More complex polygon unions/valleys
// must be solved separately rather than approximating them with overlapping boxes.
// World-space planar mapping: sloped surfaces use real roof-plane distances,
// not triangle indices, so each quad receives continuous UV coordinates.
function roofGeometry(points: [number,number,number][]) {
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const start = new THREE.Vector3(...points[0]);
  const along = new THREE.Vector3(...points[1]).sub(start).normalize();
  const normal = new THREE.Vector3(...points[1]).sub(start)
    .cross(new THREE.Vector3(...points[2]).sub(start)).normalize();
  const across = new THREE.Vector3().crossVectors(normal, along).normalize();
  for (let i=1; i<points.length-1; i++) {
    for (const point of [points[0],points[i],points[i+1]]) {
      const vec=new THREE.Vector3(...point).sub(start);
      positions.push(...point); uvs.push(vec.dot(along),vec.dot(across));
    }
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.computeVertexNormals();
  return geometry;
}

function ScannedRoofSurface({points, assetId, tint, scale, metal}: {
  points:[number,number,number][];assetId:RoofPbrAssetId;tint:string;scale:number;metal:boolean;
}) {
  const base=import.meta.env.BASE_URL;
  const paths = ['color','normal','roughness'].map(kind=>`${base}material-library/assets/${assetId}/${kind}.jpg`) as [string,string,string];
  const textures=useTexture(paths);
  const geometry=useMemo(()=>roofGeometry(points),[points]);
  const maps=useMemo(()=>textures.map((source,index)=>{
    const map=source.clone(); map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.repeat.set(1/scale,1/scale); map.anisotropy=8;
    if(index===0) map.colorSpace=THREE.SRGBColorSpace;
    map.needsUpdate=true;return map;
  }),[textures,scale]);
  useEffect(()=>()=>{geometry.dispose();maps.forEach(map=>map.dispose())},[geometry,maps]);
  return <mesh geometry={geometry} castShadow receiveShadow>
    <meshStandardMaterial map={maps[0]} normalMap={maps[1]} roughnessMap={maps[2]}
      color={tint} roughness={metal?.55:.9} metalness={metal?.55:0}
      side={THREE.DoubleSide} />
  </mesh>;
}

function RoofSurface({ points, color, metalness = 0 }: {
  points: [number, number, number][]; color: string; metalness?: number;
}) {
  const geometry = useMemo(() => {
    const positions: number[] = [];
    for (let i = 1; i < points.length - 1; i++) {
      positions.push(...points[0], ...points[i], ...points[i + 1]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }, [points]);
  return <mesh geometry={geometry} castShadow receiveShadow>
    <meshStandardMaterial color={color} roughness={metalness ? 0.44 : 0.86}
      metalness={metalness} side={THREE.DoubleSide} />
  </mesh>;
}

function RoofEdge({ a, b, color = "#d8d4ca" }: {
  a: [number,number,number]; b: [number,number,number]; color?: string;
}) {
  const v = new THREE.Vector3(...a);
  const w = new THREE.Vector3(...b);
  const direction = w.clone().sub(v);
  const length = direction.length();
  if (length < 0.001) return null;
  const midpoint = v.clone().add(w).multiplyScalar(0.5);
  const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), direction.normalize());
  return <mesh position={midpoint.toArray()} quaternion={rotation} castShadow>
    <boxGeometry args={[0.1,length,0.12]} />
    <meshStandardMaterial color={color} roughness={0.8} />
  </mesh>;
}


// For orthogonal L-shaped generated houses, use the actual occupied wings
// rather than the overall bounding rectangle. A shared height field avoids
// overlapping roof meshes; this is a preview roof, not a construction solver.
function createLRoofGeometry(shape:LRoof,eave:number,pitch:number,overhang:number) {
  const geometry=new THREE.BufferGeometry();
  const pos:number[]=[], uv:number[]=[];
  const step=0.35;
  const {minX,maxX,minZ,maxZ,xCut,zCut,missingX,missingZ}=shape;
  const vx0=missingX==="max"?minX:xCut, vx1=missingX==="max"?xCut:maxX;
  const hz0=missingZ==="max"?minZ:zCut, hz1=missingZ==="max"?zCut:maxZ;
  const x0=minX-overhang,x1=maxX+overhang,z0=minZ-overhang,z1=maxZ+overhang;
  const slope=Math.tan(pitch*Math.PI/180);
  const vertical=(x:number,z:number)=>x>=vx0-overhang&&x<=vx1+overhang&&z>=z0&&z<=z1;
  const horizontal=(x:number,z:number)=>z>=hz0-overhang&&z<=hz1+overhang&&x>=x0&&x<=x1;
  const valid=(x:number,z:number)=>vertical(x,z)||horizontal(x,z);
  const height=(x:number,z:number)=>{
    const a=vertical(x,z)?Math.max(0,Math.min(x-(vx0-overhang),(vx1+overhang)-x))*slope:-Infinity;
    const b=horizontal(x,z)?Math.max(0,Math.min(z-(hz0-overhang),(hz1+overhang)-z))*slope:-Infinity;
    return eave+Math.max(0,a,b);
  };
  // Align the tessellation to the actual boundaries of both roof wings.
  // An arbitrary regular grid can straddle the concave corner and drop a
  // triangle, exposing an unintended gap in the roof covering.
  function axes(start:number,end:number,breaks:number[]) {
    const bounds=[start,...breaks.filter(v=>v>start+1e-6&&v<end-1e-6),end]
      .sort((a,b)=>a-b)
      .filter((v,i,arr)=>i===0||v-arr[i-1]>1e-6);
    const result:number[]=[bounds[0]];
    for(let k=0;k<bounds.length-1;k++) {
      const lo=bounds[k], hi=bounds[k+1];
      const count=Math.max(1,Math.ceil((hi-lo)/step));
      for(let j=1;j<=count;j++) result.push(lo+(hi-lo)*j/count);
    }
    return result;
  }
  const xs=axes(x0,x1,[vx0-overhang,vx1+overhang]);
  const zs=axes(z0,z1,[hz0-overhang,hz1+overhang]);
  // Every cell is now fully inside or fully outside the union of the two
  // orthogonal wings, including their overhangs.
  function triangle(pts:[number,number][]) {
    for(const [x,z] of pts) {pos.push(x,height(x,z),z);uv.push(x,z);}
  }
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++) {
    const xa=xs[i],xb=xs[i+1],za=zs[j],zb=zs[j+1];
    if(!valid((xa+xb)/2,(za+zb)/2)) continue;
    const a:[number,number]=[xa,za],b:[number,number]=[xb,za];
    const c:[number,number]=[xb,zb],d:[number,number]=[xa,zb];
    triangle([a,b,c]);triangle([a,c,d]);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  return geometry;
}
function LRoofSurface({shape,eave,pitch,overhang,pbr,color,metalness}:{
  shape:LRoof;eave:number;pitch:number;overhang:number;
  pbr:typeof ROOF_PBR_FINISHES[number]|undefined;color:string;metalness:number;
}) {
  const geometry=useMemo(()=>createLRoofGeometry(shape,eave,pitch,overhang),[shape,eave,pitch,overhang]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return pbr?<LRoofTextured geometry={geometry} pbr={pbr}/>:<mesh geometry={geometry} castShadow receiveShadow>
    <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={.82} metalness={metalness}/>
  </mesh>;
}
function LRoofTextured({geometry,pbr}:{geometry:THREE.BufferGeometry;pbr:typeof ROOF_PBR_FINISHES[number]}) {
  const base=import.meta.env.BASE_URL;
  const textures=useTexture(['color','normal','roughness'].map(k=>`${base}material-library/assets/${pbr.assetId}/${k}.jpg`));
  const maps=useMemo(()=>textures.map((t,i)=>{
    const v=t.clone();v.wrapS=v.wrapT=THREE.RepeatWrapping;
    v.repeat.set(1/pbr.scale,1/pbr.scale);v.anisotropy=8;
    if(i===0)v.colorSpace=THREE.SRGBColorSpace;
    v.needsUpdate=true;return v;
  }),[textures,pbr.scale]);
  useEffect(()=>()=>maps.forEach(m=>m.dispose()),[maps]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial
    map={maps[0]} normalMap={maps[1]} roughnessMap={maps[2]} color={pbr.tint}
    roughness={pbr.metal?.55:.9} metalness={pbr.metal?.55:0} side={THREE.DoubleSide}/></mesh>;
}

export default function ArchitecturalRoof({ plan, visible = true }: Props) {
  // A roof belongs above the highest occupied level, not the editor's active level.
  // Each level's walls are local-height meshes elevated by level.elevation.
  const roofLevel = [...(plan.levels ?? [])]
    .filter(level => level.walls.length > 0)
    .sort((a,b) => (b.elevation + Math.max(0,...b.walls.map(w=>w.height))) -
      (a.elevation + Math.max(0,...a.walls.map(w=>w.height))))[0];
  const roofWalls = roofLevel?.walls ?? plan.walls;
  const roofBaseElevation = roofLevel?.elevation ?? 0;
  const roofSpaces = roofLevel?.spaces ?? plan.spaces;
  const eaveHeight = roofBaseElevation + Math.max(2.7,...roofWalls.map(w=>w.height));
  const roofPlan = { ...plan, walls: roofWalls, spaces: roofSpaces };
  const config = plan.roof;
  const style = config?.style ?? "gable";
  const pitch = Math.min(60, Math.max(2, config?.pitch ?? 29));
  const overhang = Math.min(1.5, Math.max(0, config?.overhang ?? 0.42));
  const direction = config?.ridgeDirection ?? "auto";
  const finish = config?.finish ?? "shingle-charcoal";
  const pbr = ROOF_PBR_FINISHES.find(item=>item.id===config?.pbrMaterialId);
  const customOutline=config?.footprint;
  const model = useMemo(() => {
    if (!roofWalls.length) return null;
    if (style === "flat" && customOutline && customOutline.length >= 3) {
      const eave=eaveHeight;
      const polygon=customOutline.map(p=>new THREE.Vector2(p.x,p.y));
      const triangles=THREE.ShapeUtils.triangulateShape(polygon,[]);
      const faces: [number,number,number][][]=triangles.map(tri=>tri.map(i=>[polygon[i].x,eave,polygon[i].y] as [number,number,number]));
      const edges: [[number,number,number],[number,number,number]][]=customOutline.map((point,i)=>[
        [point.x,eave,point.y],[customOutline[(i+1)%customOutline.length].x,eave,customOutline[(i+1)%customOutline.length].y]
      ]);
      return {faces,edges};
    }
    const points = roofWalls.flatMap(w => [w.start, w.end]);
    const minX = Math.min(...points.map(p=>p.x)) - overhang;
    const maxX = Math.max(...points.map(p=>p.x)) + overhang;
    const minZ = Math.min(...points.map(p=>p.y)) - overhang;
    const maxZ = Math.max(...points.map(p=>p.y)) + overhang;
    const width = maxX-minX, depth=maxZ-minZ;
    if (width < 0.1 || depth < 0.1) return null;
    const eave = eaveHeight;
    const alongZ = direction === "z" || (direction === "auto" && width <= depth);
    const rise = Math.tan(pitch * Math.PI / 180) * (alongZ ? width : depth) / 2;
    // Local rectangle corners, counterclockwise when viewed above.
    const A: [number,number,number] = [minX,eave,minZ];
    const B: [number,number,number] = [maxX,eave,minZ];
    const C: [number,number,number] = [maxX,eave,maxZ];
    const D: [number,number,number] = [minX,eave,maxZ];
    const faces: [number,number,number][][] = [];
    const edges: [[number,number,number],[number,number,number]][] = [];
    if (style === "flat") {
      faces.push([A,B,C,D]);
      edges.push([A,B],[B,C],[C,D],[D,A]);
    } else if (style === "shed") {
      if (alongZ) {
        const highB: [number,number,number] = [maxX,eave+rise*2,minZ];
        const highC: [number,number,number] = [maxX,eave+rise*2,maxZ];
        faces.push([A,highB,highC,D]);
        edges.push([A,highB],[highB,highC],[highC,D],[D,A]);
      } else {
        const highC: [number,number,number] = [maxX,eave+rise*2,maxZ];
        const highD: [number,number,number] = [minX,eave+rise*2,maxZ];
        faces.push([A,B,highC,highD]);
        edges.push([A,B],[B,highC],[highC,highD],[highD,A]);
      }
    } else if (style === "gable") {
      if (alongZ) {
        const R1: [number,number,number] = [(minX+maxX)/2,eave+rise,minZ];
        const R2: [number,number,number] = [(minX+maxX)/2,eave+rise,maxZ];
        faces.push([A,R1,R2,D],[R1,B,C,R2]);
        edges.push([A,R1],[R1,B],[D,R2],[R2,C],[R1,R2],[A,D],[B,C]);
      } else {
        const R1: [number,number,number] = [minX,eave+rise,(minZ+maxZ)/2];
        const R2: [number,number,number] = [maxX,eave+rise,(minZ+maxZ)/2];
        faces.push([A,B,R2,R1],[R1,R2,C,D]);
        edges.push([A,R1],[R1,D],[B,R2],[R2,C],[R1,R2],[A,B],[D,C]);
      }
    } else { // Hip, using a centered ridge and four convergent faces.
      if (alongZ) {
        const halfRidge = Math.max(0,(depth-width)/2);
        const z1=(minZ+maxZ)/2-halfRidge, z2=(minZ+maxZ)/2+halfRidge;
        const R1: [number,number,number] = [(minX+maxX)/2,eave+rise,z1];
        const R2: [number,number,number] = [(minX+maxX)/2,eave+rise,z2];
        faces.push([A,B,R1],[B,C,R2,R1],[C,D,R2],[D,A,R1,R2]);
        edges.push([A,R1],[B,R1],[C,R2],[D,R2],[R1,R2]);
      } else {
        const halfRidge=Math.max(0,(width-depth)/2);
        const x1=(minX+maxX)/2-halfRidge, x2=(minX+maxX)/2+halfRidge;
        const R1: [number,number,number] = [x1,eave+rise,(minZ+maxZ)/2];
        const R2: [number,number,number] = [x2,eave+rise,(minZ+maxZ)/2];
        faces.push([A,B,R2,R1],[B,C,R2],[C,D,R1,R2],[D,A,R1]);
        edges.push([A,R1],[D,R1],[B,R2],[C,R2],[R1,R2]);
      }
      edges.push([A,B],[B,C],[C,D],[D,A]);
    }
    return {faces,edges};
  }, [roofWalls, eaveHeight, style, pitch, overhang, direction, customOutline]);
  const lFootprint = useMemo(()=>lRoofFromSpaces(roofPlan),[roofSpaces]);
  // L houses use a connected, footprint-aware roof surface. Other shapes
  // retain the existing generator; arbitrary valleys are future work.

  // TECHUVO_ADAPTIVE_PITCHED_V1
  // Flat, gable and shed roofs follow the current wall footprint.
  // Hip and advanced multi-section roof solvers remain unchanged.
  if (
    visible &&
    !customOutline &&
    (style === "flat" || style === "gable" || style === "shed" || style === "hip")
  ) {
    return (
      <>
        {/* TECHUVO_ROOF_SHELL_V1 */}
        <AdaptiveRoofShell
          walls={roofWalls}
          elevation={eaveHeight}
          style={style}
          pitch={pitch}
          direction={direction === "z" ? "z" : "x"}
          thickness={0.18}
          color={FINISH_COLORS[finish]}
        />
        <AdaptiveRoofMesh
          walls={roofWalls}
          elevation={eaveHeight}
          color={FINISH_COLORS[finish]}
          style={style}
          pitch={pitch}
          direction={direction === "z" ? "z" : "x"}
        />
        {/* TECHUVO_GABLE_INFILL_V1 */}
        {/* TECHUVO_SHED_INFILL_V1 */}
        {style === "shed" && (
          <AdaptiveShedWalls
            walls={roofWalls}
            eave={eaveHeight}
            pitch={pitch}
            direction={direction === "z" ? "z" : "x"}
          />
        )}
        {style === "gable" && (
          <AdaptiveGableWalls
            walls={roofWalls}
            eave={eaveHeight}
            pitch={pitch}
            direction={direction === "z" ? "z" : "x"}
          />
        )}
      </>
    );
  }

  if (visible && config?.experimentalSectionSolver && plan.walls.length)
    return <AdvancedRoofMesh plan={plan} shape={lFootprint}/>;
  if (visible && lFootprint && style === "gable" && !customOutline) {
    return <LRoofSurface shape={lFootprint} eave={eaveHeight}
      pitch={pitch} overhang={overhang} pbr={pbr}
      color={FINISH_COLORS[finish]} metalness={finish.startsWith("metal-")?.65:0}/>;
  }
  if (!visible || !model) return null;
  return <group>
    {model.faces.map((points,i)=>pbr
      ? <ScannedRoofSurface key={`${i}-${pbr.id}`} points={points} assetId={pbr.assetId}
          tint={pbr.tint} scale={pbr.scale} metal={pbr.metal}/>
      : <RoofSurface key={i} points={points} color={FINISH_COLORS[finish]}
          metalness={finish.startsWith("metal-") ? 0.65 : 0} />)}
    {model.edges.map(([a,b],i)=><RoofEdge key={i} a={a} b={b} />)}
  </group>;
}
