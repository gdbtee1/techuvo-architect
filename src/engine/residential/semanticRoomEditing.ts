import type { FloorPlan, ArchitecturalSpace, FloorMaterialId } from "../../types/architecture";

export type RoomMaterialCommand = {
  action: "set_room_floor_material";
  room: string;
  materialId: FloorMaterialId;
  levelId?: string;
};

export type RoomEditResult = { plan: FloorPlan; roomId: string; levelId?: string };

const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, " ");

export function setRoomFloorMaterial(plan: FloorPlan, command: RoomMaterialCommand): RoomEditResult {
  if (command.action !== "set_room_floor_material") throw new Error("Unsupported operation");
  if (!command.room.trim()) throw new Error("Room name or ID is required");
  if (!command.materialId || !/^(library:.+|oak-natural|oak-dark|marble-white|concrete-polished|ceramic-tile|stone-travertine|outdoor-pavers|pool-water|custom)$/.test(command.materialId))
    throw new Error("Unknown material ID");
  const matches: { space: ArchitecturalSpace; levelId?: string }[] = [];
  const find = (spaces: ArchitecturalSpace[] | undefined, levelId?: string) => {
    for (const space of spaces ?? []) {
      if (normalize(space.id) === normalize(command.room) || normalize(space.name) === normalize(command.room)) {
        matches.push({ space, levelId });
      }
    }
  };
  if (!command.levelId) find(plan.spaces);
  for (const level of plan.levels ?? []) {
    if (!command.levelId || level.id === command.levelId) find(level.spaces, level.id);
  }
  if (matches.length === 0) throw new Error(`Room not found: ${command.room}`);
  if (matches.length > 1) throw new Error(`Ambiguous room: ${command.room}. Specify a level or room ID.`);
  const match = matches[0];
  const update = (spaces: ArchitecturalSpace[] | undefined) => spaces?.map(space =>
    space.id === match.space.id && space === match.space
      ? { ...space, floor: { ...space.floor, materialId: command.materialId } }
      : space
  );
  const updated: FloorPlan = {
    ...plan,
    updatedAt: new Date().toISOString(),
    spaces: match.levelId ? plan.spaces : update(plan.spaces),
    levels: plan.levels?.map(level => level.id === match.levelId
      ? { ...level, spaces: update(level.spaces) }
      : level)
  };
  return { plan: updated, roomId: match.space.id, levelId: match.levelId };
}
