import type { SceneObject } from "./sceneObjects";
// TECHUVO_MEP_READY_SCHEMA_V65 -- metadata only; no MEP UI/geometry/simulation.
import type {
  BimAssemblyV65,
  BimBuildingExtensionV65,
  BimSpaceClassificationV65,
} from "./bimV65";

export type Point2D = {
  x: number;
  y: number;
};

export type WallMaterialId = `library:${string}` | "plaster-white" | "plaster-warm" | "oak-panel" | "walnut-panel" | "brick-red" | "limestone" | "concrete" | "siding-charcoal";

/** Wall-local +Z/-Z faces, independent from wall direction and room IDs. */
export type WallFaceSideV73O = 'positive' | 'negative';
export type WallPaintScopeV73O = 'auto' | 'room' | 'exterior' | 'face';
/** Custom wall apertures use wall-local meters (x along wall, y above level).
 * Kept separate from window and door fixtures and serialized with each wall. */
export type WallSculptCutV73Q7 = {
  id: string;
  kind: 'rectangle' | 'arch' | 'polygon';
  points: Point2D[];
};
export type Wall = {
  materialId?: WallMaterialId;
  sculptCutsV73Q7?: WallSculptCutV73Q7[];
  /** Optional independent visible face finishes; legacy materialId remains cap/core fallback. */
  faceFinishesV73O?: Partial<Record<WallFaceSideV73O,WallMaterialId>>;
  id: string;
  start: Point2D;
  end: Point2D;
  thickness: number;
  height: number;
  curveControl?: Point2D;
  /** MEP-ready wall assembly. Legacy `thickness` remains the geometry authority. */
  assemblyV65?: BimAssemblyV65;
};

export type Opening = {
  id: string;
  wallId: string;
  type: "door" | "window";
  offset: number;
  width: number;
  height: number;
  sillHeight: number;
  /** Optional parametric door/window casing, shared by 2D, 3D and saved projects. */
  trimProfile?: "minimal" | "flat" | "craftsman";
  trimFinish?: "white" | "oak" | "charcoal" | "bronze";
  /** Door leaf tint; keeps the existing hinged door asset and animation. */
  doorFinish?: "original" | "white" | "oak" | "oak-dark" | "charcoal" | "sage";

  /** Parametric door appearance, independent of wall opening geometry. */
  doorDesignV48?: "classic" | "flush" | "shaker" | "glazed" | "legacy";
  glazing?: "clear" | "frosted" | "smoked";
  windowDivisions?: "single" | "two-lite" | "six-lite";
  /** Counter-clockwise normalized custom aperture vertices, x/y in [0..1].
   * Rectangle is represented by undefined, for backward compatibility. */
  shapePoints?: Point2D[];
};


// TECHUVO_EDITABLE_ARCHITECTURAL_SPACES_V1

export type ArchitecturalSpaceKind =
  | "interior"
  | "terrace"
  | "patio"
  | "pool"
  | "garage"
  | "balcony"
  | "garden"
  | "void"
  | "other";

export type FloorMaterialId =
  | `library:${string}`
  | "oak-natural"
  | "oak-dark"
  | "marble-white"
  | "concrete-polished"
  | "ceramic-tile"
  | "stone-travertine"
  | "outdoor-pavers"
  | "pool-water"
  | "custom";

export type SurfaceFinishV27 =
  | "original"
  | "matte"
  | "satin"
  | "polished"
  | "high-gloss";

export type FloorFinish = {
  surfaceFinishV27?: SurfaceFinishV27;
  materialId: FloorMaterialId;
  color?: string;
  rotation: number;
  scale: number;
};

export type ArchitecturalSpace = {
  id: string;
  name: string;
  kind: ArchitecturalSpaceKind;
  boundary: Point2D[];
  floor: FloorFinish;
  elevation: number;
  visible: boolean;
  /** Room has no conventional ceiling at the next elevation; this does NOT erase its own supporting floor. */
  openToAbove?: boolean;
  source?: "ai" | "manual" | "imported";
  confidence?: number;
  /** Explicit floor intent; never inferred from room names. Does not certify structural support. */
  floorOwnershipV8016B7?: "wall-room" | "open-platform" | "manual-slab";
  /** Occupancy and thermal classification. Computed load/volume not serialized. */
  classificationV65?: BimSpaceClassificationV65;
};

// TECHUVO_EDITABLE_STAIRCASE_OBJECTS_V1
// Parametric staircases connecting independently editable building levels.

export type StaircaseType =
  | "straight"
  | "l-shaped"
  | "u-shaped"
  | "spiral"
  | "curved"
  | "custom"
  | "bifurcated";

export type StaircaseMaterial =
  | "oak"
  | "walnut"
  | "concrete"
  | "marble"
  | "steel";

// TECHUVO_STAIRCASE_DESIGN_SYSTEM_V1
// Optional settings preserve compatibility with existing saved projects.

export type StaircaseRailingStyle =
  | "none"
  | "glass"
  | "wrought-iron"
  | "steel"
  | "timber"
  | "cable"
  | "decorative";

export type StaircaseRailingSpecification = {
  style: StaircaseRailingStyle;
  height: number;
  postSpacing: number;
  handrailProfile: "round" | "square" | "custom";
  handrailMaterial: string;
  infillMaterial: string;
  leftEnabled: boolean;
  rightEnabled: boolean;
  landingEnabled: boolean;
};

export type StaircaseFinishSpecification = {
  treadMaterial: string;
  riserMaterial: string;
  stringerMaterial: string;
  landingMaterial: string;
  nosingDepth: number;
};

export type StaircaseConstructionSpecification = {
  construction:
    | "closed-riser"
    | "open-riser"
    | "floating"
    | "monolithic";
  treadDepth: number;
  targetRiserHeight: number;
  stringerStyle: "closed" | "open" | "central" | "none";
  landingThickness: number;
};

export type StaircaseDesignSpecification = {
  presetId?: string;
  railing?: StaircaseRailingSpecification;
  finishes?: StaircaseFinishSpecification;
  construction?: StaircaseConstructionSpecification;
};

// Optional parametric shape controls.
// Coordinates are local to the staircase; position and rotation
// transform the entire assembly in the architectural plan.
export type StaircasePathControl = {
  x: number;
  y: number;
};

export type StaircaseShapeSpecification = {
  curveRadius?: number;
  sweepAngle?: number;
  clockwise?: boolean;
  pathPoints?: StaircasePathControl[];
  landingPositions?: number[];
  branchWidth?: number;
  branchSeparation?: number;
};

export type ArchitecturalStaircase = {
  id: string;
  name: string;
  type: StaircaseType;

  position: Point2D;
  rotation: number;

  sourceLevelId: string;
  destinationLevelId: string;

  width: number;
  length: number;
  totalRise: number;

  stepCount: number;
  landingDepth: number;

  material: StaircaseMaterial;
  design?: StaircaseDesignSpecification;
  shape?: StaircaseShapeSpecification;
  /** Linked stair drives flights and stairwell holes from the same authored path. */
  assemblyVersion?: 47;
  enclosureV47?: {left:"full-wall"|"half-wall"|"railing"|"glass"|"open";right:"full-wall"|"half-wall"|"railing"|"glass"|"open";leftFinish?:WallMaterialId;rightFinish?:WallMaterialId;};

  // TECHUVO_FIT_TO_HOUSE_OPENING_V1
  // Fitted straight flights use an upper-landing-preserving floor opening.
  fitMode?: "straight-v1";

  railingLeft: boolean;
  railingRight: boolean;

  // TECHUVO_UNIFIED_STAIR_CORE_V11
  // "half-wall" encloses the flight sides; entry and exit remain open.
  enclosure?: "open" | "half-wall";

  visible: boolean;
};

export type BuildingLevel = {
  /** V44: selectable interior ceiling surface; independent from roof style. */
  ceilingFinishV44?: import("../engine/geometry/buildingSurfaceFinishesV44").CeilingFinishIdV44;
  /** V44: visual finish of exposed structural slab, not room flooring or physics. */
  slabFinishV44?: import("../engine/geometry/buildingSurfaceFinishesV44").SlabFinishIdV44;
  id: string;
  name: string;
  index: number;
  elevation: number;
  height: number;
  walls: Wall[];
  openings: Opening[];
  sceneObjects: SceneObject[];
  spaces?: ArchitecturalSpace[];
  staircases?: ArchitecturalStaircase[];
  // TECHUVO_LINKED_STAIR_VOIDS_V24
  floorOpenings?: import("../engine/geometry/linkedStairVoidsV24").FloorOpeningV24[];
  /** Assembly layer definitions only. Existing floor/ceiling renderers stay authoritative. */
  slabAssemblyV65?: BimAssemblyV65;
  ceilingAssemblyV65?: BimAssemblyV65;
};

export type RoofAreaControlV40 = {
  // Keys are derived from building level IDs and a stable exterior wall ID.
  pitch?: number;
  fitMode?: "auto" | "exact";
  ridgeDirection?: "auto" | "x" | "z";
};

export type RoofConfig = {
  /** Edit each actual level/exterior-mass roof independently (V40). */
  areaOverrides?: Record<string, RoofAreaControlV40>;
  /** V41: optional exact/auto settings on wall-derived internal roof wings. */
  wingOverridesV41?: Record<string,{pitchDegrees?:number;ridgeDirection?:'auto'|'x'|'y';fitMode?:'auto'|'exact'}>;

  /** Auto chooses highest geometrically valid slope at or below requested pitch;
   * Exact respects the requested pitch and returns actionable design blockers. */
  fitMode?: "auto" | "exact";

  /** Per-wing parametric roof sculpting; stored with the architectural plan. */
  sculptSections?: Record<string, {ridgeOffset?: number; targetRise?: number; pitch?: number}>;
  /** Peak rise in metres above section eaves for the experimental engine; undefined uses roof pitch. */
  targetRidgeRise?: number;
  experimentalSectionSolver?: boolean;
  pbrMaterialId?: import("../data/roofPbrFinishes").RoofPbrId;
  footprint?: Point2D[];
  style: "gable" | "hip" | "shed" | "flat";
  pitch: number;
  overhang: number;
  ridgeDirection: "auto" | "x" | "z";
  finish: "shingle-charcoal" | "shingle-weathered" | "metal-black" | "metal-bronze" | "clay-terracotta" | "slate-gray";
};

export type FloorPlan = {
  /** V76: exterior porches/patios/decks are independent from structural floor slabs. */
  outdoorSlabs?: import('../engine/exterior/outdoorPlatformsV76').OutdoorPlatformV76[];
  /** V74: saved parcel and site environment (undo/redo + autosave included). */
  siteV74?: import("../engine/site/siteModelV74").SiteConfigV74;
  /** V73J: authored stair-core drafts. Never treated as built stairs or slab holes. */
  stairCoreDraftsV73J?: import("../engine/geometry/stairCoreDraftV73J").SavedStairCoreDraftV73J[];
  /** Opt-in BIM/MEP registry; absent on all existing saved plans until authored. */
  bimV65?: BimBuildingExtensionV65;
  blueprintOptOutV58?: boolean;
  roof?: RoofConfig;
  id: string;
  name: string;
  units: "meters";
  walls: Wall[];
  openings: Opening[];
  sceneObjects: SceneObject[];
  spaces?: ArchitecturalSpace[];
  levels?: BuildingLevel[];
  activeLevelId?: string;
  createdAt: string;
  updatedAt: string;
};

export type EditorTool =
  | "select"
  | "wall"
  | "floor"
  | "door"
  | "window"
  | "pan"
  | "staircase"
  | "measure";

export type EditorMode =
  | "2d"
  | "3d"
  | "split";
