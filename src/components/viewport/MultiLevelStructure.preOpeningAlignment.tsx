import ArchitecturalSurfaceMaterial from "./ArchitecturalSurfaceMaterial";
import type { FloorPlan, BuildingLevel, Wall, Opening, ArchitecturalSpace } from "../../types/architecture";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
// TECHUVO_RAPIER_COLLIDERS_V1

// Secondary floors are rendered alongside the editable active floor. Each wall
// is cut into solids around its door/window openings; this is not a flat facade.
function LevelWall({ wall, openings, elevation }: {wall:Wall; openings:Opening[]; elevation:number}) {
  const dx=wall.end.x-wall.start.x, dz=wall.end.y-wall.start.y;
  const length=Math.hypot(dx,dz);
  if(length<0.01)return null;
  const cuts=openings.filter(o=>o.wallId===wall.id && o.width>0 && o.offset>=0 && o.offset+o.width<=length && o.sillHeight>=0 && o.sillHeight+o.height<=wall.height)
    .sort((a,b)=>a.offset-b.offset);
  const blocks:{x:number;y:number;w:number;h:number}[]=[];
  const add=(a:number,b:number,low:number,high:number)=>{if(b-a>0.005&&high-low>0.005)blocks.push({x:(a+b)/2-length/2,y:(low+high)/2,w:b-a,h:high-low});};
  let cursor=0;
  for(const o of cuts){const left=o.offset,right=o.offset+o.width;if(left<cursor)continue;
    add(cursor,left,0,wall.height);add(left,right,0,o.sillHeight);add(left,right,o.sillHeight+o.height,wall.height);cursor=right;
  }
  add(cursor,length,0,wall.height);
  return <group position={[(wall.start.x+wall.end.x)/2,elevation,(wall.start.y+wall.end.y)/2]} rotation={[0,-Math.atan2(dz,dx),0]}>
    {/* TECHUVO_WALL_COLLIDERS_V2 */}
  {blocks.map((b, i) => (
    <group key={i}>
      <mesh position={[b.x, b.y, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w, b.h, wall.thickness]} />
        <ArchitecturalSurfaceMaterial finish={wall.materialId ?? "plaster-white"} width={b.w} height={b.h} />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[b.w / 2, b.h / 2, wall.thickness / 2]}
          position={[b.x, b.y, 0]}
        />
      </RigidBody>
    </group>
  ))}
  </group>;
}

// TECHUVO_STAIRWELL_OPENINGS_V1
type FloorRect = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};

function subtractRect(
  source: FloorRect,
  opening: FloorRect
): FloorRect[] {
  const x0 = Math.max(source.minX, opening.minX);
  const x1 = Math.min(source.maxX, opening.maxX);
  const z0 = Math.max(source.minZ, opening.minZ);
  const z1 = Math.min(source.maxZ, opening.maxZ);

  if (x0 >= x1 || z0 >= z1) return [source];

  const result: FloorRect[] = [];

  if (source.minX < x0) {
    result.push({
      minX: source.minX,
      maxX: x0,
      minZ: source.minZ,
      maxZ: source.maxZ,
    });
  }

  if (x1 < source.maxX) {
    result.push({
      minX: x1,
      maxX: source.maxX,
      minZ: source.minZ,
      maxZ: source.maxZ,
    });
  }

  if (source.minZ < z0) {
    result.push({
      minX: x0,
      maxX: x1,
      minZ: source.minZ,
      maxZ: z0,
    });
  }

  if (z1 < source.maxZ) {
    result.push({
      minX: x0,
      maxX: x1,
      minZ: z1,
      maxZ: source.maxZ,
    });
  }

  return result.filter(rect =>
    rect.maxX - rect.minX > 0.02 &&
    rect.maxZ - rect.minZ > 0.02
  );
}

function SlabPiece({
  rect,
  elevation,
}: {
  rect: FloorRect;
  elevation: number;
}) {
  const width = rect.maxX - rect.minX;
  const depth = rect.maxZ - rect.minZ;
  const x = (rect.minX + rect.maxX) / 2;
  const z = (rect.minZ + rect.maxZ) / 2;

  if (width < 0.02 || depth < 0.02) return null;

  return (
    <group>
      <mesh
        position={[x, elevation - 0.12, z]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width, 0.24, depth]} />
        <meshStandardMaterial
          color="#b6b6af"
          roughness={0.94}
        />
      </mesh>

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[width / 2, 0.12, depth / 2]}
          position={[x, elevation - 0.12, z]}
        />
      </RigidBody>
    </group>
  );
}

function Slab({
  space,
  elevation,
  openings,
}: {
  space: ArchitecturalSpace;
  elevation: number;
  openings: FloorRect[];
}) {
  const isLanding = /stair landing/i.test(space.name);
  const isVoid = /stair core|grand stairwell|shaft|void|atrium/i
    .test(space.name);

  if (
    space.boundary.length < 3 ||
    (isVoid && !isLanding)
  ) {
    return null;
  }

  const xs = space.boundary.map(point => point.x);
  const zs = space.boundary.map(point => point.y);

  const initial: FloorRect = {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };

  if (
    (initial.maxX - initial.minX) *
    (initial.maxZ - initial.minZ) < 0.2
  ) {
    return null;
  }

  // Preserve explicitly defined landing surfaces.
  let pieces = [initial];

  // Generated mansion landings must have a walk-through opening.
  // The opening is also applied to the matching Rapier floor colliders.
  for (const opening of openings) {
    pieces = pieces.flatMap(piece =>
      subtractRect(piece, opening)
    );
  }

  return (
    <group>
      {pieces.map((rect, index) => (
        <SlabPiece
          key={index}
          rect={rect}
          elevation={elevation}
        />
      ))}
    </group>
  );
}

function staircaseOpening(
  stair: import("../../types/architecture").ArchitecturalStaircase
): FloorRect {
  const width = Math.max(0.7, stair.width);
  const length = Math.max(1.8, stair.length);

  const halfWidth = stair.type === "u-shaped"
    ? width + 0.15
    : width / 2 + 0.15;

  const halfLength = length / 2 + 0.15;

  // Conservative axis-aligned bounding box.
  // Rotation-aware polygon cutting is a later refinement.
  const angle = -stair.rotation * Math.PI / 180;

  const extentX =
    Math.abs(Math.cos(angle)) * halfWidth +
    Math.abs(Math.sin(angle)) * halfLength;

  const extentZ =
    Math.abs(Math.sin(angle)) * halfWidth +
    Math.abs(Math.cos(angle)) * halfLength;

  return {
    minX: stair.position.x - extentX,
    maxX: stair.position.x + extentX,
    minZ: stair.position.y - extentZ,
    maxZ: stair.position.y + extentZ,
  };
}

function LevelShell({
  level,
  openings,
}: {
  level: BuildingLevel;
  openings: FloorRect[];
}) {
  return <group>
    {(level.spaces??[]).filter(s=>s.visible).map(s=><Slab key={s.id} space={s} elevation={level.elevation} openings={openings}/>)}
    {level.walls.map(w=><LevelWall key={w.id} wall={w} openings={level.openings} elevation={level.elevation}/>)}
  </group>;
}
export default function MultiLevelStructure({plan,explore}:{plan:FloorPlan;explore:boolean}){
  // Explore keeps the entire multi-story building visible.
  // The active floor is rendered by the main viewport.
  void explore;
  if(!plan.levels || plan.levels.length<2)return null;
  return (
    <group>
      {plan.levels
        .filter(level => level.id !== plan.activeLevelId)
        .map(level => {
          const lowerLevels = plan.levels!.filter(
            candidate =>
              candidate.elevation < level.elevation &&
              candidate.elevation + candidate.height >=
                level.elevation - 0.15
          );

          const openings = lowerLevels.flatMap(lower => {
            const editable = (lower.staircases ?? [])
              .filter(stair =>
                stair.visible &&
                stair.destinationLevelId === level.id
              )
              .map(staircaseOpening);

            const generated = (lower.spaces ?? [])
              .filter(space =>
                /grand stairwell/i.test(space.name) &&
                space.boundary.length >= 3
              )
              .map(space => {
                const xs = space.boundary.map(p => p.x);
                const zs = space.boundary.map(p => p.y);
                const minX = Math.min(...xs);
                const maxX = Math.max(...xs);
                const minZ = Math.min(...zs);
                const maxZ = Math.max(...zs);
                const width = maxX - minX;

                // Opening over the ascending return flight.
                return {
                  minX: minX + width / 2,
                  maxX,
                  minZ,
                  maxZ
                };
              });

            return [...editable, ...generated];
          });

          return (
            <LevelShell
              key={level.id}
              level={level}
              openings={openings}
            />
          );
        })}
    </group>
  );
}
