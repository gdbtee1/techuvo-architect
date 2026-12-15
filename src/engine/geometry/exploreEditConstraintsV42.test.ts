import { describe, it, expect } from "vitest";
import type { Opening, Wall } from "../../types/architecture";
import { openingDragCandidateV42, validOpeningCandidateV42, wallResizeCandidateV42, wallLengthV42, positionAlongWallV42 } from "./exploreEditConstraintsV42";
const wall: Wall = {id:"w",start:{x:1,y:2},end:{x:6,y:2},height:3,thickness:0.15};
const door: Opening = {id:"d",wallId:"w",type:"door",offset:2,width:0.9,height:2.1,sillHeight:0};
const windowA:Opening = {id:"a",wallId:"w",type:"window",offset:2,width:1,height:1.2,sillHeight:1};
describe("3D edit plan constraints and customer gestures", () => {
 it("projects wall-relative position in metres",()=>{expect(wallLengthV42(wall)).toBe(5);expect(positionAlongWallV42(wall,{x:4,y:2})).toBe(3);});
 it("moves doors while retaining the opening cut dimensions",()=>{const c=openingDragCandidateV42(door,"move",3,1);expect(c.offset).toBe(3);expect(c.width).toBe(0.9);expect(validOpeningCandidateV42(wall,door,c,[door])).toBe(true);});
 it("rejects overlap with another opening",()=>{const c=openingDragCandidateV42(door,"move",2.9,1);expect(validOpeningCandidateV42(wall,door,c,[door,{...windowA,offset:3.9}])).toBe(false);});
 it("prevents windows leaving a wall's bounds",()=>{const c=openingDragCandidateV42(windowA,"move",4.9,1.4);expect(validOpeningCandidateV42(wall,windowA,c,[windowA])).toBe(false);});
 it("constrains window sill + height against wall top",()=>{const c=openingDragCandidateV42(windowA,"sill",2,2.8);expect(validOpeningCandidateV42(wall,windowA,c,[windowA])).toBe(false);});
 it("prevents door sill edits",()=>{const c=openingDragCandidateV42(door,"sill",1,1);expect(c.sillHeight).toBe(0);});
 it("recomputes a symmetric width handle",()=>{const c=openingDragCandidateV42(windowA,"width",2.8,1);expect(c.width).toBeCloseTo(1.6);expect(validOpeningCandidateV42(wall,windowA,c,[windowA])).toBe(true);});
 it("rejects resize shortening wall across a window",()=>{expect(wallResizeCandidateV42(wall,2.5,[{...windowA,offset:3}])).toBeNull();});
 it("resizes wall from start and preserves its orientation",()=>{const next=wallResizeCandidateV42(wall,7,[door]);expect(next?.end.x).toBe(8);expect(next?.end.y).toBe(2);});
 it("rejects negative and nonfinite drag values",()=>{expect(wallResizeCandidateV42(wall,NaN,[door])).toBeNull();expect(validOpeningCandidateV42(wall,door,{offset:NaN,width:1,height:2,sillHeight:0},[door])).toBe(false);});
 it("refuses curved-wall opening modifications until a curved opening model exists",()=>{expect(validOpeningCandidateV42({...wall,curveControl:{x:4,y:1}},windowA,windowA,[windowA])).toBe(false);});
});
