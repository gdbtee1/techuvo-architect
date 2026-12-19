import { InteractiveDoor } from "./doors/InteractiveDoor";
import {WindowGlassMaterialV773,WindowFrameMaterialV773} from "./WindowMaterialsV773";
import { secondaryVisibleOpeningsV51 } from "../../engine/geometry/secondaryOpeningsV51";
import type { Opening, Wall } from "../../types/architecture";

/** Geometry only, in wall-local coordinates. The parent LevelWall already
 * supplies the wall midpoint, rotation, and level elevation. Never add an
 * extra door for the active level (ArchitecturalWall owns those doors). */
export default function SecondaryOpeningFixturesV51({wall,openings}:{wall:Wall;openings:Opening[]}){
  const length=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
  const valid=secondaryVisibleOpeningsV51(wall,openings);
  return <group>
    {valid.map(opening=>{
      // V43 shaped windows already have a dedicated renderer in LevelWall.
      if(opening.type==="window"&&opening.shapePoints?.length)return null;
      const x=opening.offset-length/2;
      const sill=opening.sillHeight;
      const frameWidth=opening.trimProfile==="minimal"?0.027:opening.trimProfile==="craftsman"?0.095:0.055;
      const depth=wall.thickness+0.035;
      return <group key={opening.id}>
        {opening.type==="door"&&<group position={[x,sill,0]}>
          <InteractiveDoor modelUrl={`${import.meta.env.BASE_URL}assets/doors/interior/hinged-door.glb`}
            kind="hinged" width={opening.width} height={opening.height}
            disableInteraction finish={opening.doorFinish}
            design={opening.doorDesignV48 ?? "classic"}/>
        </group>}
        {[-1,1].map(side=><mesh key={`post-${side}`} position={[x+side*opening.width/2,sill+opening.height/2,0]} castShadow>
          <boxGeometry args={[frameWidth,opening.height,depth]}/><WindowFrameMaterialV773 finish={opening.trimFinish}/>
        </mesh>)}
        <mesh position={[x,sill+opening.height,0]} castShadow>
          <boxGeometry args={[opening.width+frameWidth,frameWidth,depth]}/><WindowFrameMaterialV773 finish={opening.trimFinish}/>
        </mesh>
        {opening.trimProfile==="craftsman"&&<mesh position={[x,sill+opening.height+0.058,0]} castShadow>
          <boxGeometry args={[opening.width+0.27,0.105,depth+0.05]}/>
          <WindowFrameMaterialV773 finish={opening.trimFinish}/>
        </mesh>}
        {opening.type==="window"&&<>
          <mesh position={[x,sill+opening.height/2,0]}>
            <boxGeometry args={[Math.max(0.01,opening.width-frameWidth),Math.max(0.01,opening.height-frameWidth),0.014]}/>
            <WindowGlassMaterialV773 glazing={opening.glazing}/>
          </mesh>
          {opening.windowDivisions!==undefined&&opening.windowDivisions!=="single"&&<mesh position={[x,sill+opening.height/2,0.03]} castShadow>
            <boxGeometry args={[0.022,opening.height,depth+0.02]}/><WindowFrameMaterialV773 finish={opening.trimFinish}/>
          </mesh>}
          {opening.windowDivisions==="six-lite"&&[1,2].map(row=><mesh key={row} position={[x,sill+opening.height*row/3,0.03]} castShadow>
            <boxGeometry args={[opening.width,0.022,depth+0.02]}/><WindowFrameMaterialV773 finish={opening.trimFinish}/>
          </mesh>)}
          <mesh position={[x,sill,0]}>
            <boxGeometry args={[opening.width+frameWidth,frameWidth,depth]}/><WindowFrameMaterialV773 finish={opening.trimFinish}/>
          </mesh>
        </>}
      </group>;
    })}
  </group>;
}
