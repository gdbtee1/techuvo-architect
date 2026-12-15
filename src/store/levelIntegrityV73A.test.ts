import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useArchitectStore } from "./useArchitectStore";
import { switchBuildingLevel } from "../utils/buildingLevels";
import type { ArchitecturalSpace, BuildingLevel, FloorPlan, Point2D } from "../types/architecture";

// Do not load Vite public/asset-library imports while testing the state store.
// Geometry/rendering is covered by separate integration suites.
vi.mock("../data/sceneAssets", () => ({ SCENE_ASSETS: {} }));
vi.mock("../data/starterLayouts", () => ({ createPlanFromLayout: () => null }));

const square: Point2D[] = [
  {x: 0, y: 0}, {x: 4, y: 0}, {x: 4, y: 4}, {x: 0, y: 4},
];
const room = (id: string, elevation: number): ArchitecturalSpace => ({
  id, name: id, kind: "interior", elevation, visible: true,
  boundary: square.map(p => ({...p})),
  floor: {materialId: "oak-natural", rotation: 0, scale: 1},
});
const level = (id: string, index: number, spaces: ArchitecturalSpace[]): BuildingLevel => ({
  id, index, name: index === 0 ? "Ground Floor" : "Second Floor",
  elevation: index * 3.5, height: 3.5,
  walls: [], openings: [], sceneObjects: [], spaces,
});
const fixture = (): FloorPlan => {
  const a = level("level-0", 0, [room("living", 0)]);
  const b = level("level-1", 1, [room("upper", 3.5)]);
  return {
    id: "v73a-integrity-fixture", name: "V73A Test House", units: "meters",
    createdAt: "2026-01-01", updatedAt: "2026-01-01",
    levels: [a, b], activeLevelId: a.id,
    walls: a.walls, openings: a.openings, sceneObjects: a.sceneObjects, spaces: a.spaces,
  };
};

const storage = new Map<string, string>();
const setItem = vi.fn((key: string, value: string) => {storage.set(key,value);});

beforeEach(() => {
  storage.clear();setItem.mockClear();
  vi.stubGlobal("window", {
    localStorage: {getItem: (key:string) => storage.get(key) ?? null, setItem},
  });
  useArchitectStore.setState({
    plan: fixture(), past: [], future: [], selectedSpaceId: null,
    selectedWallId: null, selectedOpeningId: null, selectedObjectId: null,
  });
});
afterEach(() => vi.unstubAllGlobals());

const current = () => useArchitectStore.getState().plan;
const active = () => current().levels!.find(l => l.id === current().activeLevelId)!;
const assertMirror = () => {
  expect(active().walls).toBe(current().walls);
  expect(active().openings).toBe(current().openings);
  expect(active().sceneObjects).toBe(current().sceneObjects);
  expect(active().spaces).toBe(current().spaces);
};

describe("V73A active-level authoring and persistence", () => {
  it("keeps a selected floor material synchronized before and after switching stories", () => {
    useArchitectStore.getState().selectSpace("living");
    useArchitectStore.getState().updateFloorMaterial("ceramic-tile");
    assertMirror();
    expect(current().levels![0].spaces![0].floor.materialId).toBe("ceramic-tile");
    useArchitectStore.getState().switchLevel("level-1");
    assertMirror();
    expect(current().spaces?.[0].id).toBe("upper");
    useArchitectStore.getState().switchLevel("level-0");
    assertMirror();
    expect(current().spaces?.[0].floor.materialId).toBe("ceramic-tile");
  });
  it("persists newly selected room floors as one coherent level snapshot", () => {
    useArchitectStore.getState().selectFloorRoom({id:"new-room",points:[
      {x:5,y:5},{x:8,y:5},{x:8,y:8},{x:5,y:8}],area:9});
    assertMirror();
    expect(current().spaces?.some(s=>s.id==="room-floor-new-room")).toBe(true);
    useArchitectStore.getState().switchLevel("level-1");
    useArchitectStore.getState().switchLevel("level-0");
    expect(current().spaces?.some(s=>s.id==="room-floor-new-room")).toBe(true);
  });
  it("synchronizes space-only changes made by external editor paths", () => {
    useArchitectStore.setState(state => ({
      plan: {...state.plan, spaces: state.plan.spaces!.map(s=>({...s,name:"Library"}))},
    }));
    assertMirror();
    expect(current().levels![0].spaces![0].name).toBe("Library");
    // Reentrant subscriber notifications must not overwrite the new snapshot.
    const saved = JSON.parse(storage.get("techuvo-architect-autosave-v1")!) as FloorPlan;
    expect(saved.levels![0].spaces![0].name).toBe("Library");
    expect(saved.spaces![0].name).toBe("Library");
    expect(setItem).toHaveBeenCalled();
  });
  it("preserves edited data through undo and redo", () => {
    useArchitectStore.getState().selectSpace("living");
    useArchitectStore.getState().updateFloorMaterial("marble-white");
    assertMirror();
    useArchitectStore.getState().undo();
    assertMirror();
    expect(current().spaces![0].floor.materialId).toBe("oak-natural");
    useArchitectStore.getState().redo();
    assertMirror();
    expect(current().spaces![0].floor.materialId).toBe("marble-white");
  });
  it("does not overwrite a second-story space with ground-floor metadata", () => {
    const next = switchBuildingLevel(current(), "level-1");
    expect(next.spaces![0].id).toBe("upper");
    expect(next.levels![0].spaces![0].id).toBe("living");
  });
});
