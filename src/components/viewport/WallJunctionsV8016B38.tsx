import WallPlaneGeometryV8016B40 from "./WallPlaneGeometryV8016B40";
import {wallUVCenterV40} from "../../engine/geometry/wallTextureUVV8016B40";

// TECHUVO_WALL_JUNCTION_RENDERING_V8016B38

import {useMemo} from "react";
import {RigidBody,CuboidCollider} from "@react-three/rapier";
import * as THREE from "three";

import type {
  Wall,
  Opening,
  Point2D,
  WallMaterialId
} from "../../types/architecture";

import {
  resolveWallCornerV35
} from "../../engine/geometry/wallJunctionGeometryV8016B35";

import ArchitecturalSurfaceMaterial from "./ArchitecturalSurfaceMaterial";

type End = "start" | "end";

const distance = (a:Point2D,b:Point2D) =>
  Math.hypot(a.x-b.x,a.y-b.y);

function segmentDistance(p:Point2D,w:Wall) {
  const dx=w.end.x-w.start.x;
  const dy=w.end.y-w.start.y;
  const n=dx*dx+dy*dy;

  if(n<1e-10) return distance(p,w.start);

  const t=Math.max(0,Math.min(1,
    ((p.x-w.start.x)*dx+
     (p.y-w.start.y)*dy)/n
  ));

  return distance(p,{
    x:w.start.x+t*dx,
    y:w.start.y+t*dy
  });
}

function faceFinish(
  wall:Wall,
  outer:Point2D,
  joint:Point2D
):WallMaterialId {

  const dx=wall.end.x-wall.start.x;
  const dy=wall.end.y-wall.start.y;

  const side=
    -dy*(outer.x-joint.x)+
     dx*(outer.y-joint.y);

  return wall.faceFinishesV73O?.[
    side>=0?"positive":"negative"
  ] ?? wall.materialId ?? "plaster-white";
}

function nearOpening(
  wall:Wall,
  end:End,
  openings:Opening[],
  clearance:number
) {
  const length=distance(wall.start,wall.end);

  return openings.some(o=>{
    if(o.wallId!==wall.id) return false;

    const from=end==="start"
      ? o.offset-o.width/2
      : length-o.offset-o.width/2;

    return from<clearance;
  });
}

function CornerFace({
  a,b,height,finish
}:{
  a:Point2D;
  b:Point2D;
  height:number;
  finish:WallMaterialId;
}) {

  const width=distance(a,b);

  const physicalUV=new URLSearchParams(
    window.location.search
  ).get("wallUVAudit")==="physical";

  const uv=wallUVCenterV40(a,b,0,height/2);

  if(width<0.001) return null;

  return <mesh
    position={[
      (a.x+b.x)/2,
      height/2,
      (a.y+b.y)/2
    ]}
    rotation={[
      0,
      -Math.atan2(b.y-a.y,b.x-a.x),
      0
    ]}
    receiveShadow
    castShadow
  >
    <WallPlaneGeometryV8016B40
      width={width}
      height={height}
      u={uv.u}
      v={uv.v}
      direction={uv.direction}
      enabled={physicalUV}
    />
    <ArchitecturalSurfaceMaterial
      finish={finish}
      width={width}
      height={height}
      worldUV={physicalUV}
      side={THREE.DoubleSide}
    />
  </mesh>;
}

// TECHUVO_SOLID_JUNCTION_V8016B39

function CornerSolidV39({
  joint,outerA,outerB,miter,height,finish
}:{
  joint:Point2D;
  outerA:Point2D;
  outerB:Point2D;
  miter:Point2D;
  height:number;
  finish:WallMaterialId;
}) {
  const width=distance(outerA,miter);
  const depth=distance(outerB,miter);

  if(width<0.001||depth<0.001)
    return null;

  const cx=(joint.x+miter.x)/2;
  const cz=(joint.y+miter.y)/2;

  const rotation=-Math.atan2(
    miter.y-outerA.y,
    miter.x-outerA.x
  );

  return <group name="v39:closed-corner">

    {/* Close the two internal boundaries. */}
    <CornerFace
      a={joint}
      b={outerA}
      height={height}
      finish={finish}
    />

    <CornerFace
      a={joint}
      b={outerB}
      height={height}
      finish={finish}
    />

    {/* Close top and bottom boundaries. */}
    <group
      position={[cx,0,cz]}
      rotation={[0,rotation,0]}
    >
      {[0,height].map(y=><mesh
        key={y}
        position={[0,y,0]}
        rotation={[-Math.PI/2,0,0]}
        receiveShadow
      >
        <planeGeometry args={[width,depth]}/>
        <ArchitecturalSurfaceMaterial
          finish={finish}
          width={width}
          height={depth}
          side={THREE.DoubleSide}
        />
      </mesh>)}

      {/* Match the calculated corner footprint. */}
      <RigidBody
        type="fixed"
        colliders={false}
        position={[0,height/2,0]}
      >
        <CuboidCollider
          args={[width/2,height/2,depth/2]}
        />
      </RigidBody>
    </group>
  </group>;
}

export default function WallJunctionsV8016B38({
  walls,openings,elevation=0
}:{
  walls:Wall[];
  openings:Opening[];
  elevation?:number;
}) {

  const junctionMode=new URLSearchParams(
    window.location.search
  ).get("junctionAudit");

  const solid=junctionMode==="solid";

  const enabled=
    junctionMode==="on"||solid;

  const corners=useMemo(()=>{

    if(!enabled) return [];

    const ends=["start","end"] as const;

    const result: {
      id:string;
      joint:Point2D;
      outerA:Point2D;
      outerB:Point2D;
      miter:Point2D;
      height:number;
      finishA:WallMaterialId;
      finishB:WallMaterialId;
    }[]=[];

    for(let i=0;i<walls.length;i++){
      for(let j=i+1;j<walls.length;j++){

        const a=walls[i];
        const b=walls[j];

        if(a.curveControl||b.curveControl)
          continue;

        if(a.sculptCutsV73Q7?.length||
           b.sculptCutsV73Q7?.length)
          continue;

        // Initial visual integration:
        // ordinary right-angle, equal-height walls.

        if(Math.abs(a.height-b.height)>0.001)
          continue;

        const ax=a.end.x-a.start.x;
        const ay=a.end.y-a.start.y;
        const bx=b.end.x-b.start.x;
        const by=b.end.y-b.start.y;

        const size=
          Math.hypot(ax,ay)*Math.hypot(bx,by);

        if(size<1e-8) continue;

        if(Math.abs((ax*bx+ay*by)/size)>0.001)
          continue;

        for(const ae of ends){
          for(const be of ends){

            const corner=resolveWallCornerV35(
              a,ae,b,be
            );

            if(!corner) continue;

            const clearance=2*Math.max(
              a.thickness,b.thickness
            );

            // Avoid obstructing nearby openings.

            if(nearOpening(a,ae,openings,clearance)||
               nearOpening(b,be,openings,clearance))
              continue;

            // Do not approximate complex intersections.

            const complex=walls.some(w=>
              w.id!==a.id&&w.id!==b.id&&
              segmentDistance(corner.joint,w)<
                clearance+w.thickness/2
            );

            if(complex) continue;

            result.push({
              id:a.id+"/"+ae+"/"+b.id+"/"+be,
              joint:corner.joint,
              outerA:corner.outerA,
              outerB:corner.outerB,
              miter:corner.miter,
              height:corner.height,
              finishA:faceFinish(
                a,corner.outerA,corner.joint
              ),
              finishB:faceFinish(
                b,corner.outerB,corner.joint
              )
            });
          }
        }
      }
    }

    return result;

  },[walls,openings,enabled]);

  if(!enabled) return null;

  return <group
    name="Techuvo wall junction preview V38"
    position={[0,elevation,0]}
  >
    {corners.map(c=><group key={c.id}>

      {solid&&<CornerSolidV39
        joint={c.joint}
        outerA={c.outerA}
        outerB={c.outerB}
        miter={c.miter}
        height={c.height}
        finish={c.finishA}
      />}
      <CornerFace
        a={c.outerA}
        b={c.miter}
        height={c.height}
        finish={c.finishA}
      />
      <CornerFace
        a={c.miter}
        b={c.outerB}
        height={c.height}
        finish={c.finishB}
      />
    </group>)}
  </group>;
}
