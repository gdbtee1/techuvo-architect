
import type {Point2D, Wall} from "../../types/architecture";

// TECHUVO_WALL_JUNCTION_GEOMETRY_V8016B35

const EPS = 0.000001;

type Endpoint = "start" | "end";

const add = (a:Point2D,b:Point2D):Point2D =>
  ({x:a.x+b.x,y:a.y+b.y});

const sub = (a:Point2D,b:Point2D):Point2D =>
  ({x:a.x-b.x,y:a.y-b.y});

const scale = (p:Point2D,s:number):Point2D =>
  ({x:p.x*s,y:p.y*s});

const cross = (a:Point2D,b:Point2D):number =>
  a.x*b.y-a.y*b.x;

const length = (p:Point2D):number =>
  Math.hypot(p.x,p.y);

const normal = (p:Point2D):Point2D =>
  ({x:-p.y,y:p.x});

function direction(
  wall:Wall,
  endpoint:Endpoint
):Point2D|null {

  const origin = wall[endpoint];

  const other = endpoint === "start"
    ? wall.end
    : wall.start;

  const d = sub(other,origin);
  const size = length(d);

  if (!Number.isFinite(size) || size < EPS)
    return null;

  return scale(d,1/size);
}

export type WallCornerV35 = {
  joint:Point2D;
  outerA:Point2D;
  outerB:Point2D;
  miter:Point2D;
  footprint:Point2D[];
  height:number;
  wallAId:string;
  wallBId:string;
};

export function resolveWallCornerV35(
  a:Wall,
  aEnd:Endpoint,
  b:Wall,
  bEnd:Endpoint
):WallCornerV35|null {

  if (a.id === b.id) return null;

  // Curved walls require tangent-aware joins.
  if (a.curveControl || b.curveControl)
    return null;

  if (
    !Number.isFinite(a.thickness) ||
    !Number.isFinite(b.thickness) ||
    !Number.isFinite(a.height) ||
    !Number.isFinite(b.height) ||
    a.thickness <= EPS ||
    b.thickness <= EPS ||
    a.height <= EPS ||
    b.height <= EPS
  ) return null;

  const joint = a[aEnd];

  // Do not silently bridge disconnected walls.
  if (length(sub(joint,b[bEnd])) > EPS)
    return null;

  const u = direction(a,aEnd);
  const v = direction(b,bEnd);

  if (!u || !v) return null;

  const determinant = cross(u,v);

  // Reject parallel or nearly parallel walls.
  if (Math.abs(determinant) < 0.05)
    return null;

  const orientation = Math.sign(determinant);

  const halfA = a.thickness/2;
  const halfB = b.thickness/2;

  const outerA = add(
    joint,
    scale(normal(u),-orientation*halfA)
  );

  const outerB = add(
    joint,
    scale(normal(v),orientation*halfB)
  );

  // Intersect the actual offset wall boundaries.
  const difference = sub(outerB,outerA);

  const t = cross(difference,v)/determinant;
  const s = cross(difference,u)/determinant;

  // Reject joins that need a more complex
  // clipping solution rather than a corner fill.
  if (t > EPS || s > EPS) return null;

  const miter = add(outerA,scale(u,t));

  const limit = 4*Math.max(halfA,halfB);

  if (
    !Number.isFinite(miter.x) ||
    !Number.isFinite(miter.y) ||
    length(sub(miter,joint)) > limit
  ) return null;

  return {
    joint,
    outerA,
    outerB,
    miter,
    footprint:[joint,outerA,miter,outerB],
    height:Math.min(a.height,b.height),
    wallAId:a.id,
    wallBId:b.id
  };
}
