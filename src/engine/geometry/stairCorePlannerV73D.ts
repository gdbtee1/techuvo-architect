/** TECHUVO V73D — parametric multistory switchback stair CORE preview.
 * This is an immutable planning contract, NOT an applied staircase, Boolean
 * opening, Rapier collider, or code-compliance certification.
 * Coordinates are project x/y (rendered x/z), elevations are world Y (meters).
 * The planner is agnostic to project category and existing template identity.
 */
import type { FloorPlan, Point2D } from '../../types/architecture';

export type CoreIssueV73D = {
  code: string;
  severity: 'error' | 'warning';
  detail: string;
  levelId?: string;
};
export type CoreSpecV73D = {
  id: string;
  /** Consecutive authored level IDs, bottom to top. A core may start above ground. */
  levelIds: string[];
  /** Center of the two-flight stair core at its lower/front edge (metres). */
  origin: Point2D;
  /** Rotation of the entire core in project x/z space, clockwise in degrees. */
  rotationDegrees: number;
  flightWidth: number;
  /** Clear space between the two parallel flights (not a structural width). */
  flightGap: number;
  /** Plan run length, excluding the intermediate turning landing. */
  runLength: number;
  /** Landing behind the two runs at the turn. */
  turnLandingDepth: number;
  /** Area that must remain SOLID at every level's front entry/exit. */
  frontLandingDepth: number;
  /** Desired riser height. Actual per-story riser height is fitted to the elevation. */
  targetRiserHeight?: number;
  /** Minimum allowed tread depth for this *planning* profile, not code certification. */
  minimumTreadDepth?: number;
  /** Extra width reserved around run/landing for future cutter/guard review. */
  reviewClearance?: number;
};
export type CoreVertex3V73D = { x: number; y: number; elevation: number };
export type CoreFlightV73D = {
  id: string;
  connectionId: string;
  indexWithinConnection: 0 | 1;
  from: CoreVertex3V73D;
  to: CoreVertex3V73D;
  riserCount: number;
  riserHeight: number;
  treadDepth: number;
  /** Local bay identifier, not a global x direction. */
  bay: 'left' | 'right';
};
export type CoreLandingV73D = {
  id: string;
  connectionId: string;
  role: 'intermediate' | 'destination';
  elevation: number;
  polygon: Point2D[];
  /** Destination landings are protected from generated floor cuts. */
  preserveStructuralFloor: boolean;
};
export type CoreConnectionV73D = {
  id: string;
  sourceLevelId: string;
  destinationLevelId: string;
  rise: number;
  startsInBay: 'left' | 'right';
  arrivesInBay: 'left' | 'right';
  flights: [CoreFlightV73D, CoreFlightV73D];
  landings: [CoreLandingV73D, CoreLandingV73D];
};
export type CoreOpeningPreviewV73D = {
  id: string;
  levelId: string;
  requestedSurface: 'destination-slab' | 'source-ceiling';
  /** Conservative, axis-independent envelope; NEVER send straight to Boolean cutter. */
  candidatePolygon: Point2D[];
  exact: false;
  requires: 'headroom-and-structure-intersection';
};
export type StairCorePreviewV73D = {
  version: 'V73D';
  readonly: true;
  readyToCommit: false;
  coreId: string;
  valid: boolean;
  issues: CoreIssueV73D[];
  connections: CoreConnectionV73D[];
  openingsToReview: CoreOpeningPreviewV73D[];
  /** Gross XY footprint; isn't a structural void itself. */
  coreFootprint: Point2D[];
  reservedFrontLanding: Point2D[];
  notYetVerified: string[];
};
const finite = (...v:number[]) => v.every(Number.isFinite);
const EPS=1e-6;
const opposite=(b:'left'|'right'): 'left'|'right' => b==='left'?'right':'left';
const polyArea=(p:readonly Point2D[])=>Math.abs(p.reduce((sum,a,i)=>{
  const b=p[(i+1)%p.length];return sum+a.x*b.y-b.x*a.y;
},0))/2;
const near=(a:number,b:number)=>Math.abs(a-b)<EPS;

/** A pure, deterministic builder. It never writes to plan or level arrays.
 * A true connection-to-slab operation must subsequently intersect the real
 * flight/headroom envelope with each actual slab and ceiling solid.
 */
export function previewStairCoreV73D(plan:FloorPlan,spec:CoreSpecV73D):StairCorePreviewV73D {
  const issues:CoreIssueV73D[]=[],connections:CoreConnectionV73D[]=[],openingsToReview:CoreOpeningPreviewV73D[]=[];
  const add=(code:string,detail:string,levelId?:string,severity:'error'|'warning'='error')=>
    issues.push({code,detail,severity,...(levelId?{levelId}:{})});
  const emptyFootprint:Point2D[]=[];
  const fail=(coreFootprint:Point2D[]=emptyFootprint,reservedFrontLanding:Point2D[]=emptyFootprint):StairCorePreviewV73D=>({
    version:'V73D',readonly:true,readyToCommit:false,coreId:spec.id,valid:false,issues,
    connections:[],openingsToReview:[],coreFootprint,reservedFrontLanding,
    notYetVerified:NOT_VERIFIED,
  });
  if(!spec.id.trim())add('EMPTY_CORE_ID','Core needs a stable non-empty ID');
  if(!Array.isArray(spec.levelIds)||spec.levelIds.length<2)add('CORE_NEEDS_TWO_LEVELS','Provide at least two connected level IDs');
  if(!finite(spec.origin.x,spec.origin.y,spec.rotationDegrees,spec.flightWidth,spec.flightGap,
             spec.runLength,spec.turnLandingDepth,spec.frontLandingDepth))
    add('NONFINITE_CORE_GEOMETRY','Core origin, orientation and all dimensions must be finite');
  if(spec.flightWidth<0.9||spec.flightWidth>5.5)add('INVALID_FLIGHT_WIDTH','Flight width outside the supported preview range');
  if(spec.flightGap<0.1||spec.flightGap>3)add('INVALID_FLIGHT_GAP','Flight separation outside the supported preview range');
  if(spec.turnLandingDepth<spec.flightWidth||spec.frontLandingDepth<spec.flightWidth)
    add('LANDING_TOO_SHALLOW','Both landing depths must be at least one flight width');
  if(spec.runLength<=0||spec.runLength>35)add('INVALID_RUN_LENGTH','Run length must be positive and within the preview solver limit');
  const targetRiser=spec.targetRiserHeight??0.175;
  const minTread=spec.minimumTreadDepth??0.28;
  const clearance=spec.reviewClearance??0.12;
  if(!finite(targetRiser,minTread,clearance)||targetRiser<0.12||targetRiser>0.19||
     minTread<0.24||minTread>0.45||clearance<0||clearance>0.4)
    add('INVALID_PLANNING_CONSTRAINT','Riser, tread or clearance profile is invalid');
  const actualLevels=plan.levels??[];
  const levelsById=new Map(actualLevels.map(l=>[l.id,l]));
  const inOrder=[...actualLevels].sort((a,b)=>a.elevation-b.elevation||a.index-b.index);
  const listedIds=new Set<string>();
  for(const levelId of spec.levelIds??[]){
    if(listedIds.has(levelId))add('DUPLICATE_LEVEL_IN_CORE','Each level must occur only once in a core',levelId);
    listedIds.add(levelId);
    if(!levelsById.has(levelId))add('CORE_LEVEL_NOT_FOUND','Core references a level absent from the project',levelId);
  }
  for(let i=0;i<(spec.levelIds?.length??0)-1;i++){
    const from=levelsById.get(spec.levelIds[i]);
    const to=levelsById.get(spec.levelIds[i+1]);
    if(!from||!to)continue;
    const rise=to.elevation-from.elevation;
    if(!finite(from.elevation,to.elevation,rise)||rise<=0||rise>7)
      add('INVALID_FLOOR_TO_FLOOR_RISE','Levels must ascend by a finite rise (<=7 m)',to.id);
    const indexA=inOrder.findIndex(l=>l.id===from.id),indexB=inOrder.findIndex(l=>l.id===to.id);
    if(indexB!==indexA+1)add('CORE_SKIPS_LEVEL','One core connection must join adjacent project levels',to.id);
    if(finite(rise)&&rise>4.5)add('TALL_STORY_REQUIRES_ENGINEERING_REVIEW','Very tall story requires additional design checks',to.id,'warning');
    if(finite(rise)&&rise>0){
      const risers=Math.max(2,Math.ceil(rise/targetRiser));
      const first=Math.floor(risers/2),second=risers-first;
      if(rise/risers>0.195||spec.runLength/Math.max(first,second)<minTread)
        add('INSUFFICIENT_RUN_FOR_STORY_RISE','Available run length cannot meet the selected tread/riser profile',to.id);
    }
  }
  if(issues.some(i=>i.severity==='error'))return fail();
  const totalWidth=2*spec.flightWidth+spec.flightGap;
  const leftX=-(spec.flightGap+spec.flightWidth)/2;
  const rightX=-leftX;
  // Rotate around the local stair-core origin. Caller chooses the building's rotation.
  const angle=spec.rotationDegrees*Math.PI/180;
  const c=Math.cos(angle),s=Math.sin(angle);
  const world=(x:number,z:number):Point2D=>({
    x:spec.origin.x+x*c-z*s,
    y:spec.origin.y+x*s+z*c,
  });
  const rect=(x0:number,z0:number,x1:number,z1:number):Point2D[]=>[
    world(x0,z0),world(x1,z0),world(x1,z1),world(x0,z1),
  ];
  const coreFootprint=rect(-totalWidth/2,0,totalWidth/2,spec.runLength+spec.turnLandingDepth);
  const reservedFrontLanding=rect(-totalWidth/2,-spec.frontLandingDepth,totalWidth/2,0);
  // Catch degenerate or near-zero area even after the input checks.
  if(polyArea(coreFootprint)<EPS||polyArea(reservedFrontLanding)<EPS){
    add('DEGENERATE_CORE_POLYGON','Generated construction footprint has no usable area');
    return fail(coreFootprint,reservedFrontLanding);
  }
  for(let i=0;i<spec.levelIds.length-1;i++){
    const from=levelsById.get(spec.levelIds[i])!;
    const to=levelsById.get(spec.levelIds[i+1])!;
    const rise=to.elevation-from.elevation;
    const risers=Math.max(2,Math.ceil(rise/targetRiser));
    const firstCount=Math.floor(risers/2),secondCount=risers-firstCount;
    const firstRise=rise*firstCount/risers;
    // Alternating bay enables direct continuity on the near/front landing.
    const startBay:'left'|'right'=i%2===0?'left':'right';
    const arriveBay=opposite(startBay);
    const startX=startBay==='left'?leftX:rightX;
    const endX=arriveBay==='left'?leftX:rightX;
    const id=`${spec.id}:link:${from.id}:${to.id}`;
    const vertex=(x:number,z:number,elevation:number):CoreVertex3V73D=>({...world(x,z),elevation});
    const f1:CoreFlightV73D={id:id+':flight:0',connectionId:id,indexWithinConnection:0,
      from:vertex(startX,0,from.elevation),to:vertex(startX,spec.runLength,from.elevation+firstRise),
      riserCount:firstCount,riserHeight:rise/risers,treadDepth:spec.runLength/firstCount,bay:startBay};
    const f2:CoreFlightV73D={id:id+':flight:1',connectionId:id,indexWithinConnection:1,
      from:vertex(endX,spec.runLength,from.elevation+firstRise),to:vertex(endX,0,to.elevation),
      riserCount:secondCount,riserHeight:rise/risers,treadDepth:spec.runLength/secondCount,bay:arriveBay};
    const intermediate:CoreLandingV73D={id:id+':middle',connectionId:id,role:'intermediate',
      elevation:from.elevation+firstRise,
      polygon:rect(-totalWidth/2,spec.runLength,totalWidth/2,spec.runLength+spec.turnLandingDepth),
      preserveStructuralFloor:false};
    const destination:CoreLandingV73D={id:id+':arrival',connectionId:id,role:'destination',
      elevation:to.elevation,polygon:reservedFrontLanding.map(p=>({...p})),preserveStructuralFloor:true};
    connections.push({id,sourceLevelId:from.id,destinationLevelId:to.id,rise,
      startsInBay:startBay,arrivesInBay:arriveBay,flights:[f1,f2],landings:[intermediate,destination]});
    // These are REVIEW intents only. The real cutter must calculate intersection
    // with slabs, finishes, ceiling planes, walls, and actual headroom volumes.
    openingsToReview.push({id:id+':ceiling',levelId:from.id,requestedSurface:'source-ceiling',
      candidatePolygon:coreFootprint.map(p=>({...p})),exact:false,requires:'headroom-and-structure-intersection'});
    openingsToReview.push({id:id+':slab',levelId:to.id,requestedSurface:'destination-slab',
      candidatePolygon:coreFootprint.map(p=>({...p})),exact:false,requires:'headroom-and-structure-intersection'});
  }
  // Invariant: arrivals on Level N equal departures on Level N of the next link.
  for(let i=0;i<connections.length-1;i++){
    const a=connections[i].flights[1].to,b=connections[i+1].flights[0].from;
    if(!near(a.x,b.x)||!near(a.y,b.y)||!near(a.elevation,b.elevation))
      add('CORE_CIRCULATION_DISCONTINUITY','Adjacent links do not share a physical entry/exit point',connections[i+1].sourceLevelId);
  }
  if(issues.some(x=>x.severity==='error'))return fail(coreFootprint,reservedFrontLanding);
  return {version:'V73D',readonly:true,readyToCommit:false,coreId:spec.id,
    valid:true,issues,connections,openingsToReview,coreFootprint,reservedFrontLanding,
    notYetVerified:NOT_VERIFIED};
}
const NOT_VERIFIED=[
  'Actual stair treads, guardrails, stair support and intermediate-landing colliders',
  'Boolean intersection with real structural slabs, ceiling planes, wall solids and finishes',
  'Clear headroom along the swept human-height envelope',
  'Existing stairs, rooms, furniture, doors, shafts or other obstructions',
  'Physical walkthrough across all source, intermediate and destination landings',
  'Building-code compliance, accessibility, egress capacity and fire enclosure',
];
