/**
 * TECHUVO BIM / MEP READINESS SCHEMA V65
 *
 * All lengths and polygon coordinates are metres. Spatial geometry for the
 * existing editor remains owned by FloorPlan/BuildingLevel/Wall/Space.
 * Everything here is OPTIONAL metadata, not active rendering, physics, MEP
 * routing, fabrication, code compliance, load analysis, or IFC export.
 */
export type BimPoint2D = Readonly<{x: number; y: number}>;
export type BimDisciplineV65 = "electrical" | "hvac" | "plumbing" | "fire-protection" | "controls" | "other";
export type BimAssemblyLayerRoleV65 =
  | "finish" | "sheathing" | "structural" | "insulation" | "membrane"
  | "air-gap" | "service-cavity" | "ceiling-finish" | "subfloor" | "other";

export interface BimAssemblyLayerV65 {
  id: string;
  name: string;
  role: BimAssemblyLayerRoleV65;
  thicknessM: number;
  materialId?: string;
  /** Designated zone, not a proof that any route is physically clear. */
  reservableForServices?: boolean;
}
export interface BimAssemblyV65 {
  id: string;
  layers: BimAssemblyLayerV65[]; // ordered exterior->interior for walls; top->bottom for slabs
  /** Informational: existing Wall.thickness / slab generator remains authoritative. */
  nominalThicknessM?: number;
  comments?: string;
}
export interface BimSpaceClassificationV65 {
  occupancyType?: string;          // e.g. residential-bedroom / industrial-grow-room
  useProfileId?: string;           // future configurable rules, no residential assumptions
  conditioned?: boolean;
  thermalZoneId?: string;
  loadTags?: string[];             // crop lights, servers, industrial equipment, etc.
}

export type BimHostKindV65 = "wall" | "slab" | "ceiling" | "roof" | "column";
export interface BimHostAttachmentV65 {
  hostKind: BimHostKindV65;
  hostId: string;
  /** Along host baseline, measured in metres from the first wall endpoint. */
  offsetAlongHostM?: number;
  /** Height above FINISHED floor; NOT raw level elevation. */
  heightAboveFinishedFloorM?: number;
  localOffsetM?: {x:number; y:number; z:number};
}
export interface BimHostedFixtureV65 {
  id: string;
  name: string;
  kind: string;                    // outlet, luminaire, diffuser, plumbing fixture, ...
  discipline: BimDisciplineV65;
  levelId: string;
  attachment: BimHostAttachmentV65;
  portIds?: string[];
  properties?: Record<string,string|number|boolean|null>;
}

/** A shaft is a VERTICAL CONNECTOR RESERVATION; cutters are a separate future pass. */
export interface BimVerticalShaftV65 {
  id: string;
  name?: string;
  purpose: "stair" | "elevator" | "atrium" | "mep" | "other";
  fromLevelId: string;
  toLevelId: string;
  footprint: BimPoint2D[];
  /** Its existence does not yet cut a hole in any slab. */
  requestedSlabVoid?: boolean;
  mepChase?: boolean;
  reservedDisciplines?: BimDisciplineV65[];
}

/** Port graph accommodates branched piping/ducting and looped electric networks. */
export interface BimMepPortV65 {
  id: string;
  ownerId: string;
  discipline: BimDisciplineV65;
  direction?: "input" | "output" | "bidirectional";
  nominalSizeM?: number;
}
export interface BimMepConnectionV65 {
  id: string;
  fromPortId: string;
  toPortId: string;
  /** Freeform directed/undirected topology: direction resolved per network. */
  directionality?: "directed" | "undirected";
}
export interface BimMepSystemV65 {
  id: string;
  name: string;
  discipline: BimDisciplineV65;
  ports?: BimMepPortV65[];
  connections?: BimMepConnectionV65[];
}

/** Future roof ownership metadata; legacy FloorPlan.roof remains the active solver input. */
export interface BimRoofSectionV65 {
  id: string;
  ownerLevelId: string;
  footprint: BimPoint2D[];
  style: "gable" | "hip" | "shed" | "flat" | "gambrel" | "custom";
  boundaryMode?: "auto" | "manual";
  pitchDegrees?: number;
}

/** FloorPlan currently represents one building: don't duplicate walls/levels here. */
/**
 * Explicit user-authored slab opening, in plan X/Y metres. This is opt-in
 * construction data; it is not a staircase and has no implicit roof effect.
 * V66 currently accepts simple, convex polygons. Complex atriums require
 * decomposition or a later robust polygon union kernel.
 */
export interface BimManualSlabVoidV66 {
  id: string;
  targetLevelId: string;
  footprint: BimPoint2D[];
  purpose: "atrium" | "opening" | "service" | "other";
}

export interface BimBuildingExtensionV65 {
  schemaVersion: 1;
  buildingId?: string;
  shafts?: BimVerticalShaftV65[];
  /** Optional manually drawn floor holes; validated before cutting geometry. */
  manualSlabVoidsV66?: BimManualSlabVoidV66[];
  hostedFixtures?: BimHostedFixtureV65[];
  systems?: BimMepSystemV65[];
  roofSections?: BimRoofSectionV65[];
}
