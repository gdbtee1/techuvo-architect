import { describe,expect,it } from "vitest";
import type { Wall, FloorPlan } from "../../types/architecture";
import { detectPlanarRooms } from "./planarRooms";
import { sceneRoomsV62,renameSceneRoomV62,nearbyWallGapsV62,openWallTipsV62 } from "./roomSceneV62";

const w=(id:string,x:number,y:number,x2:number,y2:number):Wall=>({id,start:{x,y},end:{x:x2,y:y2},height:2.7,thickness:.15});
const box=[w("a",0,0,4,0),w("b",4,0,4,3),w("c",4,3,0,3),w("d",0,3,0,0)];
function plan(walls:Wall[]): FloorPlan {
  return {id:"plan",name:"Test",walls,openings:[],spaces:[],sceneObjects:[],units:"meters",
    createdAt:"2026-01-01",updatedAt:"2026-01-01",activeLevelId:"ground",
    levels:[{id:"ground",name:"Ground Floor",index:0,height:2.8,elevation:0,walls,openings:[],sceneObjects:[],spaces:[]},
      {id:"upper",name:"Second Floor",index:1,height:2.8,elevation:2.8,walls:[],openings:[],sceneObjects:[],spaces:[]}]};
}
describe("V62 room scene integration",()=>{
  it("creates an automatic scene entry for a closed room without mutating the plan",()=>{
    const source=plan(box),room=sceneRoomsV62({walls:source.walls,spaces:source.spaces});
    expect(room).toHaveLength(1);expect(room[0].name).toBe("Room 1");expect(room[0].area).toBeCloseTo(12);
    expect(source.spaces).toEqual([]);
  });
  it("adds multiple named scene entries for a real subdivided plan",()=>{
    const rooms=sceneRoomsV62({walls:[...box,w("partition",2,0,2,3)]});
    expect(rooms).toHaveLength(2);expect(rooms.map(r=>r.area)).toEqual([6,6]);
  });
  it("saves a room name with the existing floor space, and persists across resize",()=>{
    const first=sceneRoomsV62({walls:box})[0];
    const named=renameSceneRoomV62(plan(box),"ground",first,"  Living    Room ");
    expect(named.spaces?.[0].name).toBe("Living Room");
    expect(named.levels?.[0].spaces?.[0].name).toBe("Living Room");
    expect(sceneRoomsV62({walls:box,spaces:named.spaces})[0].name).toBe("Living Room");
    const resized=[w("a",0,0,4.25,0),w("b",4.25,0,4.25,3),w("c",4.25,3,0,3),w("d",0,3,0,0)];
    expect(sceneRoomsV62({walls:resized,spaces:named.spaces})[0].name).toBe("Living Room");
    expect(renameSceneRoomV62(named,"ground",first,"Living Room")).toBe(named);
  });
  it("keeps room names on their own building level",()=>{
    const ground=plan(box),upperWalls=[w("a2",0,0,3,0),w("b2",3,0,3,3),w("c2",3,3,0,3),w("d2",0,3,0,0)];
    ground.levels![1].walls=upperWalls;
    const changed=renameSceneRoomV62(ground,"upper",detectPlanarRooms(upperWalls)[0],"Guest Suite");
    expect(changed.levels?.[1].spaces?.[0].name).toBe("Guest Suite");
    expect(changed.levels?.[0].spaces).toEqual([]);
    expect(changed.spaces).toEqual([]);
  });
  it("does not assume a visual gap is a closed room; requires explicit join",()=>{
    const gap=[w("a",0,0,4,0),w("b",4,0,4,3),w("c",4,3,.4,3),w("d",0,3,0,0)];
    expect(sceneRoomsV62({walls:gap})).toHaveLength(0);
    const candidate=nearbyWallGapsV62(gap);
    expect(candidate).toHaveLength(1);
    expect(candidate[0].distance).toBeCloseTo(.4);
    const joined=gap.map(wall=>wall.id===candidate[0].from.wallId
      ? {...wall,[candidate[0].from.endpoint]:candidate[0].to.point}:wall);
    expect(sceneRoomsV62({walls:joined})).toHaveLength(1);
    expect(openWallTipsV62(box)).toHaveLength(0);
  });
  it("leaves a deliberately open three-wall U shape open",()=>{
    const u=[w("left",0,0,0,4),w("bottom",0,4,5,4),w("right",5,4,5,0)];
    expect(sceneRoomsV62({walls:u})).toHaveLength(0);
    expect(nearbyWallGapsV62(u)).toHaveLength(0);
  });
});
