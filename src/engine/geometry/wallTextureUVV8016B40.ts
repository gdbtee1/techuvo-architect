
// TECHUVO_PHYSICAL_WALL_UV_V8016B40

import type {Point2D} from "../../types/architecture";

export function wallUVAxisV40(
  a:Point2D,
  b:Point2D
) {
  const dx=b.x-a.x;
  const dy=b.y-a.y;
  const length=Math.hypot(dx,dy);

  if(length<0.000001)
    return {x:1,y:0,direction:1};

  // Deterministic orientation even when wall
  // endpoints are reversed.
  const dominant=Math.abs(dx)>=Math.abs(dy)
    ? dx : dy;

  const direction=dominant<0?-1:1;

  return {
    x:direction*dx/length,
    y:direction*dy/length,
    direction
  };
}

export function wallUVCenterV40(
  a:Point2D,
  b:Point2D,
  sectionX:number,
  sectionY:number
) {
  const axis=wallUVAxisV40(a,b);

  return {
    u:((a.x+b.x)/2)*axis.x+
      ((a.y+b.y)/2)*axis.y+
      sectionX*axis.direction,
    v:sectionY,
    direction:axis.direction
  };
}

export function physicalWallUVV40(
  x:number,
  y:number,
  u:number,
  v:number,
  direction=1
):[number,number] {
  return [
    u+x*direction,
    v+y
  ];
}
