import { describe, expect, it } from "vitest";
import type { ArchitecturalSpace, Wall } from "../../types/architecture";
import { detectPlanarRooms } from "./planarRooms";
import { uncoveredWalkableRoomsV60 } from "./walkableFloorCoverageV60";

const wall = (id:string,x:number,z:number,ex:number,ez:number): Wall => ({
  id,start:{x,y:z},end:{x:ex,y:ez},height:2.8,thickness:.15,
});
const square = [
  wall("s",0,0,3,0), wall("e",3,0,3,3),
  wall("n",3,3,0,3), wall("w",0,3,0,0),
];
const boundary = [{x:0,y:0},{x:3,y:0},{x:3,y:3},{x:0,y:3}];
const space = (kind:ArchitecturalSpace["kind"], name="Kitchen"): ArchitecturalSpace => ({
  id:"saved",name,kind,boundary,visible:true,elevation:0,
  floor:{materialId:"oak-natural",rotation:0,scale:1},
});
describe("V60 geometry parity for detected fallback floors",()=>{
  const detected=detectPlanarRooms(square);
  it("does not create floors for unclosed geometry",()=>{
    expect(uncoveredWalkableRoomsV60(detectPlanarRooms(square.slice(0,3)),[])).toHaveLength(0);
  });
  it("creates a fallback when a customer closes an unpainted room",()=>{
    expect(uncoveredWalkableRoomsV60(detected,[])).toHaveLength(1);
  });
  it("does not overlap a saved finished floor",()=>{
    expect(uncoveredWalkableRoomsV60(detected,[space("interior")])).toHaveLength(0);
  });
  it("never infills a declared vertical void",()=>{
    expect(uncoveredWalkableRoomsV60(detected,[space("void","Atrium")])).toHaveLength(0);
  });
});
