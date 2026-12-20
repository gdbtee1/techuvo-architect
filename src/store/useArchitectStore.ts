import {rectangleRoomV8021} from "../engine/geometry/rectangleRoomV8021";
import {detectPlanarRooms as detectRoomsV8021} from "../engine/geometry/planarRooms";
import {isSurfaceFinishV27} from "../engine/lighting/surfaceFinishV8016B27";
import {approximateOverlapAreaV67B,polygonAreaV67B} from '../engine/geometry/floorRegionsV67B';
import {triangulateFloorRegionV54} from '../engine/geometry/stairConstructionV54';
import {reconcileStairSlabsV796} from "../engine/validation/reconcileStairSlabsV796";
import {reviewConstructionTransactionV794,type ConstructionEditFeedbackV794,type ConstructionEditKindV794} from "../engine/validation/constructionTransactionV794";
import {reviewWallTransactionV793,type WallEditFeedbackV793} from "../engine/validation/wallTransactionV793";
import {sitePlanWallsV74,defaultSiteV74,reviewSitePlacementV74,clampSiteQualityV74,type SiteConfigV74} from "../engine/site/siteModelV74";
import { proposePlatformV76, updatePlatformV76, validPlatformV76, isPlatformInsideLotV76,
  type NewPlatformDraftV76 } from '../engine/exterior/outdoorPlatformsV76';
import {reviewWallSculptV73Q7} from '../engine/geometry/wallSculptV73Q7';
import type {WallSculptCutV73Q7} from '../types/architecture';
import type {CoreSpecV73D} from "../engine/geometry/stairCorePlannerV73D";
import {upsertStairCoreDraftV73J,removeStairCoreDraftV73J} from "../engine/geometry/stairCoreDraftV73J";
import { inspectStairExitV10 } from "../engine/architecture/stairExitIntegrityV10"; // TECHUVO_ENVELOPE_V10_INTEGRATION

import type {
  ArchitecturalStaircase,
  Point2D as StairPoint2D,
} from "../types/architecture";
import { wallArcLength } from "../engine/geometry/curvedWall";
import { validateWindowCutV43 } from "../engine/geometry/windowShapeV43";
import {reviewStairEditV24,calculateStairStepsV24} from "../engine/geometry/linkedStairVoidsV24";
import {reviewStairPositionV23} from "../engine/geometry/stairPlacementV23";
import {reviewStairAssemblyV47} from "../engine/geometry/stairLinkedAssemblyV47";
import {
  addBuildingLevel,
  normalizeBuildingPlan,
  switchBuildingLevel,
  synchronizeActiveLevel,
} from "../utils/buildingLevels";
import { siteDimensionsV74 } from '../engine/site/siteModelV74';
import { SCENE_ASSETS } from "../data/sceneAssets";
import type { SceneAssetId, SceneObject } from "../types/sceneObjects";
import { createPlanFromLayout, type StarterLayoutId } from "../data/starterLayouts";
import { create } from "zustand";
import {isBuildingSurfaceFinishV44,type BuildingSurfaceV44} from "../engine/geometry/buildingSurfaceFinishesV44";

import { validateWallInput } from "./wallValidation";
import {applyWallFaceFinishV73O} from '../engine/geometry/roomWallFinishesV73O';
import type {WallMaterialId,WallFaceSideV73O,WallPaintScopeV73O} from '../types/architecture';
// TECHUVO_LIVE_FLOOR_TOPOLOGY_V17
import { reconcileManualFloorRegions } from "../engine/geometry/manualFloorRegionsV17";
import { validateManualSlabV63 } from "../engine/geometry/manualSlabV63";
import {reviewSlabBoundaryV73Q} from "../engine/geometry/slabBoundaryEditV73Q";
import {reviewSlabOpeningV73K} from "../engine/geometry/manualSlabEditV73K";
import type {BimManualSlabVoidV66,BimBuildingExtensionV65} from "../types/bimV65";
import type { LevelCreationModeV63 } from "../utils/buildingLevels";

import type {
  EditorMode,
  EditorTool,
  FloorPlan,
  RoofConfig,
  Opening,
  Point2D,
  Wall,
} from "../types/architecture";

// Roof polygons are conceptual editing boundaries. Reject crossings, collapsed edges, and tiny areas.
function validRoofPolygon(poly: Point2D[]): boolean {
  if (poly.length < 3 || poly.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false;
  const cross = (a:Point2D,b:Point2D,c:Point2D) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const intersects = (a:Point2D,b:Point2D,c:Point2D,d:Point2D) => {
    const ab1=cross(a,b,c), ab2=cross(a,b,d), cd1=cross(c,d,a), cd2=cross(c,d,b);
    return ab1*ab2 < -1e-10 && cd1*cd2 < -1e-10;
  };
  let twiceArea=0;
  for(let i=0;i<poly.length;i++) {
    const a=poly[i], b=poly[(i+1)%poly.length];
    if(Math.hypot(a.x-b.x,a.y-b.y)<0.10) return false;
    twiceArea += a.x*b.y-b.x*a.y;
    for(let j=i+1;j<poly.length;j++) {
      if(j===i+1 || (i===0&&j===poly.length-1)) continue;
      if(intersects(a,b,poly[j],poly[(j+1)%poly.length])) return false;
    }
  }
  return Math.abs(twiceArea)>0.2;
}

interface ArchitectState {
  // V76: exterior platforms persist in project JSON and use plan undo/redo.
  selectedOutdoorPlatformIdV76:string|null;
  selectOutdoorPlatformV76:(id:string|null)=>void;
  addOutdoorPlatformV76:(draft:NewPlatformDraftV76)=>string|null;
  updateOutdoorPlatformV76:(id:string,changes:Parameters<typeof updatePlatformV76>[1])=>boolean;
  removeOutdoorPlatformV76:(id:string)=>boolean;
  upsertManualSlabOpeningV73K:(opening:{id?:string;targetLevelId:string;footprint:Point2D[];purpose:BimManualSlabVoidV66['purpose']})=>string|null;
  deleteManualSlabOpeningV73K:(id:string)=>boolean;
  /** Save only the edited stair proposal. Construction remains blocked. */
  saveStairCoreDraftV73J:(spec:CoreSpecV73D)=>boolean;
  deleteStairCoreDraftV73J:(id:string)=>boolean;
  // TECHUVO_STAIRCASE_STORE_V1
  addStaircase: (
    type: ArchitecturalStaircase["type"],
    position: StairPoint2D,
    destinationLevelId?: string,
    approvedGeometry?: Pick<ArchitecturalStaircase,'rotation'|'width'|'length'|'landingDepth'>,
  ) => string | null;

  updateStaircase: (
    id: string,
    changes: Partial<ArchitecturalStaircase>
  ) => void;

  deleteStaircase: (id: string) => void;

  addLevel: (mode?: LevelCreationModeV63) => void;
  addManualFloorV63: (points: Point2D[]) => boolean;
  updateManualFloorBoundaryV73Q: (id:string,points:Point2D[]) => boolean;
  deleteManualFloorV63: (id: string) => void;
  switchLevel: (id: string) => void;
  renameLevel: (id: string, name: string) => void;

  lastConstructionEditFeedbackV794:ConstructionEditFeedbackV794|null;
  clearConstructionEditFeedbackV794:()=>void;
  lastWallEditFeedbackV793: WallEditFeedbackV793 | null;
  clearWallEditFeedbackV793: () => void;
  plan: FloorPlan;
  updateSiteV74: (changes:Partial<SiteConfigV74>)=>boolean;
  updateRoof: (changes: Partial<RoofConfig>) => void;
  roofVertexEditMode: boolean;
  setRoofVertexEditMode: (active: boolean) => void;
  moveRoofVertex: (index: number, point: Point2D) => boolean;
  selectedRoofEdgeIndex: number | null;
  selectRoofEdge: (index: number | null) => void;
  insertRoofVertex: (edgeIndex: number) => boolean;
  deleteRoofVertex: (vertexIndex: number) => boolean;
  roofDrawMode: boolean;
  setRoofDrawMode: (active: boolean) => void;
  addRoofPoint: (point: Point2D) => void;
  activeTool: EditorTool;
  editorMode: EditorMode;
  selectedWallId: string | null;
  selectedWallFaceV73O:WallFaceSideV73O;
  selectedStairId: string | null;
  selectStaircase: (id:string|null)=>void;
  selectedObjectId: string | null;
  selectedSpaceId: string | null;
  selectedBuildingSurfaceV44: BuildingSurfaceV44 | null;
  selectBuildingSurfaceV44: (surface:BuildingSurfaceV44|null)=>void;
  updateBuildingSurfaceFinishV44: (surface:BuildingSurfaceV44,finish:string)=>boolean;
  selectFloorRoom: (room: { id: string; points: Point2D[]; area: number }) => void;
  selectSpace: (id: string | null) => void;
  updateFloorMaterial: (materialId: import("../types/architecture").FloorMaterialId, all?: boolean) => void;
  updateSurfaceFinishV27: (
    finish: import("../types/architecture").SurfaceFinishV27
  ) => void;

  addSceneObject: (
    assetId: SceneAssetId,
    position: SceneObject["position"]
  ) => void;

  updateSceneObject: (
    id: string,
    changes: Partial<
      Pick<SceneObject, "position" | "rotation" | "scale">
    >
  ) => void;

  deleteSceneObject: (id: string) => void;
  selectSceneObject: (id: string | null) => void;
  past: FloorPlan[];
  future: FloorPlan[];
  loadTemplate: (id: StarterLayoutId) => void;
  startBlueprintProject: () => void;
  loadGeneratedPlan: (generatedPlan: FloorPlan) => void;


  undo: () => void;
  redo: () => void;

  setTool: (tool: EditorTool) => void;
  setEditorMode: (mode: EditorMode) => void;
  selectWall: (id: string | null,side?:WallFaceSideV73O) => void;
  applyWallMaterialV73O: (id:string,side:WallFaceSideV73O,finish:WallMaterialId,scope?:WallPaintScopeV73O)=>number;

  addRectangularRoomV8021: (origin: Point2D, areaFt2: number, widthFt: number) => {ok:boolean;message:string};
  addWall: (
    start: Point2D,
    end: Point2D
  ) => boolean;

  addWallSculptV73Q7: (wallId:string,cut:WallSculptCutV73Q7)=>boolean;
  removeWallSculptV73Q7: (wallId:string,cutId:string)=>boolean;
  updateWall: (
    id: string,
    changes: Partial<Wall>
  ) => void;

  addOpening: (
    wallId: string,
    offset: number,
    type: Opening["type"]
  ) => boolean;

  selectedOpeningId: string | null;
  selectOpening: (id: string | null) => void;
  updateOpening: (id: string, changes: Partial<Pick<Opening, "offset" | "width" | "height" | "sillHeight" | "trimProfile" | "trimFinish" | "doorFinish" | "doorDesignV48" | "glazing" | "windowDivisions" | "shapePoints">>) => boolean;
  deleteOpening: (id: string) => void;

  deleteSelectedWall: () => void;
  clearSelection: () => void;
}

const STORAGE_KEY = "techuvo-architect-autosave-v1";

function isValidSavedPlan(value: unknown): value is FloorPlan {
  if (!value || typeof value !== "object") return false;

  const plan = value as Partial<FloorPlan>;

  return (
    typeof plan.id === "string" &&
    typeof plan.name === "string" &&
    plan.units === "meters" &&
    Array.isArray(plan.walls) &&
    Array.isArray(plan.openings) &&
    typeof plan.createdAt === "string" &&
    typeof plan.updatedAt === "string"
  );
}

function restoreSavedPlan(): FloorPlan | null {
  if (typeof window === "undefined") return null;

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);

    if (!saved) return null;

    const parsed: unknown = JSON.parse(saved);

    return isValidSavedPlan(parsed)
      ? {
          ...parsed,
          sceneObjects: Array.isArray(parsed.sceneObjects)
            ? parsed.sceneObjects
            : [],
        }
      : null;
  } catch {
    return null;
  }
}

function savePlan(plan: FloorPlan) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(plan)
    );
  } catch (error) {
    console.warn("Project autosave failed:", error);
  }
}

// The candidate is checked before the store saves, records undo or synchronizes UI.
// Prior issues in legacy templates remain visible in the printable integrity report.
function constructionErrorV794(before:FloorPlan,after:FloorPlan,kind:ConstructionEditKindV794):ConstructionEditFeedbackV794|null{
  const result=reviewConstructionTransactionV794(before,after,kind);
  return result.accepted?null:{kind,code:result.code,message:result.message,at:new Date().toISOString()};
}

const timestamp = new Date().toISOString();

export const useArchitectStore =
  create<ArchitectState>((set) => ({
    lastConstructionEditFeedbackV794:null,
    clearConstructionEditFeedbackV794:()=>set({lastConstructionEditFeedbackV794:null}),
    lastWallEditFeedbackV793: null,
    clearWallEditFeedbackV793: () => set({lastWallEditFeedbackV793:null}),
    plan: restoreSavedPlan() ?? {
      id: crypto.randomUUID(),
      name: "Untitled Residence",
      units: "meters",
      walls: [],
      openings: [],
      sceneObjects: [],
      createdAt: timestamp,
      updatedAt: timestamp,
    },

    updateSiteV74: (changes) => {
      let applied=false;
      set(state=>{
        const footprint=sitePlanWallsV74(state.plan);
        const prior=state.plan.siteV74??defaultSiteV74(footprint);
        const candidate=clampSiteQualityV74({...prior,...changes,center:changes.center??prior.center,
          building:changes.building??prior.building});
        if (!Number.isFinite(candidate.center.x)||!Number.isFinite(candidate.center.z)||
            !Number.isFinite(candidate.building.x)||!Number.isFinite(candidate.building.z)||
            !Number.isFinite(candidate.building.rotationY))return state;
        // Building relocation is not enabled in the UI until physics + 2D transforms
        // have been reconciled. Reject any settings that would move the model root.
        if(candidate.building.x!==0||candidate.building.z!==0||candidate.building.rotationY!==0)return state;
        if(!reviewSitePlacementV74(footprint,candidate,0.35).valid)return state;
        if(JSON.stringify(candidate)===JSON.stringify(state.plan.siteV74))return state;
        applied=true;
        return {past:[...state.past,state.plan].slice(-50),future:[],
          plan:{...state.plan,siteV74:candidate,updatedAt:new Date().toISOString()}};
      });
      return applied;
    },

    selectedOutdoorPlatformIdV76:null,
    selectOutdoorPlatformV76:(selectedOutdoorPlatformIdV76)=>set({selectedOutdoorPlatformIdV76}),
    addOutdoorPlatformV76:(draft)=>{
      const state=useArchitectStore.getState();
      const id=crypto.randomUUID();
      const proposed=proposePlatformV76(state.plan.walls,draft,id);
      if(!proposed)return null;
      const site=state.plan.siteV74??defaultSiteV74(sitePlanWallsV74(state.plan));
      const dims=siteDimensionsV74(site.acreage,site.aspectRatio);
      if(!isPlatformInsideLotV76(proposed,{center:site.center,width:dims.width,depth:dims.depth}))return null;
      // Additive only; existing template-authored slabs are never modified.
      set(current=>({past:[...current.past,current.plan].slice(-50),future:[],
        plan:{...current.plan,outdoorSlabs:[...(current.plan.outdoorSlabs??[]),proposed],updatedAt:new Date().toISOString()},
        selectedOutdoorPlatformIdV76:id}));
      return id;
    },
    updateOutdoorPlatformV76:(id,changes)=>{
      const state=useArchitectStore.getState();
      const original=state.plan.outdoorSlabs?.find(s=>s.id===id);
      if(!original)return false;
      const updated=updatePlatformV76(original,changes);
      if(!updated||validPlatformV76(updated).length)return false;
      // V80.3: all user-authored exterior platform edits, including numeric edits,
      // must remain on the actual lot. Preserve legacy template behavior.
      if(updated.authoredV76){
        const site=state.plan.siteV74??defaultSiteV74(sitePlanWallsV74(state.plan));
        const dims=siteDimensionsV74(site.acreage,site.aspectRatio);
        if(!isPlatformInsideLotV76(updated,{center:site.center,width:dims.width,depth:dims.depth}))return false;
      }
      set(current=>({past:[...current.past,current.plan].slice(-50),future:[],
        plan:{...current.plan,outdoorSlabs:(current.plan.outdoorSlabs??[]).map(s=>s.id===id?updated:s),
          updatedAt:new Date().toISOString()}}));
      return true;
    },
    removeOutdoorPlatformV76:(id)=>{
      const state=useArchitectStore.getState();
      if(!(state.plan.outdoorSlabs??[]).some(s=>s.id===id))return false;
      set(current=>({past:[...current.past,current.plan].slice(-50),future:[],
        plan:{...current.plan,outdoorSlabs:(current.plan.outdoorSlabs??[]).filter(s=>s.id!==id),
          updatedAt:new Date().toISOString()},selectedOutdoorPlatformIdV76:null}));
      return true;
    },
    selectedRoofEdgeIndex: null,
    selectRoofEdge: (selectedRoofEdgeIndex) => set({selectedRoofEdgeIndex}),
    insertRoofVertex: (edgeIndex) => {
      const state = useArchitectStore.getState();
      const points = state.plan.roof?.footprint;
      if (!points || points.length < 3 || edgeIndex < 0 || edgeIndex >= points.length) return false;
      const a = points[edgeIndex], b = points[(edgeIndex+1)%points.length];
      if (Math.hypot(a.x-b.x,a.y-b.y) < 0.2) return false;
      const midpoint = {x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      const updated = [...points]; updated.splice(edgeIndex+1,0,midpoint);
      if (!validRoofPolygon(updated)) return false;
      state.updateRoof({footprint:updated});
      set({selectedRoofEdgeIndex: edgeIndex});
      return true;
    },
    deleteRoofVertex: (vertexIndex) => {
      const state = useArchitectStore.getState();
      const points = state.plan.roof?.footprint;
      if (!points || points.length <= 3 || vertexIndex < 0 || vertexIndex >= points.length) return false;
      const updated = points.filter((_,i)=>i!==vertexIndex);
      if (!validRoofPolygon(updated)) return false;
      state.updateRoof({footprint:updated});
      set({selectedRoofEdgeIndex:null});
      return true;
    },
    roofVertexEditMode: false,
    setRoofVertexEditMode: (active) => set(state => ({ roofVertexEditMode: active, roofDrawMode: active ? false : state.roofDrawMode })),
    moveRoofVertex: (index, point) => {
      const state = useArchitectStore.getState();
      const points = state.plan.roof?.footprint;
      if (!points || points.length < 3 || index < 0 || index >= points.length) return false;
      const updated = points.map((p, i) => i === index ? point : p);
      if (!validRoofPolygon(updated)) return false;
      state.updateRoof({ footprint: updated });
      return true;
    },
    roofDrawMode: false,
    setRoofDrawMode: (roofDrawMode) => set({ roofDrawMode, roofVertexEditMode: roofDrawMode ? false : useArchitectStore.getState().roofVertexEditMode }),
    addRoofPoint: (point) => set(state => {
      const current = state.plan.roof ?? {style:"gable" as const,pitch:29,overhang:0.42,ridgeDirection:"auto" as const,finish:"shingle-charcoal" as const};
      const points = current.footprint ?? [];
      const previous = points[points.length - 1];
      // Prevent accidental duplicate points from touch/click events and repeated taps.
      if (previous && Math.hypot(previous.x-point.x, previous.y-point.y) < 0.08) return state;
      const footprint = [...points, point];
      return {past:[...state.past,state.plan].slice(-50),future:[],plan:{...state.plan,roof:{...current,footprint},updatedAt:new Date().toISOString()}};
    }),
    updateRoof: (changes) => set(state => {
      const candidatePlan:FloorPlan={...state.plan,
        roof:{style:"gable",pitch:29,overhang:0.42,ridgeDirection:"auto",finish:"shingle-charcoal",
          ...state.plan.roof,...changes},updatedAt:new Date().toISOString()};
      // Roof sketching can be incomplete until the user commits a closed polygon.
      if(candidatePlan.roof?.footprint?.length && candidatePlan.roof.footprint.length<3)
        return {past:[...state.past,state.plan].slice(-50),future:[],plan:candidatePlan};
      const blocked=constructionErrorV794(state.plan,candidatePlan,'roof');
      if(blocked)return {...state,lastConstructionEditFeedbackV794:blocked};
      return {past:[...state.past,state.plan].slice(-50),future:[],plan:candidatePlan,
        lastConstructionEditFeedbackV794:null};
    }),
    activeTool: "wall",
    editorMode: "split",
    selectedWallId: null,
    selectedWallFaceV73O: "positive",
    selectedStairId: null,
    selectedOpeningId: null,
    selectedObjectId: null,
    selectedSpaceId: null,
    selectedBuildingSurfaceV44: null,
    past: [],
    future: [],

    saveStairCoreDraftV73J:(spec)=>{
      const state=useArchitectStore.getState();
      const plan=synchronizeActiveLevel(state.plan);
      let next:FloorPlan;
      try {next=upsertStairCoreDraftV73J(plan,spec,new Date().toISOString());}
      catch(error){console.warn('Techuvo V73J draft save refused',error);return false;}
      set(current=>({
        past:[...current.past,current.plan].slice(-50),future:[],plan:next,
      }));
      return true;
    },
    deleteStairCoreDraftV73J:(id)=>{
      const current=useArchitectStore.getState();
      const next=removeStairCoreDraftV73J(current.plan,id,new Date().toISOString());
      if(next===current.plan)return false;
      set(state=>({past:[...state.past,state.plan].slice(-50),future:[],plan:next}));
      return true;
    },

    upsertManualSlabOpeningV73K:(opening)=>{
      const current=useArchitectStore.getState();
      const plan=synchronizeActiveLevel(current.plan);
      const err=reviewSlabOpeningV73K(plan,opening.targetLevelId,opening.footprint,opening.id);
      if(err.length){console.warn('V73K slab opening refused:',err);return null;}
      const id=opening.id??crypto.randomUUID();
      const old:BimBuildingExtensionV65=plan.bimV65??{schemaVersion:1};
      const existing=old.manualSlabVoidsV66??[];
      if(opening.id&&existing.some(v=>v.id===opening.id&&v.targetLevelId!==opening.targetLevelId))return null;
      const next={...old,manualSlabVoidsV66:[...existing.filter(v=>v.id!==id),
        {id,targetLevelId:opening.targetLevelId,footprint:opening.footprint.map(p=>({...p})),purpose:opening.purpose}]};
      const candidatePlan:FloorPlan={...plan,bimV65:next,updatedAt:new Date().toISOString()};
      const blocked=constructionErrorV794(plan,candidatePlan,'slab-opening');
      if(blocked){set({lastConstructionEditFeedbackV794:blocked});return null;}
      set(state=>({past:[...state.past,state.plan].slice(-50),future:[],
        plan:candidatePlan,lastConstructionEditFeedbackV794:null}));
      return id;
    },
    deleteManualSlabOpeningV73K:(id)=>{
      const state=useArchitectStore.getState();
      const plan=synchronizeActiveLevel(state.plan);
      const old=plan.bimV65?.manualSlabVoidsV66??[];
      if(!old.some(v=>v.id===id))return false;
      const candidatePlan:FloorPlan={...plan,bimV65:{...plan.bimV65!,manualSlabVoidsV66:old.filter(v=>v.id!==id)},
        updatedAt:new Date().toISOString()};
      const blocked=constructionErrorV794(plan,candidatePlan,'slab-opening');
      if(blocked){set({lastConstructionEditFeedbackV794:blocked});return false;}
      set(current=>({past:[...current.past,current.plan].slice(-50),future:[],plan:candidatePlan,
        lastConstructionEditFeedbackV794:null}));
      return true;
    },
    // TECHUVO_STAIRCASE_ACTIONS_V1
    addStaircase: (type, position, destinationLevelId, approvedGeometry) => {
      const state = useArchitectStore.getState();
      const plan = synchronizeActiveLevel(state.plan);
      const levels = plan.levels ?? [];

      const source = levels.find(
        level => level.id === plan.activeLevelId
      );

      if (!source) return null;


      const destination = destinationLevelId
        ? levels.find(level => level.id === destinationLevelId)
        : levels.find(level => level.index === source.index + 1);

      if (!destination || destination.elevation <= source.elevation) {
        return null;
      }

      const totalRise = destination.elevation - source.elevation;

      const staircase: ArchitecturalStaircase = {
        id: crypto.randomUUID(),
        name: `${type.replace("-", " ")} staircase`,
        type,
        position,
        rotation: approvedGeometry?.rotation ?? 0,
        sourceLevelId: source.id,
        destinationLevelId: destination.id,
        width: approvedGeometry?.width ?? 1.2,
        length: approvedGeometry?.length ?? (type === "straight" ? 5.3 : type === "bifurcated" ? 7.2 : type === "spiral" ? 4.6 : type === "u-shaped" ? 4.7 : 6.2),
        totalRise,
        stepCount: Math.max(2, Math.ceil(totalRise / 0.18)),
        landingDepth: approvedGeometry?.landingDepth ?? 1.2,
        material: "oak",
        railingLeft: true,
        railingRight: true,
        assemblyVersion: 47,
        enclosureV47: {left:"full-wall",right:"full-wall"},
        shape: type==="curved" ? {curveRadius:3.2,sweepAngle:Math.PI/2} : type==="spiral" ? {curveRadius:1.4,sweepAngle:Math.PI*2} : type==="bifurcated" ? {branchSeparation:3.6,branchWidth:1.2} : type==="custom" ? {pathPoints:[{x:0,y:-3},{x:0,y:3}]} : undefined,
        visible: true,
      };


      // V47 validates both 3D stair run and linked upper-level support as one edit.
      const proposal=reviewStairAssemblyV47(plan,staircase);
      if(!proposal.ok){
        console.warn('Techuvo V47 staircase placement rejected',proposal.issues);
        if(typeof window!=='undefined')window.alert(`Staircase cannot be placed here: ${proposal.issues.join(', ')}. Select a clear area with a supported upper landing.`);
        return null;
      }
      // Legacy exit checks remain a second safety layer for straight stairs.
      if (type === "straight") {
        const problems = inspectStairExitV10(staircase, source, destination)
          .filter(p => ["UPPER_WALL_BLOCKS_EXIT",
            "STAIR_RISE_MISMATCH", "STAIR_RISER_LIMIT", "STAIR_TREAD_LIMIT",
            "STAIR_HEADROOM_CONFLICT"].includes(p.code));
        if (problems.length) {
          if (typeof window !== "undefined") window.alert(
            "Staircase cannot be placed safely here: " +
            problems.map(p => p.detail).join("; ") +
            ". Use Fit to House or redesign the upper landing."
          );
          return null;
        }
      }
      const proposedPlan:FloorPlan={...plan,
        levels:(plan.levels??[]).map(level=>
          level.id===source.id?{...level,staircases:[...(level.staircases??[]),staircase]}:level),
        updatedAt:new Date().toISOString()};
      const linked=reconcileStairSlabsV796(proposedPlan,staircase.id);
      if(!linked.ok){set({lastConstructionEditFeedbackV794:{kind:'stair',code:linked.code,message:linked.message,at:new Date().toISOString()}});return null;}
      const candidatePlan=linked.plan;
      const blocked=constructionErrorV794(plan,candidatePlan,'stair');
      if(blocked){set({lastConstructionEditFeedbackV794:blocked});return null;}
      set(current=>({past:[...current.past,current.plan].slice(-50),future:[],
        plan:candidatePlan,selectedStairId:staircase.id,lastConstructionEditFeedbackV794:null}));

      return staircase.id;
    },

    updateStaircase: (id, changes) => set(state => {
      const syncedPlan=synchronizeActiveLevel(state.plan);
      const levels = syncedPlan.levels ?? [];
      // TECHUVO_LINKED_STAIR_VOIDS_V24
      const currentStair=levels.flatMap(l=>l.staircases??[]).find(s=>s.id===id);
      if(!currentStair)return state;
      if(currentStair.assemblyVersion===47||changes.assemblyVersion===47){
        const source=levels.find(l=>l.id===currentStair.sourceLevelId);
        const upper=levels.find(l=>l.id===currentStair.destinationLevelId);
        if(!source||!upper)return state;
        const rise=upper.elevation-source.elevation;
        const allowed={...currentStair,...changes,id:currentStair.id,
          sourceLevelId:currentStair.sourceLevelId,destinationLevelId:currentStair.destinationLevelId,
          assemblyVersion:47 as const,totalRise:rise,stepCount:Math.max(2,Math.ceil(rise/0.18))};
        const review=reviewStairAssemblyV47(syncedPlan,allowed);
        // Allow a finish/railing repair on an existing stair even if its old
        // geometry needs redesign. Never allow a structural move to bypass fit.
        const structural=['type','shape','position','rotation','width','length','landingDepth','totalRise','sourceLevelId','destinationLevelId'].some(k=>k in changes) || currentStair.assemblyVersion!==47;
        if(!review.ok&&structural){console.warn('Techuvo V49 stair geometry edit rejected',review.issues);return state;}
        const nextLevels=levels.map(level=>({...level,
          staircases:(level.staircases??[]).map(s=>s.id===id?allowed:s),
        }));
        const proposedPlan:FloorPlan={...syncedPlan,levels:nextLevels,updatedAt:new Date().toISOString()};
        // Appearance-only edits must not rebuild or delete legacy stairwell cuts.
        const linked=structural?reconcileStairSlabsV796(proposedPlan,id):
          {ok:true as const,plan:proposedPlan};
        if(!linked.ok)return {...state,lastConstructionEditFeedbackV794:{kind:'stair',code:linked.code,message:linked.message,at:new Date().toISOString()}};
        const candidatePlan=linked.plan;
        const blocked=constructionErrorV794(syncedPlan,candidatePlan,'stair');
        if(blocked)return {...state,lastConstructionEditFeedbackV794:blocked};
        return {past:[...state.past,state.plan].slice(-50),future:[],
          plan:candidatePlan,lastConstructionEditFeedbackV794:null};
      }
      const review = reviewStairEditV24(state.plan,id,changes);
      if(!review.ok){console.warn('Techuvo staircase edit blocked',review.errors);return state;}
      const source=levels.find(l=>(l.staircases??[]).some(x=>x.id===id));
      const original=source?.staircases?.find(x=>x.id===id);
      const upper=levels.find(l=>l.id===original?.destinationLevelId);
      const rise=upper&&source?upper.elevation-source.elevation:original?.totalRise??0;
      const automatic=calculateStairStepsV24(rise);
      const normalized={...changes,totalRise:rise,stepCount:automatic?.count??original?.stepCount??2};
      const structural=['position','rotation','width','length','landingDepth','type'].some(k=>k in changes);
      if(structural){
        const trial={...state.plan,levels:levels.map(l=>({...l,
          staircases:(l.staircases??[]).map(x=>x.id===id?{...x,...normalized}:x)
        }))};
        const candidate=trial.levels.flatMap(l=>l.staircases??[]).find(x=>x.id===id);
        if(!candidate)return state;
        const spatial=reviewStairPositionV23(trial,id,candidate.position,true);
        if(!spatial.ok){console.warn('Techuvo stair clearance blocked',spatial.reasons);return state;}
      }

      const exists = levels.some(level =>
        (level.staircases ?? []).some(stair => stair.id === id)
      );

      if (!exists) return state;

      // Structural connections remain managed by the level system.
      const {
        id: _ignoredId,
        sourceLevelId: _ignoredSource,
        destinationLevelId: _ignoredDestination,
        ...editable
      } = changes;

      void _ignoredId;
      void _ignoredSource;
      void _ignoredDestination;

      const nextLevels = levels.map(level => ({
        ...level,
        staircases: (level.staircases ?? []).map(stair =>
          stair.id === id ? { ...stair, ...editable, totalRise:structural?rise:stair.totalRise,stepCount:structural?(automatic?.count??stair.stepCount):stair.stepCount } : stair
        ),
      }));

      const proposedPlan:FloorPlan={...syncedPlan,levels:nextLevels,updatedAt:new Date().toISOString()};
      // Finish and railing changes preserve existing authored/cutout geometry.
      const linked=structural?reconcileStairSlabsV796(proposedPlan,id):
        {ok:true as const,plan:proposedPlan};
      if(!linked.ok)return {...state,lastConstructionEditFeedbackV794:{kind:'stair',code:linked.code,message:linked.message,at:new Date().toISOString()}};
      const candidatePlan=linked.plan;
      const blocked=constructionErrorV794(syncedPlan,candidatePlan,'stair');
      if(blocked)return {...state,lastConstructionEditFeedbackV794:blocked};
      return {past:[...state.past,state.plan].slice(-50),future:[],
        plan:candidatePlan,lastConstructionEditFeedbackV794:null};
    }),

    deleteStaircase: (id) => set(state => {
      const levels = state.plan.levels ?? [];

      const exists = levels.some(level =>
        (level.staircases ?? []).some(stair => stair.id === id)
      );

      if (!exists) return state;

      const proposedPlan:FloorPlan={...state.plan,
        levels:levels.map(level=>({...level,staircases:(level.staircases??[]).filter(stair=>stair.id!==id)})),
        updatedAt:new Date().toISOString()};
      const linked=reconcileStairSlabsV796(proposedPlan,id,'delete');
      if(!linked.ok)return {...state,lastConstructionEditFeedbackV794:{kind:'stair',code:linked.code,message:linked.message,at:new Date().toISOString()}};
      const candidatePlan=linked.plan;
      const blocked=constructionErrorV794(state.plan,candidatePlan,'stair');
      if(blocked)return {...state,lastConstructionEditFeedbackV794:blocked};
      return {past:[...state.past,state.plan].slice(-50),future:[],plan:candidatePlan,
        lastConstructionEditFeedbackV794:null,
        selectedStairId:state.selectedStairId===id?null:state.selectedStairId};
    }),

addLevel: (mode="blank") => set((state) => {
  const next=addBuildingLevel(state.plan,mode);
  if(next===state.plan) return state;
  return {
    past:[...state.past,state.plan].slice(-50), future:[], plan:next,
    selectedWallId:null,selectedStairId:null,selectedObjectId:null,
    selectedOpeningId:null,selectedSpaceId:null,activeTool:"select",
  };
}),

addManualFloorV63: (points) => {
  const checked=validateManualSlabV63(points);
  if(!checked.valid)return false;
  let added=false;
  set(state=>{
    const existing=state.plan.spaces??[];
    const elevation=state.plan.levels?.find(l=>l.id===state.plan.activeLevelId)?.elevation??0;
    const space={id:`manual-slab-${crypto.randomUUID()}`,
      name:`Floor area ${existing.filter(s=>s.id.startsWith("manual-slab-")).length+1}`,
      kind:"interior" as const,boundary:points.map(q=>({...q})),
      floor:{materialId:"oak-natural" as const,rotation:0,scale:1},
      visible:true,elevation,source:"manual" as const};
    const next=synchronizeActiveLevel({...state.plan,spaces:[...existing,space],updatedAt:new Date().toISOString()});
    const blocked=constructionErrorV794(state.plan,next,'floor');
    if(blocked)return {...state,lastConstructionEditFeedbackV794:blocked};
    added=true;
    return {past:[...state.past,state.plan].slice(-50),future:[],plan:next,
      lastConstructionEditFeedbackV794:null,
      selectedSpaceId:space.id,selectedWallId:null,selectedOpeningId:null,activeTool:"select"};
  });
  return added;
},
updateManualFloorBoundaryV73Q: (id,points) => {
  let saved=false;
  set(state=>{
    const plan=state.plan;
    const review=reviewSlabBoundaryV73Q(plan,id,points);
    if(!review.valid){console.warn('V73Q manual slab boundary rejected:',review.issues);return state;}
    const original=plan.spaces?.find(s=>s.id===id);
    if(!original)return state;
    const changed=original.boundary.length!==points.length ||
      original.boundary.some((p,i)=>Math.abs(p.x-points[i].x)>1e-8||Math.abs(p.y-points[i].y)>1e-8);
    if(!changed){saved=true;return state;}
    const next=synchronizeActiveLevel({...plan,
      spaces:(plan.spaces??[]).map(s=>s.id===id?{...s,boundary:points.map(p=>({...p}))}:s),
      updatedAt:new Date().toISOString()});
    const blocked=constructionErrorV794(plan,next,'floor');
    if(blocked)return {...state,lastConstructionEditFeedbackV794:blocked};
    saved=true;
    return {past:[...state.past,plan].slice(-50),future:[],plan:next,
      lastConstructionEditFeedbackV794:null,selectedSpaceId:id};
  });
  return saved;
},
deleteManualFloorV63: (id) => set(state=>{
  if(!id.startsWith("manual-slab-") || !state.plan.spaces?.some(s=>s.id===id))return state;
  const next=synchronizeActiveLevel({...state.plan,spaces:state.plan.spaces.filter(s=>s.id!==id),updatedAt:new Date().toISOString()});
  const blocked=constructionErrorV794(state.plan,next,'floor');
  if(blocked)return {...state,lastConstructionEditFeedbackV794:blocked};
  return {past:[...state.past,state.plan].slice(-50),future:[],plan:next,
    lastConstructionEditFeedbackV794:null,
    selectedSpaceId:state.selectedSpaceId===id?null:state.selectedSpaceId};
}),

    switchLevel: (id) =>
      set((state) => {
        const current = normalizeBuildingPlan(state.plan);

        if (current.activeLevelId === id) return state;

        if (!current.levels?.some((level) => level.id === id)) {
          return state;
        }

        return {
          past: [...state.past, state.plan].slice(-50),
          future: [],
          plan: switchBuildingLevel(state.plan, id),
          selectedWallId: null,
          selectedObjectId: null,
          activeTool: "select",
        };
      }),

    renameLevel: (id, name) =>
      set((state) => {
        const normalized = synchronizeActiveLevel(state.plan);
        const trimmed = name.trim();

        if (!trimmed || !normalized.levels?.some(
          (level) => level.id === id
        )) return state;

        return {
          past: [...state.past, state.plan].slice(-50),
          future: [],
          plan: {
            ...normalized,
            levels: normalized.levels.map((level) =>
              level.id === id
                ? { ...level, name: trimmed }
                : level
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

  startBlueprintProject: () => set((state) => {
    const now = new Date().toISOString();
    const levelId = crypto.randomUUID();

    const groundFloor = {
      id: levelId,
      name: "Ground Floor",
      index: 0,
      elevation: 0,
      height: 2.8,
      walls: [],
      openings: [],
      sceneObjects: [],
    };

    const newPlan: FloorPlan = {
      id: crypto.randomUUID(),
      name: "Imported Blueprint",
      units: "meters",
      walls: [],
      openings: [],
      sceneObjects: [],
      levels: [groundFloor],
      activeLevelId: levelId,
      createdAt: now,
      updatedAt: now,
    };

    return {
      plan: newPlan,
      past: [...state.past, state.plan].slice(-50),
      future: [],
      selectedWallId: null,
        selectedStairId: null,
      selectedObjectId: null,
      activeTool: "wall",
      editorMode: "2d",
    };
  }),



    loadGeneratedPlan: (generatedPlan) =>
      set((state) => {
        if (
          !generatedPlan ||
          typeof generatedPlan.id !== "string" ||
          typeof generatedPlan.name !== "string" ||
          generatedPlan.units !== "meters" ||
          !Array.isArray(generatedPlan.walls) ||
          !Array.isArray(generatedPlan.openings) ||
          !Array.isArray(generatedPlan.sceneObjects)
        ) {
          console.error("Invalid generated architectural plan.");
          return state;
        }

        const normalized = normalizeBuildingPlan(generatedPlan);

        return {
          plan: {
            ...normalized,
            updatedAt: new Date().toISOString(),
          },
          past: [...state.past, state.plan].slice(-50),
          future: [],
          selectedWallId: null,
        selectedStairId: null,
          selectedOpeningId: null,
          selectedObjectId: null,
          activeTool: "select",
          editorMode: "2d",
        };
      }),

    loadTemplate: (id) =>
      set((state) => ({
        past: [...state.past, state.plan].slice(-50),
        future: [],
        plan: {
          ...createPlanFromLayout(id),
          sceneObjects: [],
        },
        selectedWallId: null,
        selectedStairId: null,
        activeTool: "select",
      })),

    addSceneObject: (assetId, position) =>
      set((state) => {
        if (!SCENE_ASSETS[assetId]) return state;
        if (!Number.isFinite(position.x) ||
            !Number.isFinite(position.y)) return state;

        const object: SceneObject = {
          id: crypto.randomUUID(),
          assetId,
          position: { ...position },
          rotation: 0,
          scale: { x: 1, y: 1, z: 1 },
        };

        return {
          past: [...state.past, state.plan].slice(-50),
          future: [],
          selectedObjectId: object.id,
          selectedWallId: null,
        selectedStairId: null,
          plan: {
            ...state.plan,
            sceneObjects: [
              ...state.plan.sceneObjects,
              object,
            ],
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    updateSceneObject: (id, changes) =>
      set((state) => {
        const existing = state.plan.sceneObjects.find(
          (object) => object.id === id
        );

        if (!existing) return state;

        const position = changes.position ?? existing.position;
        const rotation = changes.rotation ?? existing.rotation;
        const scale = changes.scale ?? existing.scale;

        if (
          !Number.isFinite(position.x) ||
          !Number.isFinite(position.y) ||
          !Number.isFinite(rotation) ||
          ![scale.x, scale.y, scale.z].every(
            (value) => Number.isFinite(value) && value > 0
          )
        ) return state;

        return {
          past: [...state.past, state.plan].slice(-50),
          future: [],
          plan: {
            ...state.plan,
            sceneObjects: state.plan.sceneObjects.map(
              (object) =>
                object.id === id
                  ? {
                      ...object,
                      position: { ...position },
                      rotation,
                      scale: { ...scale },
                    }
                  : object
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    deleteSceneObject: (id) =>
      set((state) => {
        if (!state.plan.sceneObjects.some(
          (object) => object.id === id
        )) return state;

        return {
          past: [...state.past, state.plan].slice(-50),
          future: [],
          selectedObjectId:
            state.selectedObjectId === id
              ? null
              : state.selectedObjectId,
          plan: {
            ...state.plan,
            sceneObjects: state.plan.sceneObjects.filter(
              (object) => object.id !== id
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    selectSceneObject: (selectedObjectId) =>
      set({
        selectedStairId: null,
        selectedSpaceId: null,
        selectedBuildingSurfaceV44:null,
        selectedObjectId,
        selectedWallId: null,
        selectedOpeningId: null,
      }),

    setTool: (activeTool) =>
      set((state) => ({
        activeTool,
        selectedWallId: state.activeTool === activeTool ? state.selectedWallId : null,
        selectedOpeningId: state.activeTool === activeTool ? state.selectedOpeningId : null,
        selectedObjectId: state.activeTool === activeTool ? state.selectedObjectId : null,
      })),

    setEditorMode: (editorMode) =>
      set({ editorMode }),

    selectStaircase: (selectedStairId) => set({selectedStairId,selectedWallId:null,selectedOpeningId:null,selectedObjectId:null,selectedSpaceId:null,selectedBuildingSurfaceV44:null}),

    selectWall: (selectedWallId,side='positive') =>
      set({ selectedWallId, selectedWallFaceV73O:side, selectedStairId:null, selectedOpeningId: null, selectedObjectId: null, selectedSpaceId: null, selectedBuildingSurfaceV44:null }),

    applyWallMaterialV73O: (wallId,side,finish,scope='auto') => {
      let painted=0;
      set(state=>{
        const result=applyWallFaceFinishV73O(state.plan.walls,wallId,side,finish,scope);
        painted=result.walls.filter((w,i)=>w!==state.plan.walls[i]).length;
        if(!painted)return state;
        return {past:[...state.past,state.plan].slice(-50),future:[],plan:{...state.plan,walls:result.walls,updatedAt:new Date().toISOString()}};
      });
      return painted;
    },

    clearSelection: () =>
      set({ selectedWallId: null, selectedStairId:null, selectedOpeningId: null, selectedObjectId: null, selectedSpaceId: null, selectedBuildingSurfaceV44:null }),

    // V79.3: propose -> reconcile -> audit -> commit (or reject), once per undo.
    addWall: (start, end) => {
      const validation = validateWallInput(start, end);
      if (!validation.valid) {
        set({lastWallEditFeedbackV793:{kind:'add',code:'INVALID_WALL_INPUT',message:validation.reason,at:new Date().toISOString()}});
        return false;
      }
      let created = false;
      set((state) => {
        const wall: Wall = {
          id: crypto.randomUUID(),
          start: { ...start },
          end: { ...end },
          thickness: 0.15,
          height: 2.7,
        };
        const candidate=synchronizeActiveLevel(reconcileManualFloorRegions({
          ...state.plan,
          walls:[...state.plan.walls,wall],
          updatedAt:new Date().toISOString(),
        }));
        const review=reviewWallTransactionV793(state.plan,candidate,'add',[wall.id]);
        if(!review.accepted)return {
          lastWallEditFeedbackV793:{kind:'add',code:review.code,message:review.message,at:new Date().toISOString()},
        };
        created = true;
        return {
          past:[...state.past,state.plan].slice(-50),
          future:[],
          lastWallEditFeedbackV793:null,
          plan:candidate,
        };
      });
      return created;
    },

    // V80.21: one transaction, one undo; reuse V79.3 reconciliation.
    addRectangularRoomV8021: (origin, areaFt2, widthFt) => {
      let result: {ok:boolean; message:string} = {ok:false,message:"Room not created."};
      set(state => {
        const points=rectangleRoomV8021(origin,areaFt2,widthFt);
        if(!points){result={ok:false,message:"Enter valid room dimensions (each side at least 3 ft)."};return state;}
        const lo=points[0], hi=points[2];
        const near=(xs: number[],ys: number[],margin=0.25)=>
          xs.length>0 && Math.max(...xs)+margin>=lo.x && Math.min(...xs)-margin<=hi.x &&
          Math.max(...ys)+margin>=lo.y && Math.min(...ys)-margin<=hi.y;
        // Deliberately conservative: detached rectangular rooms only in this tool.
        if(state.plan.walls.some(w=>{
          const ps=[w.start,w.end,...(w.curveControl?[w.curveControl]:[])];
          return near(ps.map(q=>q.x),ps.map(q=>q.y),Math.max(.25,w.thickness));
        }) || (state.plan.spaces??[]).some(r=>near(r.boundary.map(q=>q.x),r.boundary.map(q=>q.y))) ||
          (state.plan.levels?.find(l=>l.id===state.plan.activeLevelId)?.staircases??[]).some(st=>{
            const radius=Math.hypot(st.width,st.length)/2;
            return near([st.position.x-radius,st.position.x+radius],[st.position.y-radius,st.position.y+radius]);
          })){
          result={ok:false,message:"Choose clear space away from existing walls, rooms, slabs and stairs. Use Draw wall for connected additions."};
          return state;
        }
        let staged=state;
        const stageSet=(patch:Partial<typeof state>|((value:typeof state)=>Partial<typeof state>))=>{
          staged={...staged,...(typeof patch==="function"?patch(staged):patch)};
        };
        const stageWall=(start:Point2D,end:Point2D):boolean=>{
        const validation = validateWallInput(start, end);
        if (!validation.valid) {
          stageSet({lastWallEditFeedbackV793:{kind:'add',code:'INVALID_WALL_INPUT',message:validation.reason,at:new Date().toISOString()}});
          return false;
        }
        let created = false;
        stageSet((state) => {
          const wall: Wall = {
            id: crypto.randomUUID(),
            start: { ...start },
            end: { ...end },
            thickness: 0.15,
            height: 2.7,
          };
          const candidate=synchronizeActiveLevel(reconcileManualFloorRegions({
            ...state.plan,
            walls:[...state.plan.walls,wall],
            updatedAt:new Date().toISOString(),
          }));
          const review=reviewWallTransactionV793(state.plan,candidate,'add',[wall.id]);
          if(!review.accepted)return {
            lastWallEditFeedbackV793:{kind:'add',code:review.code,message:review.message,at:new Date().toISOString()},
          };
          created = true;
          return {
            past:[...state.past,state.plan].slice(-50),
            future:[],
            lastWallEditFeedbackV793:null,
            plan:candidate,
          };
        });
        return created;
        };
        for(let i=0;i<4;i++){
          if(!stageWall(points[i],points[(i+1)%4])){
            result={ok:false,message:staged.lastWallEditFeedbackV793?.message??"A wall failed validation. No room was added."};
            return state;
          }
        }
        const center={x:(lo.x+hi.x)/2,y:(lo.y+hi.y)/2};
        const detected=detectRoomsV8021(staged.plan.walls).some(room=>
          room.points.length>=4 && room.area>0 &&
          Math.min(...room.points.map(q=>q.x))<center.x &&
          Math.max(...room.points.map(q=>q.x))>center.x &&
          Math.min(...room.points.map(q=>q.y))<center.y &&
          Math.max(...room.points.map(q=>q.y))>center.y);
        if(!detected){result={ok:false,message:"The four walls did not resolve to a closed room. Nothing changed."};return state;}
        result={ok:true,message:"Room added. Select its label to rename or floor to change material."};
        return {...staged,past:[...state.past,state.plan].slice(-50),future:[],activeTool:"select" as const};
      });
      return result;
    },


    selectOpening: (selectedOpeningId) => set({ selectedOpeningId, selectedStairId:null, selectedWallId: null, selectedObjectId: null, selectedSpaceId: null, selectedBuildingSurfaceV44:null }),

    selectSpace: (selectedSpaceId) => set(state=>({selectedSpaceId: selectedSpaceId && state.plan.spaces?.some(s=>s.id===selectedSpaceId && s.visible && s.kind!=="void") ? selectedSpaceId : null, selectedStairId:null, selectedWallId:null, selectedOpeningId:null, selectedObjectId:null,selectedBuildingSurfaceV44:null})),

    selectBuildingSurfaceV44: (surface) => set(state => {
      if(surface && !state.plan.levels?.some(level=>level.id===surface.levelId))return state;
      return {selectedBuildingSurfaceV44:surface,selectedStairId:null,selectedSpaceId:null,
        selectedWallId:null,selectedOpeningId:null,selectedObjectId:null};
    }),
    updateBuildingSurfaceFinishV44: (surface,finish) => {
      let changed=false;
      set(state=>{
        if(!isBuildingSurfaceFinishV44(surface.kind,finish))return state;
        const levels=state.plan.levels;
        if(!levels?.some(l=>l.id===surface.levelId))return state;
        const field=surface.kind==="ceiling"?"ceilingFinishV44":"slabFinishV44";
        const before=levels.find(l=>l.id===surface.levelId);
        if(!before || before[field]===finish)return state;
        const nextLevels=levels.map(level=>level.id===surface.levelId?
          {...level,[field]:finish}:level);
        changed=true;
        return {past:[...state.past,state.plan].slice(-50),future:[],
          plan:{...state.plan,levels:nextLevels,updatedAt:new Date().toISOString()}};
      });
      return changed;
    },

    selectFloorRoom: (room) => set((state) => {
      if(room.points.length<3 || room.area<=0 || !triangulateFloorRegionV54(room.points)) return state;
      const spaces=state.plan.spaces??[];
      const candidates=spaces.filter(space=>space.visible && space.kind!=='void' &&
        ['interior','garage','patio','terrace','balcony'].includes(space.kind) && space.boundary.length>=3);
      const overlapping=candidates.filter(space=>approximateOverlapAreaV67B(room.points,space.boundary)>1e-6);
      const current=overlapping.length===1 &&
        approximateOverlapAreaV67B(room.points,overlapping[0].boundary)>=polygonAreaV67B(room.points)-1e-6 ? overlapping[0] : undefined;
      if(!current && (overlapping.length || candidates.some(space=>!triangulateFloorRegionV54(space.boundary)) ||
        spaces.some(space=>space.kind==='void' && (!triangulateFloorRegionV54(space.boundary)||approximateOverlapAreaV67B(room.points,space.boundary)>1e-6)))) return state;
      if(current) return {...state,selectedSpaceId:current.id,selectedStairId:null,selectedWallId:null,selectedOpeningId:null,selectedObjectId:null,selectedBuildingSurfaceV44:null,activeTool:"select"};
      const created = {id:`room-floor-${room.id}`, name:`Room floor`,kind:"interior" as const,
        boundary:room.points.map(p=>({...p})),floor:{materialId:"oak-natural" as const,rotation:0,scale:1},
        elevation:state.plan.levels?.find(l=>l.id===state.plan.activeLevelId)?.elevation??0,
        visible:true,source:"manual" as const};
      return {past:[...state.past,state.plan].slice(-50),future:[],
        plan:synchronizeActiveLevel({...state.plan,spaces:[...(state.plan.spaces??[]),created],updatedAt:new Date().toISOString()}),
        selectedSpaceId:created.id,selectedStairId:null,selectedWallId:null,selectedOpeningId:null,selectedObjectId:null,selectedBuildingSurfaceV44:null,activeTool:"select"};
    }),

    updateSurfaceFinishV27: (finish) => set(state => {
      if (!isSurfaceFinishV27(finish)) return state;

      const selected = state.plan.spaces?.find(
        space => space.id === state.selectedSpaceId
      );

      if (!selected ||
          selected.floor.materialId === "pool-water")
        return state;

      if (
        (selected.floor.surfaceFinishV27 ?? "original")
        === finish
      ) return state;

      const spaces = (state.plan.spaces ?? []).map(space =>
        space.id === selected.id
          ? {
              ...space,
              floor: {
                ...space.floor,
                surfaceFinishV27: finish
              }
            }
          : space
      );

      return {
        past: [...state.past,state.plan].slice(-50),
        future: [],
        plan: synchronizeActiveLevel({
          ...state.plan,
          spaces,
          updatedAt: new Date().toISOString()
        })
      };
    }),

    updateFloorMaterial: (materialId, all=false) => set(state => {
      const selected = state.plan.spaces?.find(space=>space.id===state.selectedSpaceId);
      if(!all && !selected) return state;
      const next = (state.plan.spaces??[]).map(space =>
        (all ? space.kind==="interior" : space.id===state.selectedSpaceId)
          ? {...space,floor:{...space.floor,materialId,color:undefined}} : space);
      if(next.every((space,i)=>space.floor.materialId===state.plan.spaces?.[i]?.floor.materialId)) return state;
      return {past:[...state.past,state.plan].slice(-50),future:[],plan:synchronizeActiveLevel({...state.plan,spaces:next,updatedAt:new Date().toISOString()})};
    }),

    updateOpening: (id, changes) => {
      let updated = false;
      set((state) => {
        const opening = state.plan.openings.find((item) => item.id === id);
        if (!opening) return state;
        const wall = state.plan.walls.find((item) => item.id === opening.wallId);
        if (!wall || wall.curveControl) return state;
        const next = { ...opening, ...changes, id: opening.id, wallId: opening.wallId, type: opening.type };
        const length = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
        const clearance = 0.15;
        const values = [next.offset, next.width, next.height, next.sillHeight];
        if (!values.every(Number.isFinite) || next.width < 0.3 || next.height < 0.3 || next.sillHeight < 0 ||
          (next.type === "door" && next.sillHeight !== 0) ||
          next.offset - next.width / 2 < clearance - 0.00001 ||
          next.offset + next.width / 2 > length - clearance + 0.00001 ||
          next.sillHeight + next.height > wall.height + 0.00001) return state;
        const overlaps = state.plan.openings.some((other) => other.id !== id && other.wallId === next.wallId &&
          next.offset - next.width / 2 < other.offset + other.width / 2 + clearance &&
          next.offset + next.width / 2 > other.offset - other.width / 2 - clearance);
        if (overlaps) return state;
        if (next.trimProfile && !["minimal", "flat", "craftsman"].includes(next.trimProfile)) return state;
        if (next.trimFinish && !["white", "oak", "charcoal", "bronze"].includes(next.trimFinish)) return state;
        if (next.doorFinish && !["original", "white", "oak", "charcoal", "sage"].includes(next.doorFinish)) return state;
        if (next.glazing && !["clear", "frosted", "smoked"].includes(next.glazing)) return state;
        if (next.windowDivisions && !["single", "two-lite", "six-lite"].includes(next.windowDivisions)) return state;
        if (next.type !== "window" && next.shapePoints?.length) return state;
        if (validateWindowCutV43(next,wall)) return state;
        if (wall.sculptCutsV73Q7?.some(c=>!reviewWallSculptV73Q7(
          wall,state.plan.openings.map(o=>o.id===id?next:o),wall.sculptCutsV73Q7??[],c,c.id).valid))return state;
        if (values.every((value, index) => value === [opening.offset, opening.width, opening.height, opening.sillHeight][index]) &&
            next.trimProfile === opening.trimProfile && next.trimFinish === opening.trimFinish &&
            next.doorFinish === opening.doorFinish && next.glazing === opening.glazing &&
            next.windowDivisions === opening.windowDivisions &&
            JSON.stringify(next.shapePoints??null) === JSON.stringify(opening.shapePoints??null)) {
          updated = true;
          return state;
        }
        updated = true;
        return { past: [...state.past, state.plan].slice(-50), future: [],
          plan: synchronizeActiveLevel({ ...state.plan, openings: state.plan.openings.map((item) => item.id === id ? next : item), updatedAt: new Date().toISOString() }) };
      });
      return updated;
    },

    deleteOpening: (id) => set((state) => {
      if (!state.plan.openings.some((opening) => opening.id === id)) return state;
      return { past: [...state.past, state.plan].slice(-50), future: [], selectedOpeningId: null,
        plan: { ...state.plan, openings: state.plan.openings.filter((opening) => opening.id !== id), updatedAt: new Date().toISOString() } };
    }),

    addOpening: (wallId, offset, type) => {
      let created = false;

      set((state) => {
        const wall = state.plan.walls.find(
          (item) => item.id === wallId
        );

        if (!wall) return state;
        if (!Number.isFinite(offset)) return state;
        if (type !== "door" && type !== "window") return state;

        const length = wallArcLength(wall);

        const width = type === "door" ? 0.9 : 1.2;
        const height = type === "door" ? 2.1 : 1.2;
        const sillHeight = type === "door" ? 0 : 0.9;

        // Offset means the distance from the wall start
        // to the CENTER of the opening, in meters.
        const clearance = 0.15;
        const start = offset - width / 2;
        const end = offset + width / 2;

        if (
          start < clearance ||
          end > length - clearance ||
          sillHeight + height > wall.height
        ) {
          return state;
        }

        const overlaps = state.plan.openings.some((item) => {
          if (item.wallId !== wallId) return false;

          const itemStart = item.offset - item.width / 2;
          const itemEnd = item.offset + item.width / 2;

          return (
            start < itemEnd + clearance &&
            end > itemStart - clearance
          );
        });

        if (overlaps) return state;

        const opening: Opening = {
          id: crypto.randomUUID(),
          wallId,
          type,
          offset,
          width,
          height,
          sillHeight,
        };

        if(wall.sculptCutsV73Q7?.some(c=>!reviewWallSculptV73Q7(
          wall,[...state.plan.openings,opening],wall.sculptCutsV73Q7??[],c,c.id).valid))return state;

        created = true;

        return {
          past: [...state.past, state.plan].slice(-50),
          future: [],
          plan: {
            ...state.plan,
            openings: [...state.plan.openings, opening],
            updatedAt: new Date().toISOString(),
          },
        };
      });

      return created;
    },

    // V73Q7: one validated undoable wall-cut transaction; no window/door fixtures.
    addWallSculptV73Q7: (wallId,cut) => {
      let applied=false;
      set(state=>{
        const wall=state.plan.walls.find(w=>w.id===wallId);
        if(!wall||!cut.id||wall.sculptCutsV73Q7?.some(c=>c.id===cut.id))return state;
        const review=reviewWallSculptV73Q7(wall,state.plan.openings,wall.sculptCutsV73Q7??[],cut);
        if(!review.valid)return state;
        applied=true;
        const walls=state.plan.walls.map(w=>w.id===wallId?{
          ...w,sculptCutsV73Q7:[...(w.sculptCutsV73Q7??[]),cut]}:w);
        return {past:[...state.past,state.plan].slice(-50),future:[],
          plan:synchronizeActiveLevel({...state.plan,walls,updatedAt:new Date().toISOString()})};
      });
      return applied;
    },
    removeWallSculptV73Q7: (wallId,cutId) => {
      let applied=false;
      set(state=>{
        const wall=state.plan.walls.find(w=>w.id===wallId);
        if(!wall?.sculptCutsV73Q7?.some(c=>c.id===cutId))return state;
        applied=true;
        const walls=state.plan.walls.map(w=>w.id===wallId?{
          ...w,sculptCutsV73Q7:(w.sculptCutsV73Q7??[]).filter(c=>c.id!==cutId)}:w);
        return {past:[...state.past,state.plan].slice(-50),future:[],
          plan:synchronizeActiveLevel({...state.plan,walls,updatedAt:new Date().toISOString()})};
      });
      return applied;
    },
    // TECHUVO_CONNECTED_WALL_CONSTRAINTS_V1
    updateWall: (id, changes) =>
      set((state) => {
        const originalWall = state.plan.walls.find(
          (wall) => wall.id === id
        );

        if (!originalWall) return state;

        const updatedWall: Wall = {
          ...originalWall,
          ...changes,
          id: originalWall.id,
        };

        // A wall cannot be resized so that its saved custom apertures fall
        // outside the new outline or collide with doors and windows.
        if(updatedWall.sculptCutsV73Q7?.some(c=>!reviewWallSculptV73Q7(
          updatedWall,state.plan.openings,updatedWall.sculptCutsV73Q7??[],c,c.id).valid))return state;

        const tolerance = 0.001;

        const distance = (
          a: { x: number; y: number },
          b: { x: number; y: number }
        ) => Math.hypot(a.x - b.x, a.y - b.y);

        const startMoved =
          distance(originalWall.start, updatedWall.start) > 0.0000001;

        const endMoved =
          distance(originalWall.end, updatedWall.end) > 0.0000001;

        // Detect connections from the ORIGINAL geometry.
        // This prevents accidental snapping to unrelated nearby walls.
        const nextWalls = state.plan.walls.map((wall) => {
          if (wall.id === id) return updatedWall;

          let nextStart = wall.start;
          let nextEnd = wall.end;

          if (
            startMoved &&
            distance(wall.start, originalWall.start) <= tolerance
          ) {
            nextStart = { ...updatedWall.start };
          } else if (
            endMoved &&
            distance(wall.start, originalWall.end) <= tolerance
          ) {
            nextStart = { ...updatedWall.end };
          }

          if (
            startMoved &&
            distance(wall.end, originalWall.start) <= tolerance
          ) {
            nextEnd = { ...updatedWall.start };
          } else if (
            endMoved &&
            distance(wall.end, originalWall.end) <= tolerance
          ) {
            nextEnd = { ...updatedWall.end };
          }

          if (
            nextStart === wall.start &&
            nextEnd === wall.end
          ) {
            return wall;
          }

          return {
            ...wall,
            start: nextStart,
            end: nextEnd,
          };
        });

        // Validate the entire resulting wall set before committing.
        const valid = nextWalls.every((wall) =>
          validateWallInput(
            wall.start,
            wall.end,
            wall.thickness,
            wall.height
          ).valid
        );

        if (!valid) return {lastWallEditFeedbackV793:{kind:'update',code:'INVALID_WALL_INPUT',message:'One or more connected walls would become too short or have invalid dimensions.',at:new Date().toISOString()}};

        const changed = nextWalls.some((wall, index) => {
          const before = state.plan.walls[index];

          return (
            wall.start.x !== before.start.x ||
            wall.start.y !== before.start.y ||
            wall.end.x !== before.end.x ||
            wall.end.y !== before.end.y ||
            wall.thickness !== before.thickness ||
            wall.height !== before.height ||
            wall.materialId !== before.materialId ||
            wall.curveControl?.x !== before.curveControl?.x ||
            wall.curveControl?.y !== before.curveControl?.y
          );
        });

        if (!changed) return state;

        // Connected endpoints + derived manual floor topology form ONE candidate.
        // No plan data is written until the full candidate passes the geometry gate.
        const candidate=synchronizeActiveLevel(reconcileManualFloorRegions({
          ...state.plan,
          walls:nextWalls,
          updatedAt:new Date().toISOString(),
        }));
        const affectedIds=nextWalls.filter((wall,index)=>wall!==state.plan.walls[index]).map(w=>w.id);
        const review=reviewWallTransactionV793(state.plan,candidate,'update',affectedIds);
        if(!review.accepted)return {lastWallEditFeedbackV793:{kind:'update',code:review.code,message:review.message,at:new Date().toISOString()}};
        return {
          past:[...state.past,state.plan].slice(-50),
          future:[],
          lastWallEditFeedbackV793:null,
          plan:candidate,
        };
      }),

    deleteSelectedWall: () =>
      set((state) => {
        if (!state.selectedWallId) return state;
        const id=state.selectedWallId;
        const candidate=synchronizeActiveLevel(reconcileManualFloorRegions({
          ...state.plan,
          walls:state.plan.walls.filter(wall=>wall.id!==id),
          // Authored openings are hosted by walls; deleting a wall also deletes its openings.
          openings:state.plan.openings.filter(opening=>opening.wallId!==id),
          updatedAt:new Date().toISOString(),
        }));
        const review=reviewWallTransactionV793(state.plan,candidate,'delete',[id]);
        if(!review.accepted)return {lastWallEditFeedbackV793:{kind:'delete',code:review.code,message:review.message,at:new Date().toISOString()}};
        return {
          past:[...state.past,state.plan].slice(-50),
          future:[],
          lastWallEditFeedbackV793:null,
          plan:candidate,
          selectedWallId:null,
        };
      }),

    undo: () =>
      set((state) => {
        if (!state.past.length) return state;

        const previous = state.past[state.past.length - 1];

        return {
          plan: previous,
          lastWallEditFeedbackV793:null,
          past: state.past.slice(0, -1),
          future: [state.plan, ...state.future].slice(0, 50),
          selectedWallId: null,
        selectedStairId: null,
          selectedObjectId: null,
        };
      }),

    redo: () =>
      set((state) => {
        if (!state.future.length) return state;

        const next = state.future[0];

        return {
          plan: next,
          lastWallEditFeedbackV793:null,
          past: [...state.past, state.plan].slice(-50),
          future: state.future.slice(1),
          selectedWallId: null,
          selectedObjectId: null,
        };
      }),
  }));


// Synchronize edits to the currently selected building level.
// Switching floors and restoring undo/redo snapshots must not
// overwrite the destination level with the previous floor's geometry.
let synchronizingLevel = false;

useArchitectStore.subscribe((state, previousState) => {
  if (synchronizingLevel || state.plan === previousState.plan) {
    return;
  }

  const current = state.plan;
  const previous = previousState.plan;

  const sameLevel =
    current.activeLevelId === previous.activeLevelId;

  // V73A: room labels, manually drawn floors and finishes are geometry state too.
  // Older code only observed walls/openings/sceneObjects, so a space-only edit
  // could leave the active-level snapshot behind until the next level switch.
  const editorDataChanged =
    current.walls !== previous.walls ||
    current.openings !== previous.openings ||
    current.sceneObjects !== previous.sceneObjects ||
    current.spaces !== previous.spaces;

  const historyRestored =
    state.past.length < previousState.past.length ||
    (
      state.future.length < previousState.future.length &&
      state.past.length > previousState.past.length
    );

  if (!sameLevel || !editorDataChanged || historyRestored) {
    return;
  }

  // Already coherent? Avoid nested state notifications and redundant autosaves.
  const active = current.levels?.find(level => level.id === current.activeLevelId);
  if (active && active.walls === current.walls &&
      active.openings === current.openings &&
      active.sceneObjects === current.sceneObjects &&
      active.spaces === current.spaces) return;

  const normalized = synchronizeActiveLevel(current);

  if (!normalized.levels) return;

  synchronizingLevel = true;

  try {
    useArchitectStore.setState({ plan: normalized });
  } finally {
    synchronizingLevel = false;
  }
});

// Persist the latest complete project after each state transition.
useArchitectStore.subscribe((state, previousState) => {
  // During an active-level sync, Zustand invokes subscribers reentrantly.
  // The outer notification refers to the superseded unsynchronized snapshot.
  // Never persist it over the newer normalized project.
  if (state.plan !== previousState.plan &&
      state.plan === useArchitectStore.getState().plan) {
    savePlan(state.plan);
  }
});
