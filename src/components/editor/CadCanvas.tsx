import {rectangleRoomV8021} from "../../engine/geometry/rectangleRoomV8021";
import "./HomePlanV8021.css";
import { getPlanCameraPose, subscribePlanCameraPose } from "../../engine/viewport/planCameraSync";
import { generateCurvedStaircase2D } from "../../engine/geometry/staircase2DGeometry";
import { lRoofFromSpaces } from "../../engine/roof/detectLRoof";
import AIRoomOverlay from "./AIRoomOverlay";
import StaircaseDesignPanel from "./StaircaseDesignPanel";
import { SCENE_ASSETS } from "../../data/sceneAssets"; // TECHUVO_FURNITURE_2D_EDIT_V1
import type { StaircaseFitOption } from "../../engine/architecture/StaircasePlanFitter";
import {
  validatePlacement,
} from "../../engine/validation/architecturalValidation";
import type { DetectedRoomBoundary } from "../../utils/aiRoomBoundaries";
import { useEffect as useBlueprintEffect, useState as useBlueprintState } from "react";
import { Image as KonvaBlueprintImage } from "react-konva";
import { BLUEPRINT_STORAGE_KEY } from "../../utils/blueprintStorage";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Stage,
  Layer,
  Line,
  Circle,
  Rect,
  Group,
  Text,
} from "react-konva";

import type Konva from "konva";
import OpeningSymbol from "./OpeningSymbol";

import { useArchitectStore } from "../../store/useArchitectStore";
import {useStairCatalogDraftV73K} from '../../store/useStairCatalogDraftV73K';
import {makeCatalogProposalV73K} from '../../engine/geometry/stairCatalogPreviewV73K';
import {
  snapToWallEndpoint,
  snapToGrid,
} from "../../engine/geometry/wallGeometry";
import type { Point2D, ArchitecturalSpace } from "../../types/architecture";
import { synchronizeActiveLevel } from "../../utils/buildingLevels";
import { wallSamples, nearestWallArcOffset, wallArcPosition } from "../../engine/geometry/curvedWall";
import { detectPlanarRooms } from "../../engine/geometry/planarRooms";
import { validateManualSlabV63 } from "../../engine/geometry/manualSlabV63";
import {reviewSlabBoundaryV73Q,insertSlabVertexV73Q,removeSlabVertexV73Q,moveSlabVertexV73Q}
  from "../../engine/geometry/slabBoundaryEditV73Q";

const BASE_SCALE = 50;
const MIN_ZOOM = 0.05;
const MAX_ZOOM = 4;
const GRID = 0.25;

// A room is a detected face; its authored label belongs to its saved floor space.
// Reusing spatial overlap avoids relying on volatile room-1 / room-2 ordering.
function pointInsideRoom(point: Point2D, polygon: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if ((a.y > point.y) !== (b.y > point.y) &&
        point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function roomInteriorPoint(points: Point2D[]): Point2D {
  // Polygon centroid for typical rooms. The average is a safe fallback.
  let twiceArea = 0, cx = 0, cy = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const cross = a.x * b.y - b.x * a.y;
    twiceArea += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  const center = Math.abs(twiceArea) > 1e-8
    ? { x: cx / (3 * twiceArea), y: cy / (3 * twiceArea) }
    : { x: points.reduce((n,p) => n + p.x, 0) / points.length,
        y: points.reduce((n,p) => n + p.y, 0) / points.length };
  // The centroid may sit outside a concave room. Prefer an interior probe.
  if (pointInsideRoom(center, points)) return center;
  const avg = {x: points.reduce((n,p) => n+p.x,0)/points.length,
               y: points.reduce((n,p) => n+p.y,0)/points.length};
  if (pointInsideRoom(avg,points)) return avg;
  // Inward probes along edges; the region renderer remains the geometry authority.
  for (const vertex of points) {
    const candidate = {x:vertex.x+(avg.x-vertex.x)*0.05,y:vertex.y+(avg.y-vertex.y)*0.05};
    if (pointInsideRoom(candidate,points)) return candidate;
  }
  return center;
}

function findRoomFloorSpace(points: Point2D[], spaces: ArchitecturalSpace[] | undefined) {
  const probe = roomInteriorPoint(points);
  return (spaces ?? []).find((space) =>
    space.kind === "interior" && space.boundary.length >= 3 &&
    pointInsideRoom(probe, space.boundary));
}


function wallLength(
  a: Point2D,
  b: Point2D
) {
  return Math.hypot(
    b.x - a.x,
    b.y - a.y
  );
}

export default function CadCanvas({showBelow=true,snapBelow=true}:{showBelow?:boolean;snapBelow?:boolean}) {
  // TECHUVO_AI_ROOM_OVERLAY_CONNECTED_V1
  const [aiRoomsVisible, setAiRoomsVisible] = useState(true);

  const [aiRoomData, setAiRoomData] = useState<{
    rooms: DetectedRoomBoundary[];
    imageWidth: number;
    imageHeight: number;
  } | null>(() => {
    try {
      if (useArchitectStore.getState().plan.blueprintOptOutV58) return null;
      const raw = sessionStorage.getItem(
        "techuvo-ai-blueprint-analysis"
      );

      if (!raw) return null;

      const saved = JSON.parse(raw);
      const analysis = saved.analysis;

      if (!analysis || !Array.isArray(analysis.rooms)) {
        return null;
      }

      return {
        rooms: analysis.rooms,
        imageWidth: analysis.image_width,
        imageHeight: analysis.image_height,
      };
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const refreshRooms = () => {
      try {
        if (useArchitectStore.getState().plan.blueprintOptOutV58) {
          setAiRoomData(null);
          return;
        }
        const raw = sessionStorage.getItem(
          "techuvo-ai-blueprint-analysis"
        );

        if (!raw) return;

        const saved = JSON.parse(raw);
        const analysis = saved.analysis;

        if (!analysis || !Array.isArray(analysis.rooms)) {
          return;
        }

        setAiRoomData({
          rooms: analysis.rooms,
          imageWidth: analysis.image_width,
          imageHeight: analysis.image_height,
        });
      } catch {
        console.warn("Could not refresh AI room boundaries.");
      }
    };

    window.addEventListener("focus", refreshRooms);

    return () => {
      window.removeEventListener("focus", refreshRooms);
    };
  }, []);


  // Calibrated blueprint reference, rendered in the CAD coordinate system.
  const [blueprintImage, setBlueprintImage] =
    useBlueprintState<HTMLImageElement | null>(null);
  const [blueprintScale, setBlueprintScale] =
    useBlueprintState<number | null>(null);
  const [blueprintOpacity, setBlueprintOpacity] =
    useBlueprintState(0.65);
  const [blueprintVisible, setBlueprintVisible] =
    useBlueprintState(true);

  // TECHUVO_BLUEPRINT_FIT_V1
  const [blueprintPosition, setBlueprintPosition] =
    useBlueprintState({ x: 0, y: 0 });

  const [movingBlueprint, setMovingBlueprint] =
    useBlueprintState(false);

  const blueprintDragRef = useRef<{
    pointerX: number;
    pointerY: number;
    worldX: number;
    worldY: number;
  } | null>(null);


  useBlueprintEffect(() => {
    let cancelled = false;
    let image: HTMLImageElement | null = null;

    try {
      // A blank project must never inherit the previous property's blueprint.
      if (useArchitectStore.getState().plan.blueprintOptOutV58) return;
      const raw = localStorage.getItem(BLUEPRINT_STORAGE_KEY);
      if (!raw) return;

      const data = JSON.parse(raw) as {
        image?: string;
        pixelsPerMeter?: number | null;
        opacity?: number;
      };

      if (
        !data.image ||
        !data.pixelsPerMeter ||
        !Number.isFinite(data.pixelsPerMeter) ||
        data.pixelsPerMeter <= 0
      ) return;

      image = new window.Image();

      image.onload = () => {
        if (cancelled || !image) return;
        setBlueprintImage(image);
        setBlueprintScale(data.pixelsPerMeter!);

        // Center the calibrated blueprint in CAD world coordinates.
        // This aligns image-based AI geometry with the canvas origin.
        setBlueprintPosition({
          x: -(image.naturalWidth / data.pixelsPerMeter!) / 2,
          y: -(image.naturalHeight / data.pixelsPerMeter!) / 2,
        });
        setBlueprintOpacity(
          typeof data.opacity === "number"
            ? Math.max(0.1, Math.min(1, data.opacity))
            : 0.65
        );
      };

      image.src = data.image;
    } catch {
      console.warn("Could not load the calibrated blueprint.");
    }

    return () => {
      cancelled = true;
      if (image) image.onload = null;
    };
  }, []);

  const cameraPlanMarkerRef = useRef<Konva.Group>(null); // TECHUVO_PLAN_CAMERA_SYNC_V1
  // TECHUVO_TRACE_REFERENCE_IMPORT_V14
  // Temporary browser reference only; nothing is uploaded or added to project geometry.
  const [traceReferenceWidth, setTraceReferenceWidth] = useBlueprintState(20);
  const [traceReferenceError, setTraceReferenceError] = useBlueprintState("");
  function loadTraceReference(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/") || !Number.isFinite(traceReferenceWidth) || traceReferenceWidth <= 0) {
      setTraceReferenceError("Choose an image and a real-world width greater than zero.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const pixelsPerMeter = img.naturalWidth / traceReferenceWidth;
      setBlueprintImage(img);
      setBlueprintScale(pixelsPerMeter);
      setBlueprintPosition({ x: -traceReferenceWidth / 2, y: -(img.naturalHeight / pixelsPerMeter) / 2 });
      setBlueprintVisible(true);
      setBlueprintOpacity(0.50);
      setTraceReferenceError("");
      URL.revokeObjectURL(url);
    };
    img.onerror = () => { setTraceReferenceError("The image could not be opened."); URL.revokeObjectURL(url); };
    img.src = url;
  }

  const containerRef = useRef<HTMLDivElement>(null);

  const [size, setSize] = useState({
    width: 800,
    height: 600,
  });

  const [origin, setOrigin] = useState<Point2D>({
    x: 0,
    y: 0,
  });

  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);

  const gestureRef = useRef<{
    distance: number;
    center: Point2D;
  } | null>(null);

  const panRef = useRef<Point2D | null>(null);
  const suppressTouchTapRef = useRef(false);
  const initialFitDone = useRef(false);

  function updateZoom(next: number) {
    const clamped = Math.max(
      MIN_ZOOM,
      Math.min(MAX_ZOOM, next)
    );

    zoomRef.current = clamped;
    setZoom(clamped);
  }

  const [floorDraftV63,setFloorDraftV63] = useState<Point2D[]>([]);
  // A boundary draft is only a 2D preview; the existing saved space is the
  // single authoritative physical slab after explicit, validated Apply.
  const [slabBoundaryDraftV73Q,setSlabBoundaryDraftV73Q] = useState<{
    id:string;original:Point2D[];points:Point2D[]
  }|null>(null);
  const [slabCornerV73Q,setSlabCornerV73Q]=useState(0);
  const [startPoint, setStartPoint] =
    useState<Point2D | null>(null);

  const [cursor, setCursor] =
    useState<Point2D | null>(null);

  const [wallMessage, setWallMessage] =
    useState<string | null>(null);

  // V59: contextual wall endpoint editing and room labels.
  const [hoveredWallId, setHoveredWallId] = useState<string | null>(null);
  const [draggedEndpoint, setDraggedEndpoint] = useState<{
    wallId: string; endpoint: "start" | "end"; position: Point2D;
  } | null>(null);
  const [editingRoom, setEditingRoom] = useState<{
    spaceId: string; name: string;
  } | null>(null);


  const plan = useArchitectStore((s) => s.plan);
  const addManualFloor = useArchitectStore((s)=>s.addManualFloorV63);
  const selectManualFloor = useArchitectStore((s)=>s.selectSpace);
  const saveSlabBoundaryV73Q = useArchitectStore(s=>s.updateManualFloorBoundaryV73Q);
  const currentLevelIndex = plan.levels?.findIndex(l=>l.id===plan.activeLevelId) ?? -1;
  const below = (plan.levels??[]).filter(l=>l.id!==plan.activeLevelId &&
    l.elevation<((plan.levels??[])[currentLevelIndex]?.elevation??0)).sort((a,b)=>b.elevation-a.elevation)[0];
  const lowerWalls=below?.walls??[];

  // TECHUVO_STAIRCASE_PANEL_V1
  const [selectedStaircaseId, setSelectedStaircaseId] =
    useState<string | null>(null);
  // TECHUVO_FIT_TO_HOUSE_PREVIEW_V1
  const [fitPreview, setFitPreview] = useState<StaircaseFitOption | null>(null);

  const staircases = (plan.levels ?? []).flatMap(
    level => level.staircases ?? []
  );
  const selectedStaircase = staircases.find(
    stair => stair.id === selectedStaircaseId
  );

  const activeTool = useArchitectStore((s) => s.activeTool);
  const roofDrawMode = useArchitectStore(s=>s.roofDrawMode);
  const roofVertexEditMode = useArchitectStore(s=>s.roofVertexEditMode);
  const moveRoofVertex = useArchitectStore(s=>s.moveRoofVertex);
  const updateRoofForRidge = useArchitectStore(s=>s.updateRoof);
  const selectedRoofEdgeIndex = useArchitectStore(s=>s.selectedRoofEdgeIndex);
  const selectRoofEdge = useArchitectStore(s=>s.selectRoofEdge);
  const insertRoofVertex = useArchitectStore(s=>s.insertRoofVertex);
  const addRoofPoint = useArchitectStore(s=>s.addRoofPoint);

  // V61 — Select resizes walls; Wall tool creates connected STRAIGHT segments.
  // Never turn a click on an existing wall into a selection while drawing.
  // Discard only unfinished drawing state when leaving the Wall tool.
  // Subscribe to actual tool transitions, rather than synchronously resetting
  // React state during effect setup. This preserves the customer's current tool
  // while discarding unfinished drawing gestures when they switch tools.
  useEffect(() => {
    return useArchitectStore.subscribe((next, previous) => {
      if (next.activeTool === previous.activeTool) return;
      if (next.activeTool !== "wall") setStartPoint(null);
      if (next.activeTool !== "floor") setFloorDraftV63([]);
      if (next.activeTool !== "wall" && next.activeTool !== "floor") setCursor(null);
    });
  }, []);

  useEffect(() => {
    if (activeTool !== "wall" || editingRoom) return;
    const cancelDrawing = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setStartPoint(null);
      setCursor(null);
      setWallMessage(null);
      useArchitectStore.getState().setTool("select");
    };
    window.addEventListener("keydown", cancelDrawing);
    return () => window.removeEventListener("keydown", cancelDrawing);
  }, [activeTool, editingRoom]);
  const addWall = useArchitectStore((s) => s.addWall);
  const addRoomV8021 = useArchitectStore(s=>s.addRectangularRoomV8021);
  const [roomInputV8021,setRoomInputV8021]=useState(false);
  const [roomSizeV8021,setRoomSizeV8021]=useState({area:"150",width:"10"});
  const [roomDraftV8021,setRoomDraftV8021]=useState<{planId:string;levelId:typeof plan.activeLevelId;origin:Point2D|null;area:number;width:number}|null>(null);
  const [roomFeedbackV8021,setRoomFeedbackV8021]=useState("");
  const roomPlacementV8021=activeTool==="select"&&!roofDrawMode&&!roofVertexEditMode&&
    roomDraftV8021?.planId===plan.id&&roomDraftV8021?.levelId===plan.activeLevelId?roomDraftV8021:null;
  const roomPreviewV8021=roomPlacementV8021?.origin?
    rectangleRoomV8021(roomPlacementV8021.origin,roomPlacementV8021.area,roomPlacementV8021.width):null;
  function cancelRoomV8021(){
    setRoomInputV8021(false);setRoomDraftV8021(null);setRoomFeedbackV8021("");
  }
  useEffect(()=>useArchitectStore.subscribe((next,previous)=>{
    if(next.activeTool!==previous.activeTool||next.plan.id!==previous.plan.id||
      next.plan.activeLevelId!==previous.plan.activeLevelId||
      next.roofDrawMode!==previous.roofDrawMode||next.roofVertexEditMode!==previous.roofVertexEditMode){
      setRoomInputV8021(false);setRoomDraftV8021(null);setRoomFeedbackV8021("");
    }
  }),[]);
  function placeRoomV8021(stage:Konva.Stage){
    const origin=getWorldPointer(stage);
    if(origin)setRoomDraftV8021(d=>d?{...d,origin}:null);
  }
  function finishRoomV8021(){
    if(!roomPlacementV8021?.origin)return;
    const r=addRoomV8021(roomPlacementV8021.origin,roomPlacementV8021.area,roomPlacementV8021.width);
    setRoomFeedbackV8021(r.message);
    if(r.ok)setRoomDraftV8021(null);
  }
  const deleteWallV8021=()=>{
    const store=useArchitectStore.getState();
    if(!store.selectedWallId)return;
    if(window.confirm("Delete this wall? Attached openings may also be removed. You can undo the edit.")){
      store.deleteSelectedWall();
      const feedback=useArchitectStore.getState().lastWallEditFeedbackV793;
      setRoomFeedbackV8021(feedback?.message??"Wall edit submitted. Undo is available for accepted changes.");
    }
  };
  const updateWall = useArchitectStore((s) => s.updateWall);
  const addOpening = useArchitectStore((s) => s.addOpening);
  const selectWall = useArchitectStore((s) => s.selectWall);
  const selectFloorRoom = useArchitectStore((s) => s.selectFloorRoom);
  const selectedSpaceId = useArchitectStore((s) => s.selectedSpaceId);
  const selectedManualSlabV73Q=(plan.spaces??[]).find(s=>s.id===selectedSpaceId&&
    s.id.startsWith('manual-slab-')&&s.source==='manual');
  const editingSlabV73Q=Boolean(activeTool==='select'&&!roofDrawMode&&!roofVertexEditMode&&
    selectedManualSlabV73Q&&slabBoundaryDraftV73Q?.id===selectedManualSlabV73Q.id);
  const slabReviewV73Q=editingSlabV73Q&&slabBoundaryDraftV73Q?
    reviewSlabBoundaryV73Q(plan,slabBoundaryDraftV73Q.id,slabBoundaryDraftV73Q.points):null;
  const staleSlabDraftV73Q=Boolean(editingSlabV73Q&&selectedManualSlabV73Q&&slabBoundaryDraftV73Q&&
    JSON.stringify(selectedManualSlabV73Q.boundary)!==JSON.stringify(slabBoundaryDraftV73Q.original));
  // Furniture has one shared transform in 2D, 3D and the existing editor store.
  const selectedFurnitureId = useArchitectStore((s) => s.selectedObjectId);
  const selectFurniture = useArchitectStore((s) => s.selectSceneObject);
  const updateFurniture = useArchitectStore((s) => s.updateSceneObject);

  const selectedOpeningId = useArchitectStore((s) => s.selectedOpeningId);
  const selectOpening = useArchitectStore((s) => s.selectOpening);
  const updateOpening = useArchitectStore((s) => s.updateOpening);
  const selectedWallId = useArchitectStore(
    (s) => s.selectedWallId
  );

  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect;

      setSize({
        width: rect.width,
        height: rect.height,
      });
    });

    observer.observe(containerRef.current);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function handleFocusWall(event: Event) {
      const customEvent = event as CustomEvent<{ wallId: string }>;
      const wall = useArchitectStore.getState().plan.walls.find(
        (item) => item.id === customEvent.detail?.wallId,
      );

      if (!wall) return;

      const midpoint = {
        x: (wall.start.x + wall.end.x) / 2,
        y: (wall.start.y + wall.end.y) / 2,
      };
      const scale = BASE_SCALE * zoomRef.current;

      setOrigin({
        x: -midpoint.x * scale,
        y: -midpoint.y * scale,
      });
    }

    window.addEventListener("architect:focus-wall", handleFocusWall);
    return () => {
      window.removeEventListener("architect:focus-wall", handleFocusWall);
    };
  }, []);

  function fitPlanToCanvas() {
    const activeWalls=useArchitectStore.getState().plan.walls;
    const walls=activeWalls.length ? activeWalls : showBelow ? lowerWalls : [];
    if (!walls.length) {
      setOrigin({ x: 0, y: 0 });
      updateZoom(1);
      return;
    }

    const points = walls.flatMap((wall) => [
      wall.start,
      wall.end,
    ]);

    const minX = Math.min(...points.map((p) => p.x));
    const maxX = Math.max(...points.map((p) => p.x));
    const minY = Math.min(...points.map((p) => p.y));
    const maxY = Math.max(...points.map((p) => p.y));

    const width = Math.max(maxX - minX, 1);
    const height = Math.max(maxY - minY, 1);

    const padding = 70;

    const availableWidth = Math.max(size.width - padding * 2, 100);
    const availableHeight = Math.max(size.height - padding * 2, 100);

    const nextZoom = Math.max(
      MIN_ZOOM,
      Math.min(
        MAX_ZOOM,
        availableWidth / (width * BASE_SCALE),
        availableHeight / (height * BASE_SCALE)
      )
    );

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    updateZoom(nextZoom);

    setOrigin({
      x: -centerX * BASE_SCALE * nextZoom,
      y: -centerY * BASE_SCALE * nextZoom,
    });
  }

  // Fit control is owned by the floor-plan header, not a floating canvas toolbar.
  useEffect(() => {
    const onFit = () => fitPlanToCanvas();
    window.addEventListener("techuvo:fit-plan", onFit);
    return () => window.removeEventListener("techuvo:fit-plan", onFit);
  });

  useEffect(() => {
    if (
      initialFitDone.current ||
      size.width <= 0 ||
      size.height <= 0
    ) return;

    // Schedule the initial canvas fit outside effect setup to avoid a cascading
    // state update. StrictMode cleanup cancels the frame before it can commit.
    const frame = window.requestAnimationFrame(() => {
      if (initialFitDone.current) return;
      initialFitDone.current = true;
      fitPlanToCanvas();
    });
    return () => window.cancelAnimationFrame(frame);
  // Initial fit only; subsequent movement remains user-controlled.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height]);

  const blueprintButtonStyle: React.CSSProperties = {
    padding: "7px 10px",
    fontSize: 12,
    fontWeight: 600,
    border: "1px solid #cad7d0",
    borderRadius: 6,
    background: "#f8faf8",
    color: "#254537",
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  const SCALE = BASE_SCALE * zoom;

  function fitBlueprintToCanvas() {
    if (!blueprintImage || !blueprintScale) return;
    if (size.width <= 0 || size.height <= 0) return;

    const worldWidth =
      blueprintImage.naturalWidth / blueprintScale;
    const worldHeight =
      blueprintImage.naturalHeight / blueprintScale;

    if (worldWidth <= 0 || worldHeight <= 0) return;

    const padding = 0.85;

    const nextZoom = Math.max(
      MIN_ZOOM,
      Math.min(
        MAX_ZOOM,
        (size.width * padding) / (worldWidth * BASE_SCALE),
        (size.height * padding) / (worldHeight * BASE_SCALE)
      )
    );

    updateZoom(nextZoom);

    const centerX = blueprintPosition.x + worldWidth / 2;
    const centerY = blueprintPosition.y + worldHeight / 2;

    setOrigin({
      x: -centerX * BASE_SCALE * nextZoom,
      y: -centerY * BASE_SCALE * nextZoom,
    });
  }

  function handleBlueprintDragStart(
    event: Konva.KonvaEventObject<MouseEvent | TouchEvent>
  ) {
    if (!movingBlueprint) return;

    const pointer =
      event.target.getStage()?.getPointerPosition();

    if (!pointer) return;

    blueprintDragRef.current = {
      pointerX: pointer.x,
      pointerY: pointer.y,
      worldX: blueprintPosition.x,
      worldY: blueprintPosition.y,
    };

    event.cancelBubble = true;
  }

  function handleBlueprintDragMove(
    event: Konva.KonvaEventObject<MouseEvent | TouchEvent>
  ) {
    if (!movingBlueprint || !blueprintDragRef.current) return;

    const pointer =
      event.target.getStage()?.getPointerPosition();

    if (!pointer) return;

    const start = blueprintDragRef.current;

    setBlueprintPosition({
      x: start.worldX + (pointer.x - start.pointerX) / SCALE,
      y: start.worldY + (pointer.y - start.pointerY) / SCALE,
    });

    event.cancelBubble = true;
  }

  function handleBlueprintDragEnd() {
    blueprintDragRef.current = null;
  }

  const detectedRooms = detectPlanarRooms(plan.walls);

  function openRoomNameEditor(room: (typeof detectedRooms)[number]) {
    // Selecting the detected face creates a persisted, editable floor space when needed.
    selectFloorRoom(room);
    const latest = useArchitectStore.getState().plan;
    const space = findRoomFloorSpace(room.points, latest.spaces);
    if (!space) {
      setWallMessage("Could not select this room for naming.");
      return;
    }
    const defaultName = `Room ${room.id.replace(/^room-/, "")}`;
    setEditingRoom({
      spaceId: space.id,
      name: space.name === "Room floor" ? defaultName : space.name,
    });
  }

  function saveRoomName() {
    if (!editingRoom) return;
    const cleanName = editingRoom.name.trim().replace(/\s+/g, " ");
    if (!cleanName || cleanName.length > 64) {
      setWallMessage("Room name must contain 1 to 64 characters.");
      return;
    }
    const spaceId = editingRoom.spaceId;
    useArchitectStore.setState((state) => {
      const spaces = state.plan.spaces ?? [];
      const target = spaces.find(space => space.id === spaceId);
      if (!target || target.name === cleanName) return state;
      const nextPlan = synchronizeActiveLevel({
        ...state.plan,
        spaces: spaces.map(space => space.id === spaceId ? {...space, name: cleanName} : space),
        updatedAt: new Date().toISOString(),
      });
      return {
        past: [...state.past, state.plan].slice(-50),
        future: [],
        plan: nextPlan,
      };
    });
    setEditingRoom(null);
    setWallMessage(null);
  }

  function previewWall(wall: (typeof plan.walls)[number]) {
    if (!draggedEndpoint) return wall;
    const source = plan.walls.find(item => item.id === draggedEndpoint.wallId);
    if (!source) return wall;
    const original = source[draggedEndpoint.endpoint];
    const isShared = (p: Point2D) => Math.hypot(p.x-original.x,p.y-original.y) < 0.001;
    return {
      ...wall,
      start: isShared(wall.start) ? draggedEndpoint.position : wall.start,
      end: isShared(wall.end) ? draggedEndpoint.position : wall.end,
    };
  }


  // Display all geometry using meters internally.
  // The screen origin begins in the canvas center.
  function toScreen(point: Point2D) {
    return {
      x: size.width / 2 + origin.x + point.x * SCALE,
      y: size.height / 2 + origin.y + point.y * SCALE,
    };
  }


  // TECHUVO_PLAN_CAMERA_SYNC_V1
  // Imperative Konva update: moving the 3D camera must not re-render/recalculate
  // every architectural wall, room and furniture item on each camera frame.
  useEffect(() => {
    const drawCamera = () => {
      const group = cameraPlanMarkerRef.current;
      if (!group) return;
      const pose = getPlanCameraPose();
      if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z)) {
        group.visible(false);
        group.getLayer()?.batchDraw();
        return;
      }
      // Equivalent to toScreen, written locally so the camera subscription
      // depends on data rather than an unstable render-local function.
      const p = {
        x: size.width / 2 + origin.x + pose.x * BASE_SCALE * zoom,
        y: size.height / 2 + origin.y + pose.z * BASE_SCALE * zoom,
      };
      group.position(p);
      if (!pose.topDown) {
        const radians = Math.atan2(pose.forwardZ, pose.forwardX);
        group.rotation(radians * 180 / Math.PI + 90);
      }
      group.visible(true);
      group.getLayer()?.batchDraw();
    };

    const unsubscribe = subscribePlanCameraPose(drawCamera);
    drawCamera();
    return unsubscribe;
  }, [size.width, size.height, origin.x, origin.y, zoom]);

  function toWorld(point: Point2D): Point2D {
    const rawPoint = {
      x: (point.x - size.width / 2 - origin.x) / SCALE,
      y: (point.y - size.height / 2 - origin.y) / SCALE,
    };

    if (activeTool === "wall" || activeTool === "floor") {
      return snapToWallEndpoint(rawPoint,
        snapBelow && below ? [...plan.walls,...lowerWalls] : plan.walls);
    }

    return snapToGrid(rawPoint);
  }

  function getWorldPointer(
    stage: Konva.Stage
  ): Point2D | null {
    const position = stage.getPointerPosition();

    if (!position) return null;

    return toWorld(position);
  }

  function handlePointerMove(
    stage: Konva.Stage
  ) {
    const point = getWorldPointer(stage);

    if (!point) return;

    setCursor(point);
  }

  function applySlabBoundaryV73Q(){
    if(!slabBoundaryDraftV73Q||!editingSlabV73Q||!slabReviewV73Q?.valid||staleSlabDraftV73Q)return;
    if(saveSlabBoundaryV73Q(slabBoundaryDraftV73Q.id,slabBoundaryDraftV73Q.points)){
      setSlabBoundaryDraftV73Q(null);setWallMessage('Slab boundary updated. Undo available.');
    }else setWallMessage('Slab change rejected by construction validation.');
  }
  const finishManualFloorV63 = useCallback(() => {
    const checked=validateManualSlabV63(floorDraftV63);
    if(!checked.valid){setWallMessage(checked.reason);return;}
    if(!addManualFloor(floorDraftV63)){
      setWallMessage("Floor was not created; verify its boundary.");return;
    }
    setFloorDraftV63([]);
    setWallMessage(`Floor created (${checked.area.toFixed(1)} m²). Select it in 2D or 3D to choose flooring.`);
  }, [floorDraftV63, addManualFloor]);
  useEffect(()=>{
    if(activeTool!=="floor")return;
    const onKey=(e:KeyboardEvent)=>{
      if(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)return;
      if(e.key==="Escape"){e.preventDefault();setFloorDraftV63([]);}
      if(e.key==="Enter"){e.preventDefault();finishManualFloorV63();}
    };
    window.addEventListener("keydown",onKey);
    return ()=>window.removeEventListener("keydown",onKey);
  },[activeTool,finishManualFloorV63]);
  function handleCanvasTap(
    stage: Konva.Stage
  ) {
    if(activeTool==="floor"){
      const pt=getWorldPointer(stage);if(!pt)return;
      if(floorDraftV63.length>=3 && Math.hypot(floorDraftV63[0].x-pt.x,floorDraftV63[0].y-pt.y)<0.25){
        finishManualFloorV63();return;
      }
      setFloorDraftV63(points=>[...points,pt]);
      return;
    }
    if (roofDrawMode) {
      const point=getWorldPointer(stage);
      if(point) addRoofPoint(snapToWallEndpoint(point,plan.walls));
      return;
    }
    // TECHUVO_STAIRCASE_PLACEMENT_V2
    if (activeTool === "staircase") {
      const point = getWorldPointer(stage);
      if (!point) return;

      // TECHUVO_SAFE_STAIR_PLACEMENT_V1
      // Prevent repeated clicks from stacking staircases.
      const existing = staircases.find(stair => {
        const dx = point.x - stair.position.x;
        const dy = point.y - stair.position.y;
        const angle = stair.rotation * Math.PI / 180;
        const localX = dx * Math.cos(angle) + dy * Math.sin(angle);
        const localY = -dx * Math.sin(angle) + dy * Math.cos(angle);
        return Math.abs(localX) <= stair.width / 2 + 0.15 &&
               Math.abs(localY) <= stair.length / 2 + 0.15;
      });

      if (existing) {
        setSelectedStaircaseId(existing.id);
        useArchitectStore.getState().setTool("select");
        setWallMessage("Existing staircase selected. No duplicate created.");
        return;
      }

      // TECHUVO_SHARED_STAIR_VALIDATION_V1
      const proposed = {
        id: "__proposed_staircase__",
        center: point,
        width: 1.2,
        length: 4.8,
        rotation: 0,
      };

      const activeLevel = plan.levels?.find(
        level => level.id === plan.activeLevelId
      );

      const wallsToCheck = (activeLevel?.walls ?? plan.walls).map(
        wall => ({
          id: wall.id,
          start: wall.start,
          end: wall.end,
          thickness: wall.thickness,
        })
      );

      const existingFootprints = (
        activeLevel?.staircases ?? staircases
      ).map(stair => ({
        id: stair.id,
        center: stair.position,
        width: stair.width,
        length: stair.length,
        rotation: stair.rotation,
      }));

      const validation = validatePlacement(
        proposed,
        wallsToCheck,
        existingFootprints
      );

      if (!validation.valid) {
        const overlapIssue = validation.issues.find(
          issue => issue.code === "OBJECT_OVERLAP"
        );

        if (overlapIssue?.objectId) {
          setSelectedStaircaseId(overlapIssue.objectId);
          useArchitectStore.getState().setTool("select");
        }

        setWallMessage(
          validation.issues.map(issue => issue.message).join(" ")
        );
        return;
      }

      // V73K: 2D click stages a proposal instead of constructing a staircase.
      // User must inspect the 3D ghost and explicitly commit; no floor cut here.
      const sourceLevel=plan.levels?.find(l=>l.id===plan.activeLevelId);
      const upperLevel=plan.levels?.filter(l=>sourceLevel&&l.elevation>sourceLevel.elevation)
        .sort((a,b)=>a.elevation-b.elevation)[0];
      if(!sourceLevel||!upperLevel){setWallMessage('Select a lower building level before proposing stairs.');return;}
      const stair=makeCatalogProposalV73K(sourceLevel,upperLevel,{
        type:'straight',position:point,rotation:0,width:1.2,length:5.3,landingDepth:1.2,
      });
      useStairCatalogDraftV73K.getState().setProposal({planId:plan.id,stair});
      useArchitectStore.getState().setTool('select');
      setWallMessage('Stair proposal staged · Open 3D Modeling or Explore → Walk + Edit to preview and construct. No floor cut.');
      return;
    }

    if (activeTool !== "wall") return;
    const point = getWorldPointer(stage);
    if (point) commitStraightWallPoint(point);
  }

  // A single click commits a vertex. Click the next point to create a NEW
  // segment, not to stretch/bend the previous wall. Continue from each vertex.
  // An explicit endpoint marker supplies the exact stored coordinates even at
  // extremely low zoom where 0.30 m model-space snapping is just 1–2 pixels.
  function commitStraightWallPoint(point: Point2D) {
    if (!startPoint) {
      setStartPoint({...point});
      setCursor({...point});
      setWallMessage(null);
      return;
    }
    if (wallLength(startPoint, point) < 0.001) {
      // Tapping the same endpoint twice ends the chain without adding a zero wall.
      setStartPoint(null);
      setCursor(null);
      setWallMessage(null);
      useArchitectStore.getState().setTool("select");
      return;
    }
    if (wallLength(startPoint, point) < 0.1) {
      setWallMessage("Wall must be at least 0.10 meters long.");
      return;
    }

    const created = addWall(startPoint, point);
    if (!created) {
      setWallMessage("Wall not created. Check its length and dimensions.");
      return;
    }
    setWallMessage(null);
    setStartPoint({...point});
    setCursor({...point});
  }

  function handleOpeningPlacement(
    wallId: string,
    stage: Konva.Stage
  ) {
    if (activeTool !== "door" && activeTool !== "window") {
      return;
    }

    const wall = plan.walls.find((item) => item.id === wallId);
    const pointer = stage.getPointerPosition();

    if (!wall || !pointer) return;
    

    // Convert pointer to unsnapped world coordinates.
    const world = {
      x: (pointer.x - size.width / 2 - origin.x) / SCALE,
      y: (pointer.y - size.height / 2 - origin.y) / SCALE,
    };

    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const length = Math.hypot(dx, dy);

    if (length < 0.001) return;

    // Distance from the start of the wall to the
    // pointer projection along its direction.
    const offset = wall.curveControl
        ? nearestWallArcOffset(wall, world)
        : ((world.x - wall.start.x) * dx +
            (world.y - wall.start.y) * dy) / length;

    const created = addOpening(wallId, offset, activeTool);

    if (!created) {
      console.info(
        "Opening not placed: insufficient clearance or overlap."
      );
    }
  }

  const gridLines = [];

  // TECHUVO_ADAPTIVE_ZOOM_GRID_V1
  // Keep grid lines readable without creating thousands
  // of tiny lines when viewing a large building.
  let gridSpacing = GRID;

  while (SCALE * gridSpacing < 12) {
    gridSpacing *= 2;
  }

  const step = SCALE * gridSpacing;

  for (
    let x = (size.width / 2 + origin.x) % step;
    x < size.width;
    x += step
  ) {
    gridLines.push(
      <Line
        key={`gx-${x}`}
        points={[x, 0, x, size.height]}
        stroke="#515151"
        strokeWidth={0.5}
        listening={false}
      />
    );
  }

  for (
    let y = (size.height / 2 + origin.y) % step;
    y < size.height;
    y += step
  ) {
    gridLines.push(
      <Line
        key={`gy-${y}`}
        points={[0, y, size.width, y]}
        stroke="#515151"
        strokeWidth={0.5}
        listening={false}
      />
    );
  }

  const previewEnd =
    startPoint && cursor
      ? toScreen(cursor)
      : null;

  const previewStart = startPoint
    ? toScreen(startPoint)
    : null;

  // V61 — show tappable construction nodes in Wall mode. These are NOT the
  // draggable V59 Select-mode resize grips. Limit markers on complex drawings.
  const wallCreationHandles: Point2D[] = [];
  if (activeTool === "wall" && !roofDrawMode && !roofVertexEditMode) {
    const candidateWalls = plan.walls.length <= 24
      ? plan.walls
      : plan.walls.filter(wall => wall.id === hoveredWallId);
    for (const wall of candidateWalls) {
      for (const point of [wall.start, wall.end]) {
        if (!wallCreationHandles.some(other => wallLength(other, point) < 0.001)) {
          wallCreationHandles.push(point);
        }
      }
    }
  }


  // TECHUVO_2D_TRACKPAD_FIT_V1
  function handleWheel(event: Konva.KonvaEventObject<WheelEvent>) {
    event.evt.preventDefault();

    const wheel = event.evt;

    // Mac trackpad pinch is reported as Ctrl + wheel.
    // Ordinary two-finger scrolling should PAN, not zoom.
    if (!wheel.ctrlKey) {
      setOrigin((previous) => ({
        x: previous.x - wheel.deltaX,
        y: previous.y - wheel.deltaY,
      }));
      return;
    }

    const stage = event.target.getStage();
    const pointer = stage?.getPointerPosition();

    if (!pointer) return;

    const oldScale = BASE_SCALE * zoomRef.current;

    const worldX =
      (pointer.x - size.width / 2 - origin.x) / oldScale;
    const worldY =
      (pointer.y - size.height / 2 - origin.y) / oldScale;

    const factor = Math.exp(-wheel.deltaY * 0.01);

    const nextZoom = Math.max(
      MIN_ZOOM,
      Math.min(MAX_ZOOM, zoomRef.current * factor)
    );

    const nextScale = BASE_SCALE * nextZoom;

    setOrigin({
      x: pointer.x - size.width / 2 - worldX * nextScale,
      y: pointer.y - size.height / 2 - worldY * nextScale,
    });

    updateZoom(nextZoom);
  }

  function handleTouchMove(
    event: Konva.KonvaEventObject<TouchEvent>
  ) {
    const touches = event.evt.touches;

    if (touches.length !== 2) {
      if (touches.length === 1 && !gestureRef.current && !suppressTouchTapRef.current) {
        handlePointerMove(event.target.getStage()!);
      }
      return;
    }

    event.evt.preventDefault();
    suppressTouchTapRef.current = true;
    panRef.current = null;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const a = touches[0];
    const b = touches[1];

    const center = {
      x: (a.clientX + b.clientX) / 2 - rect.left,
      y: (a.clientY + b.clientY) / 2 - rect.top,
    };

    const distance = Math.hypot(
      a.clientX - b.clientX,
      a.clientY - b.clientY
    );

    const previous = gestureRef.current;

    if (previous) {
      const oldScale = BASE_SCALE * zoomRef.current;
      const worldX =
        (previous.center.x - size.width / 2 - origin.x) /
        oldScale;
      const worldY =
        (previous.center.y - size.height / 2 - origin.y) /
        oldScale;

      const nextZoom = Math.max(
        MIN_ZOOM,
        Math.min(
          MAX_ZOOM,
          zoomRef.current * (distance / previous.distance)
        )
      );

      const nextScale = BASE_SCALE * nextZoom;

      setOrigin({
        x: center.x - size.width / 2 - worldX * nextScale,
        y: center.y - size.height / 2 - worldY * nextScale,
      });

      updateZoom(nextZoom);
    }

    gestureRef.current = { distance, center };
  }

  function handlePanStart(
    event: Konva.KonvaEventObject<MouseEvent | TouchEvent>
  ) {
    if ("touches" in event.evt && event.evt.touches.length > 1) {
      suppressTouchTapRef.current = true;
      panRef.current = null;
      return;
    }
    if (activeTool !== "pan") return;

    const pointer = event.target.getStage()?.getPointerPosition();
    if (pointer) panRef.current = pointer;
  }

  function handlePanMove(stage: Konva.Stage) {
    if (activeTool !== "pan" || !panRef.current) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const previous = panRef.current;

    setOrigin((current) => ({
      x: current.x + pointer.x - previous.x,
      y: current.y + pointer.y - previous.y,
    }));

    panRef.current = pointer;
  }

  function handlePanEnd() {
    panRef.current = null;
  }

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        touchAction: "none",
        background: "#383838", // TECHUVO_BLENDER_CAD_CANVAS_V1
      }}
    >

      {!roofDrawMode&&!roofVertexEditMode&&
        <div className="homeplan-v8021-tools" aria-label="Quick floor plan tools">
          <div className="homeplan-v8021-row">
            <button type="button" aria-pressed={activeTool==="select"&&!roomPlacementV8021} onClick={()=>{
              cancelRoomV8021();useArchitectStore.getState().setTool("select");
            }}>Select</button>
            <button type="button" aria-pressed={activeTool==="wall"} onClick={()=>{
              cancelRoomV8021();useArchitectStore.getState().setTool("wall");
            }}>Draw wall</button>
            <button type="button" aria-pressed={roomInputV8021||!!roomPlacementV8021} onClick={()=>{
              useArchitectStore.getState().setTool("select");setRoomDraftV8021(null);
              setRoomFeedbackV8021("");setRoomInputV8021(v=>!v);
            }}>+ Room</button>
            {activeTool==="select"&&selectedWallId&&<button type="button" onClick={deleteWallV8021}>Delete wall</button>}
          </div>
          {roomInputV8021&&activeTool==="select"&&<form className="homeplan-v8021-panel" onSubmit={e=>{
            e.preventDefault();
            const area=Number(roomSizeV8021.area),width=Number(roomSizeV8021.width);
            if(!rectangleRoomV8021({x:0,y:0},area,width)){setRoomFeedbackV8021("Enter valid dimensions; each side must be 3–300 ft.");return;}
            setRoomDraftV8021({planId:plan.id,levelId:plan.activeLevelId,origin:null,area,width});
            setRoomInputV8021(false);setRoomFeedbackV8021("");
          }}>
            <strong>Rectangular room</strong>
            <label>Target area (ft²)<input type="number" min="9" step="any" required value={roomSizeV8021.area} onChange={e=>setRoomSizeV8021(v=>({...v,area:e.target.value}))}/></label>
            <label>Width (ft)<input type="number" min="3" max="300" step="any" required value={roomSizeV8021.width} onChange={e=>setRoomSizeV8021(v=>({...v,width:e.target.value}))}/></label>
            <span>Length: {Number(roomSizeV8021.width)>0?(Number(roomSizeV8021.area)/Number(roomSizeV8021.width)).toFixed(1):"—"} ft</span>
            <small>Wall centerline area; usable interior is smaller. Place in clear space.</small>
            <div className="homeplan-v8021-row"><button type="submit">Place room</button><button type="button" onClick={cancelRoomV8021}>Cancel</button></div>
          </form>}
          {roomPlacementV8021&&<div className="homeplan-v8021-panel">
            <span>{roomPlacementV8021.origin?"Preview ready. Tap empty space to reposition.":"Tap empty plan space to set the room corner."}</span>
            <div className="homeplan-v8021-row"><button type="button" disabled={!roomPreviewV8021} onClick={finishRoomV8021}>Create room</button><button type="button" onClick={cancelRoomV8021}>Cancel</button></div>
          </div>}
          {roomFeedbackV8021&&<div className="homeplan-v8021-feedback" role="status">{roomFeedbackV8021} <button type="button" aria-label="Dismiss" onClick={()=>setRoomFeedbackV8021("")}>×</button></div>}
        </div>}
      {selectedStaircase && (
        <StaircaseDesignPanel
          stair={selectedStaircase}
          onClose={() => { setSelectedStaircaseId(null); setFitPreview(null); }}
          onPreview={setFitPreview}
        />
      )}

      {activeTool==='select'&&selectedManualSlabV73Q&&!roofDrawMode&&!roofVertexEditMode&&
        <div style={{position:'absolute',bottom:64,left:12,zIndex:35,padding:10,
          border:'1px solid #00d2e0',background:'#24353d',color:'#fff',fontSize:12,
          display:'grid',gap:7,maxWidth:'min(420px, calc(100% - 24px))'}}>
          <strong>Slab outline · {selectedManualSlabV73Q.name}</strong>
          {!editingSlabV73Q?<button type='button' onClick={()=>{
            const boundary=selectedManualSlabV73Q.boundary.map(p=>({...p}));
            setSlabBoundaryDraftV73Q({id:selectedManualSlabV73Q.id,original:boundary,points:boundary.map(p=>({...p}))});
            setSlabCornerV73Q(0);
          }}>Edit boundary</button>:<>
            <span>Drag cyan corners on the 2D plan. Your actual floor stays unchanged until Apply.</span>
            <span>{slabBoundaryDraftV73Q!.points.length} corners ·
              {slabReviewV73Q?.valid?` ${slabReviewV73Q.area.toFixed(1)} m²`:
                ` Invalid: ${slabReviewV73Q?.issues.join(' · ')}`}</span>
            {staleSlabDraftV73Q&&<span role='alert' style={{color:'#ffb88c'}}>Floor changed elsewhere; cancel and reopen the editor.</span>}
            <div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}>
              <span>Corner {slabCornerV73Q+1}</span>
              {(['x','y'] as const).map(axis=><label key={axis} style={{display:'flex',gap:3,alignItems:'center'}}>{axis==='x'?'X':'Z'}
                <input aria-label={`Slab corner ${axis==='x'?'X':'Z'}`} type='number' step='0.1' style={{width:65,borderRadius:0}}
                  value={slabBoundaryDraftV73Q!.points[Math.min(slabCornerV73Q,slabBoundaryDraftV73Q!.points.length-1)][axis]}
                  onChange={e=>{if(!e.target.value.trim())return;const value=Number(e.target.value);
                    if(!Number.isFinite(value)||Math.abs(value)>10000)return;
                    setSlabBoundaryDraftV73Q(prev=>prev?{...prev,points:moveSlabVertexV73Q(
                      prev.points,slabCornerV73Q,{...prev.points[slabCornerV73Q],[axis]:value})}:prev);
                  }}/></label>)}
            </div>
            <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
              <button type='button' disabled={slabBoundaryDraftV73Q!.points.length>=128} onClick={()=>{
                setSlabBoundaryDraftV73Q(prev=>prev?{...prev,points:insertSlabVertexV73Q(prev.points,slabCornerV73Q)}:prev);
                setSlabCornerV73Q(i=>i+1);
              }}>+ Corner</button>
              <button type='button' disabled={slabBoundaryDraftV73Q!.points.length<=3} onClick={()=>{
                setSlabBoundaryDraftV73Q(prev=>prev?{...prev,points:removeSlabVertexV73Q(prev.points,slabCornerV73Q)}:prev);
                setSlabCornerV73Q(i=>Math.max(0,i-1));
              }}>− Corner</button>
              <button type='button' disabled={!slabReviewV73Q?.valid||staleSlabDraftV73Q} onClick={applySlabBoundaryV73Q}>Apply slab</button>
              <button type='button' onClick={()=>setSlabBoundaryDraftV73Q(null)}>Cancel</button>
            </div>
          </>}
        </div>}
      {activeTool==="floor" && <div style={{position:"absolute",left:12,bottom:65,zIndex:35,
          background:"#293b43",border:"1px solid #00d2e0",padding:"10px",display:"flex",gap:8,color:"white",alignItems:"center",fontSize:12}}>
          <span>Draw floor · {floorDraftV63.length} corners · click each corner, then Finish</span>
          <button type="button" disabled={floorDraftV63.length<3} onClick={finishManualFloorV63}>Finish floor</button>
          <button type="button" onClick={()=>setFloorDraftV63([])}>Cancel</button>
        </div>}
      {wallMessage && (
        <div
          role="status"
          aria-live="polite"
          style={{
            // TECHUVO_2D_VISIBLE_CONTROLS_V1
            position: "absolute",
            top: 12,
            right: 12,
            zIndex: 20,
            maxWidth: "min(360px, calc(100% - 144px))",
            padding: "10px 14px",
            border: "1px solid #f3c6a5",
            borderRadius: 8,
            background: "#fff7ed",
            color: "#9a3412",
            fontSize: 13,
            lineHeight: 1.4,
            boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
          }}
        >
          {wallMessage}
          <button
            type="button"
            onClick={() => setWallMessage(null)}
            aria-label="Dismiss message"
            style={{
              marginLeft: 10,
              border: 0,
              background: "transparent",
              color: "inherit",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {editingRoom && (
        <div role="dialog" aria-label="Name room" style={{
          position: "absolute", zIndex: 25, right: 16, top: 16,
          width: "min(300px, calc(100% - 32px))", padding: 14,
          border: "1px solid #7b919a", borderRadius: 0,
          background: "#f4f6f8", color: "#20333c",
          boxShadow: "0 8px 25px rgba(0,0,0,.25)",
          display: "grid", gap: 10,
        }}>
          <label htmlFor="techuvo-room-name-v59" style={{fontSize: 12, fontWeight: 700, letterSpacing: 0.6}}>ROOM NAME</label>
          <input
            id="techuvo-room-name-v59"
            autoFocus
            maxLength={64}
            value={editingRoom.name}
            onChange={(event) => setEditingRoom(value => value ? {...value, name: event.target.value} : null)}
            onKeyDown={(event) => {
              if (event.key === "Enter") saveRoomName();
              if (event.key === "Escape") setEditingRoom(null);
            }}
            placeholder="Living Room, Kitchen, Bedroom..."
            style={{padding: 10, border: "1px solid #a1b3bc", borderRadius: 0, fontSize: 14}}
          />
          <div style={{display: "flex", justifyContent: "flex-end", gap: 8}}>
            <button type="button" onClick={() => setEditingRoom(null)} style={{padding: "8px 10px", border: "1px solid #a1b3bc", background: "white", cursor: "pointer"}}>Cancel</button>
            <button type="button" onClick={saveRoomName} style={{padding: "8px 14px", border: 0, background: "#008b9a", color: "white", cursor: "pointer", fontWeight: 700}}>Save name</button>
          </div>
        </div>
      )}

      <Stage
        width={size.width}
        height={size.height}
        onWheel={handleWheel}
        onMouseDown={handlePanStart}
        onTouchStart={(event) => {
          if (event.evt.touches.length >= 2) {
            suppressTouchTapRef.current = true;
            panRef.current = null;
          }
          if (event.evt.touches.length === 1 && !gestureRef.current) {
            suppressTouchTapRef.current = false;
          }
          handlePanStart(event);
        }}
        onMouseUp={handlePanEnd}
        onTouchEnd={(event) => {
          if (event.evt.touches.length < 2) {
            gestureRef.current = null;
          }
          handlePanEnd();
          if (event.evt.touches.length === 0) {
            // Keep the suppression flag through the synthetic tap generated by Konva.
            // A subsequent fresh touch start resets it.
            gestureRef.current = null;
          }
        }}
        onMouseMove={(event) => {
          const stage = event.target.getStage()!;
          handlePointerMove(stage);
          handlePanMove(stage);
        }}
        onTouchMove={handleTouchMove}
        onDblClick={() => {
          if (activeTool === "wall") {
            setStartPoint(null);
            setCursor(null);
            setWallMessage(null);
            useArchitectStore.getState().setTool("select");
          }
        }}
        onDblTap={() => {
          if (activeTool === "wall") {
            setStartPoint(null);
            setCursor(null);
            setWallMessage(null);
            useArchitectStore.getState().setTool("select");
          }
        }}
        onClick={(event) => {
          if (roofVertexEditMode) { /* roof vertices handle interaction */ } else if (roofDrawMode) { handleCanvasTap(event.target.getStage()!); } else if (activeTool === "select") {
            if (event.target === event.target.getStage()) {
              if(roomPlacementV8021){placeRoomV8021(event.target.getStage()!);return;}
              useArchitectStore.getState().clearSelection();
            }
          } else {
            handleCanvasTap(event.target.getStage()!);
          }
        }}
        onTap={(event) => {
          if (suppressTouchTapRef.current) return;
          if (roofVertexEditMode) { /* roof vertices handle interaction */ } else if (roofDrawMode) { handleCanvasTap(event.target.getStage()!); } else if (activeTool === "select") {
            if (event.target === event.target.getStage()) {
              if(roomPlacementV8021){placeRoomV8021(event.target.getStage()!);return;}
              useArchitectStore.getState().clearSelection();
            }
          } else {
            handleCanvasTap(event.target.getStage()!);
          }
        }}
      >
        <Layer listening={false}>
          {gridLines}
        </Layer>
        {/* Locked underlay: the level below uses the same world origin and scale. */}
        {showBelow && below && <Layer listening={false}>
          {lowerWalls.map(w=><Line key={`lower-wall-${w.id}`}
            points={wallSamples(w).flatMap(q=>{const v=toScreen(q);return [v.x,v.y]})}
            stroke="#75a9b8" strokeWidth={Math.max(2,w.thickness*SCALE)}
            dash={[7,6]} opacity={0.35} lineCap="square"/>)}
        </Layer>}

        <Layer listening={false}>
          {(plan.roof?.footprint?.length ?? 0) >= 2 && <Line
            points={plan.roof!.footprint!.flatMap(p=>{const q=toScreen(p);return [q.x,q.y];})}
            closed={(plan.roof?.footprint?.length ?? 0)>=3 && !roofDrawMode}
            stroke="#078c93" strokeWidth={3} dash={[9,5]}
            fill={roofDrawMode?undefined:"rgba(0,160,165,0.10)"}
          />}
          {plan.roof?.footprint?.map((p,i)=>{const q=toScreen(p);return <Circle key={i} x={q.x} y={q.y} radius={roofVertexEditMode?9:6} fill="#fff" stroke="#078c93" strokeWidth={2}/>;})}
        </Layer>
        {roofVertexEditMode && <Layer listening>
          {(plan.roof?.footprint ?? []).map((p,i,points)=>{
            const next=points[(i+1)%points.length];
            if(!next || points.length<3) return null;
            const a=toScreen(p), b=toScreen(next);
            const selected=selectedRoofEdgeIndex===i;
            return <Group key={`roof-edge-${i}`}>
              <Line points={[a.x,a.y,b.x,b.y]} stroke={selected?"#f59e0b":"#0891b2"}
                strokeWidth={selected?5:3} hitStrokeWidth={22}
                onClick={e=>{e.cancelBubble=true;selectRoofEdge(i);}}
                onTap={e=>{e.cancelBubble=true;selectRoofEdge(i);}} />
              <Circle x={(a.x+b.x)/2} y={(a.y+b.y)/2} radius={selected?9:6}
                fill={selected?"#fbbf24":"#fff"} stroke="#0e7490" strokeWidth={2}
                onClick={e=>{e.cancelBubble=true;selectRoofEdge(i);if(!insertRoofVertex(i))setWallMessage("Cannot add a point to this roof edge.");}}
                onTap={e=>{e.cancelBubble=true;selectRoofEdge(i);if(!insertRoofVertex(i))setWallMessage("Cannot add a point to this roof edge.");}} />
            </Group>;
          })}
          {plan.roof?.footprint?.map((p,i)=>{const q=toScreen(p);return <Circle key={`roof-drag-${i}`} x={q.x} y={q.y} radius={10} hitStrokeWidth={22} fill="#f4fbf7" stroke="#087e82" strokeWidth={3}
            draggable
            onMouseDown={e=>{e.cancelBubble=true;}}
            onTouchStart={e=>{e.cancelBubble=true;}}
            onClick={e=>{e.cancelBubble=true;}}
            onTap={e=>{e.cancelBubble=true;}}
            onDragEnd={e=>{
              e.cancelBubble=true;
              const raw=toWorld({x:e.target.x(),y:e.target.y()});
              const snapped=snapToWallEndpoint(raw,plan.walls);
              if(!moveRoofVertex(i,snapped)) {e.target.position(q);e.target.getLayer()?.batchDraw();}
            }}/>;})}
        </Layer>}
        {/* TECHUVO_RIDGE_WINGS_V2: section-specific, constrained gable ridge handles. */}
        {roofVertexEditMode && !roofDrawMode && plan.roof?.experimentalSectionSolver && plan.roof?.style === "gable" && (() => {
          const roof = plan.roof;
          const overhang = Math.max(0, Math.min(1.5, roof.overhang ?? 0.42));
          const shape = !roof.footprint ? lRoofFromSpaces(plan) : null;
          type Rect = { id: string; x0: number; x1: number; y0: number; y1: number };
          let sections: Rect[];
          if (shape) {
            const {minX,maxX,minZ,maxZ,xCut,zCut,missingX,missingZ} = shape;
            const vx0 = missingX === "max" ? minX : xCut;
            const vx1 = missingX === "max" ? xCut : maxX;
            const hz0 = missingZ === "max" ? minZ : zCut;
            const hz1 = missingZ === "max" ? zCut : maxZ;
            sections = [
              {id:"wing-vertical",x0:vx0-overhang,x1:vx1+overhang,y0:minZ-overhang,y1:maxZ+overhang},
              {id:"wing-horizontal",x0:minX-overhang,x1:maxX+overhang,y0:hz0-overhang,y1:hz1+overhang},
            ];
          } else {
            const poly = roof.footprint;
            const points = poly?.length === 4 ? poly : plan.walls.flatMap(w => [w.start,w.end]);
            if (points.length < 4) return null;
            const xs=points.map(v=>v.x), ys=points.map(v=>v.y);
            const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
            if (maxX-minX < 0.25 || maxY-minY < 0.25) return null;
            if (poly && (poly.length !== 4 || !poly.every(p =>
               (Math.abs(p.x-minX)<0.07 || Math.abs(p.x-maxX)<0.07) &&
               (Math.abs(p.y-minY)<0.07 || Math.abs(p.y-maxY)<0.07)))) return null;
            sections = [{id:"main",x0:minX-overhang,x1:maxX+overhang,y0:minY-overhang,y1:maxY+overhang}];
          }
          return <Layer listening>
            {sections.map(section => {
              const {x0,x1,y0,y1,id} = section;
              const width=x1-x0, depth=y1-y0;
              if (width<0.25 || depth<0.25) return null;
              const axis=roof.ridgeDirection === "x" ? "x" : roof.ridgeDirection === "z" ? "z" : width >= depth ? "x" : "z";
              const raw=roof.sculptSections?.[id]?.ridgeOffset ?? 0;
              const offset=Number.isFinite(raw)?Math.max(-0.4,Math.min(0.4,raw)):0;
              const acrossMin=axis === "x" ? y0 : x0, acrossMax=axis === "x" ? y1 : x1;
              const across=acrossMin+(acrossMax-acrossMin)*(0.5+offset);
              const a=toScreen(axis === "x" ? {x:x0,y:across}:{x:across,y:y0});
              const b=toScreen(axis === "x" ? {x:x1,y:across}:{x:across,y:y1});
              const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
              return <Group key={id}>
                <Line points={[a.x,a.y,b.x,b.y]} stroke="#dd8225" strokeWidth={3} dash={[7,5]} listening={false}/>
                <Circle x={center.x} y={center.y} radius={11} draggable
                  dragBoundFunc={pos=>axis === "x" ? {x:center.x,y:pos.y}:{x:pos.x,y:center.y}}
                  fill="#ffb449" stroke="#784009" strokeWidth={3} hitStrokeWidth={20}
                  onMouseDown={e=>{e.cancelBubble=true;}}
                  onTouchStart={e=>{e.cancelBubble=true;}}
                  onClick={e=>{e.cancelBubble=true;}}
                  onTap={e=>{e.cancelBubble=true;}}
                  onDragEnd={e=>{
                    e.cancelBubble=true;
                    const drag=axis === "x" ? e.target.y() : e.target.x();
                    const start=axis === "x" ? toScreen({x:x0,y:acrossMin}).y : toScreen({x:acrossMin,y:y0}).x;
                    const end=axis === "x" ? toScreen({x:x0,y:acrossMax}).y : toScreen({x:acrossMax,y:y0}).x;
                    const fraction=(drag-start)/(end-start);
                    if(Number.isFinite(fraction)){
                      const next=Math.round(Math.max(-0.4,Math.min(0.4,fraction-0.5))*1000)/1000;
                      const latest=useArchitectStore.getState().plan.roof;
                      const settings=latest?.sculptSections ?? {};
                      updateRoofForRidge({sculptSections:{...settings,[id]:{...settings[id],ridgeOffset:next}}});
                    }else{e.target.position(center);e.target.getLayer()?.batchDraw();}
                  }}/>
                <Text x={center.x+14} y={center.y-10} text={id === "main" ? "MAIN RIDGE" : id === "wing-vertical" ? "VERTICAL WING" : "HORIZONTAL WING"}
                  fontSize={11} fontStyle="bold" fill="#8b4b13" listening={false}/>
              </Group>;
            })}
          </Layer>;
        })()}
        {/* Imported blueprint shares the same CAD stage as the walls. */}
        <Layer
          listening={movingBlueprint && !roofDrawMode && !roofVertexEditMode}
          name="ta-blueprint-canvas-layer"
        >
          {blueprintVisible && blueprintImage && blueprintScale && (
            <KonvaBlueprintImage
              image={blueprintImage}
              x={toScreen(blueprintPosition).x}
              y={toScreen(blueprintPosition).y}
              onMouseDown={handleBlueprintDragStart}
              onTouchStart={handleBlueprintDragStart}
              onMouseMove={handleBlueprintDragMove}
              onTouchMove={handleBlueprintDragMove}
              onMouseUp={handleBlueprintDragEnd}
              onTouchEnd={handleBlueprintDragEnd}
              width={(blueprintImage.naturalWidth / blueprintScale) * SCALE}
              height={(blueprintImage.naturalHeight / blueprintScale) * SCALE}
              opacity={blueprintOpacity}
              listening={movingBlueprint}
            />
          )}
        </Layer>


        {/* AI room polygons are reference geometry, not physical walls. */}
        <Layer listening={false}>
          {aiRoomsVisible &&
            blueprintVisible &&
            blueprintImage &&
            blueprintScale &&
            aiRoomData && (
              <AIRoomOverlay
                rooms={aiRoomData.rooms}
                pixelsPerMeter={blueprintScale}
                imageWidth={aiRoomData.imageWidth}
                imageHeight={aiRoomData.imageHeight}
                scale={SCALE}
                centerX={size.width / 2}
                centerY={size.height / 2}
                originX={origin.x}
                originY={origin.y}
              />
            )}
        </Layer>


        {roomPreviewV8021&&<Layer listening={false}><Line closed points={roomPreviewV8021.flatMap(p=>{const q=toScreen(p);return [q.x,q.y];})} stroke="#73e4f0" strokeWidth={3} fill="rgba(48,200,220,.14)" dash={[8,4]}/></Layer>}
        {activeTool==="floor" && <Layer listening={false}>
          <Line points={[...floorDraftV63, ...(cursor?[cursor]:[])].flatMap(q=>{
              const v=toScreen(q);return [v.x,v.y];})}
            closed={false} stroke="#00d2e0" strokeWidth={2.5} dash={[7,4]}/>
          {floorDraftV63.map((p,i)=>{const v=toScreen(p);return <Circle key={i}
            x={v.x} y={v.y} radius={5} fill="#eefeff" stroke="#00d2e0" strokeWidth={2}/>;})}
        </Layer>}
        {/* TECHUVO_CLICK_SELECT_STAIRS_V1 */}
        <Layer listening={activeTool === "select" && !roofDrawMode}>
          {staircases.filter(stair => stair.visible !== false).map(stair => {
            const center = toScreen(stair.position);
            const angle = stair.rotation * Math.PI / 180;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);

            const halfW = stair.width / 2;
            const halfL = stair.length / 2;

            const transform = (x: number, y: number) => ({
              x: center.x + (x * cos - y * sin) * SCALE,
              y: center.y + (x * sin + y * cos) * SCALE,
            });

            const corners = [
              transform(-halfW, -halfL),
              transform(halfW, -halfL),
              transform(halfW, halfL),
              transform(-halfW, halfL),
            ];

            const selected = selectedStaircaseId === stair.id;

            const select = (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
              event.cancelBubble = true;
              useArchitectStore.getState().clearSelection();
              setSelectedStaircaseId(stair.id);
              setFitPreview(null);
            };

            // TECHUVO_CURVED_2D_RENDER_V1
            if (stair.type === "curved") {
              const geometry = generateCurvedStaircase2D(stair);

              const screenPoints = (points: Point2D[]) =>
                points.flatMap(point => {
                  const screen = toScreen(point);
                  return [screen.x, screen.y];
                });

              return (
                <Group key={stair.id}>
                  {geometry.treads.map((tread, index) => (
                    <Line
                      key={index}
                      points={screenPoints(tread)}
                      closed
                      fill={selected ? "#d6b58d" : "#e7d5bc"}
                      stroke="#9c7a53"
                      strokeWidth={0.9}
                      onClick={select}
                      onTap={select}
                    />
                  ))}

                  <Line
                    points={screenPoints(geometry.outline)}
                    closed
                    stroke={selected ? "#00a9b8" : "#64748b"}
                    strokeWidth={selected ? 3 : 1.5}
                    hitStrokeWidth={18}
                    onClick={select}
                    onTap={select}
                  />

                  {selected && (
                    <Line
                      points={screenPoints(geometry.centerline)}
                      stroke="#00a9b8"
                      strokeWidth={1.5}
                      dash={[6, 5]}
                      listening={false}
                    />
                  )}
                </Group>
              );
            }

            const treadCount = Math.min(24, Math.max(2, stair.stepCount));

            return (
              <Group key={stair.id}>
                <Line
                  points={corners.flatMap(p => [p.x, p.y])}
                  closed
                  fill={selected ? "rgba(0,194,207,0.22)" : "rgba(0,194,207,0.10)"}
                  stroke={selected ? "#00a9b8" : "#427f89"}
                  strokeWidth={selected ? 3 : 1.8}
                  hitStrokeWidth={18}
                  onClick={select}
                  onTap={select}
                />
                {Array.from({ length: treadCount - 1 }, (_, i) => {
                  const y = -halfL + (i + 1) * stair.length / treadCount;
                  const a = transform(-halfW, y);
                  const b = transform(halfW, y);

                  return (
                    <Line
                      key={i}
                      points={[a.x, a.y, b.x, b.y]}
                      stroke={selected ? "#008b99" : "#6b9da5"}
                      strokeWidth={1}
                      listening={false}
                    />
                  );
                })}
                {selected && (
                  <Circle
                    x={center.x}
                    y={center.y}
                    radius={4}
                    fill="#00a9b8"
                    listening={false}
                  />
                )}
              </Group>
            );
          })}
        </Layer>

        {/* Floor hit targets sit below walls and openings, preserving precise wall selection. */}
        <Layer listening={!roofDrawMode && !roofVertexEditMode && activeTool === "select"}>
          {detectedRooms.filter(room => room.area > 0 && room.points.length >= 3).map(room => {
            const points=room.points.flatMap(p=>{const v=toScreen(p);return [v.x,v.y];});
            const floor=plan.spaces?.find(space => space.id === selectedSpaceId);
            // Match by interior centroid, not perimeter vertices (which may lie exactly on edges).
            const insidePolygon = (point: {x:number;y:number}, polygon: {x:number;y:number}[]) => {
              let inside = false;
              for (let i=0,j=polygon.length-1; i<polygon.length; j=i++) {
                const a=polygon[i], b=polygon[j];
                if ((a.y>point.y)!==(b.y>point.y) &&
                    point.x < (b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
              }
              return inside;
            };
            const center = {
              x: room.points.reduce((sum,p)=>sum+p.x,0)/room.points.length,
              y: room.points.reduce((sum,p)=>sum+p.y,0)/room.points.length,
            };
            const floorCenter = floor?.boundary?.length ? {
              x: floor.boundary.reduce((sum,p)=>sum+p.x,0)/floor.boundary.length,
              y: floor.boundary.reduce((sum,p)=>sum+p.y,0)/floor.boundary.length,
            } : null;
            const active = Boolean(floor && floor.boundary.length >= 3 && (
              insidePolygon(center,floor.boundary) ||
              (floorCenter && insidePolygon(floorCenter,room.points))
            ));
            return <Line key={`floor-select-${room.id}`} points={points} closed
              fill={active ? "rgba(13,148,136,0.20)" : "rgba(0,0,0,0.002)"}
              stroke={active ? "#0d9488" : undefined} strokeWidth={active?3:0}
              onClick={event=>{event.cancelBubble=true;selectFloorRoom(room);}}
              onTap={event=>{event.cancelBubble=true;selectFloorRoom(room);}} />;
          })}
        </Layer>

        {/* Persistent authored floor areas: selectable even when no enclosed room exists. */}
        <Layer listening={!roofDrawMode && !roofVertexEditMode && activeTool==="select"}>
          {(plan.spaces??[]).filter(s=>s.id.startsWith("manual-slab-") && s.boundary.length>=3).map(s=><Line
            key={`manual-select-${s.id}`} points={s.boundary.flatMap(q=>{const v=toScreen(q);return [v.x,v.y]})}
            closed fill={selectedSpaceId===s.id?"rgba(0,210,224,.17)":"rgba(0,210,224,.045)"}
            stroke={selectedSpaceId===s.id?"#00d2e0":"#4d8b92"} strokeWidth={selectedSpaceId===s.id?2:1}
            onClick={e=>{e.cancelBubble=true;selectManualFloor(s.id);}}
            onTap={e=>{e.cancelBubble=true;selectManualFloor(s.id);}}
          />)}
        </Layer>
        <Layer listening={!roofDrawMode && !roofVertexEditMode}>
          {plan.walls.map((wall) => {
            const points = wallSamples(previewWall(wall)).flatMap((p) => { const v = toScreen(p); return [v.x, v.y]; });
            return (
              <Line
                key={wall.id}
                points={points}
                stroke={
                  selectedWallId === wall.id
                    ? "#d97706"
                    : "#BFBFBF"
                }
                strokeWidth={Math.max(
                  3,
                  wall.thickness * SCALE
                )}
                lineCap="square"
                hitStrokeWidth={24}
                onMouseEnter={() => setHoveredWallId(wall.id)}
                onClick={(event) => {
                  if (activeTool === "wall") {
                    // Allow continuation across existing wall geometry.
                    // The turquoise endpoint nodes provide exact joins.
                    event.cancelBubble = true;
                    handleCanvasTap(event.target.getStage()!);
                  } else if (activeTool === "select") {
                    selectWall(wall.id);
                    event.cancelBubble = true;
                  } else if (activeTool === "door" || activeTool === "window") {
                    handleOpeningPlacement(wall.id, event.target.getStage()!);
                    event.cancelBubble = true;
                  }
                }}
                onTap={(event) => {
                  if (suppressTouchTapRef.current) return;
                  if (activeTool === "wall") {
                    event.cancelBubble = true;
                    handleCanvasTap(event.target.getStage()!);
                  } else if (activeTool === "select") {
                    selectWall(wall.id);
                    event.cancelBubble = true;
                  } else if (activeTool === "door" || activeTool === "window") {
                    handleOpeningPlacement(wall.id, event.target.getStage()!);
                    event.cancelBubble = true;
                  }
                }}
              />
            );
          })}
        </Layer>


        {/* V61: click a turquoise endpoint while drawing to create a NEW
             straight wall from that exact corner. A drag NEVER resizes here. */}
        {activeTool === "wall" && !roofDrawMode && !roofVertexEditMode && (
          <Layer>
            {wallCreationHandles.map((point, index) => {
              const screen = toScreen(point);
              const starting = !!startPoint && wallLength(startPoint, point) < 0.001;
              return (
                <Circle
                  key={`wall-create-node-v61-${index}`}
                  x={screen.x}
                  y={screen.y}
                  radius={starting ? 8 : 6}
                  stroke="#00d2e0"
                  strokeWidth={3}
                  fill={starting ? "#00d2e0" : "#ffffff"}
                  hitStrokeWidth={24}
                  onMouseEnter={(event) => {
                    event.target.getStage()!.container().style.cursor = "crosshair";
                    setCursor({...point});
                  }}
                  onMouseLeave={(event) => {
                    event.target.getStage()!.container().style.cursor = "default";
                  }}
                  onClick={(event) => {
                    event.cancelBubble = true;
                    commitStraightWallPoint(point);
                  }}
                  onTap={(event) => {
                    if (suppressTouchTapRef.current) return;
                    event.cancelBubble = true;
                    commitStraightWallPoint(point);
                  }}
                />
              );
            })}
          </Layer>
        )}

        {/* V59: endpoint grips appear on hover OR selection. Drag a grip to resize. */}
        {!roofDrawMode && !roofVertexEditMode && activeTool === "select" && (
          <Layer>
            {plan.walls
              .filter((wall) => wall.id === (hoveredWallId ?? selectedWallId))
              .flatMap((wall) =>
                (["start", "end"] as const).map((endpoint) => {
                  const position = toScreen(wall[endpoint]);

                  return (
                    <Circle
                      key={`${wall.id}-${endpoint}`}
                      x={position.x}
                      y={position.y}
                      radius={9}
                      fill="#ffffff"
                      stroke="#00d2e0"
                      strokeWidth={3}
                      hitStrokeWidth={28}
                      draggable
                      onMouseDown={(event) => {
                        event.cancelBubble = true;
                        selectWall(wall.id);
                      }}
                      onTouchStart={(event) => {
                        event.cancelBubble = true;
                        selectWall(wall.id);
                      }}
                      onClick={(event) => {
                        event.cancelBubble = true;
                      }}
                      onTap={(event) => {
          if (suppressTouchTapRef.current) return;
                        event.cancelBubble = true;
                      }}
                      onDragStart={(event) => {
                        event.cancelBubble = true;
                        selectWall(wall.id);
                        setWallMessage(null);
                      }}
                      onDragMove={(event) => {
                        event.cancelBubble = true;
                        setDraggedEndpoint({
                          wallId: wall.id,
                          endpoint,
                          position: toWorld({x: event.target.x(), y: event.target.y()}),
                        });
                      }}
                      onDragEnd={(event) => {
                        event.cancelBubble = true;
                        const raw = toWorld({x: event.target.x(), y: event.target.y()});
                        let next = snapToGrid(raw);
                        // Exact corner snaps take precedence over grid points.
                        let nearest = 0.2;
                        for (const candidate of plan.walls) {
                          if (candidate.id === wall.id) continue;
                          for (const p of [candidate.start, candidate.end]) {
                            const distance = Math.hypot(raw.x-p.x,raw.y-p.y);
                            if (distance < nearest) { nearest = distance; next = {...p}; }
                          }
                        }
                        setDraggedEndpoint(null);
                        const other = endpoint === "start" ? wall.end : wall.start;
                        const validLength = Math.hypot(next.x-other.x,next.y-other.y) >= 0.1;
                        const wallOpenings = plan.openings.filter(item => item.wallId === wall.id);
                        const nextLength = Math.hypot(next.x-other.x,next.y-other.y);
                        // Keep door and window extents inside the edited wall.
                        const openingFits = wallOpenings.every(opening =>
                          opening.offset + opening.width / 2 + 0.15 <= nextLength + 1e-6);
                        if (!validLength || !openingFits) {
                          event.target.position(position);
                          setWallMessage(!validLength ? "A wall must remain at least 0.10 m long." : "This edit would place a door or window beyond the wall end.");
                          return;
                        }
                        updateWall(wall.id, {[endpoint]: next});
                        const applied = useArchitectStore.getState().plan.walls.find(item => item.id === wall.id);
                        if (!applied || Math.hypot(applied[endpoint].x-next.x,applied[endpoint].y-next.y) > 0.002) {
                          event.target.position(position);
                          setWallMessage("This edit was rejected by architectural wall validation.");
                        }
                      }}
                    />
                  );
                })
              )}
          </Layer>
        )}

        {!roofDrawMode && activeTool === "select" && selectedWallId && (
          <Layer>
            {plan.walls.filter((wall) => wall.id === selectedWallId && wall.curveControl).map((wall) => {
              const pos = toScreen(wall.curveControl!);
              return <Circle key={`${wall.id}-curve-control`} x={pos.x} y={pos.y} radius={9}
                fill="#0d9488" stroke="#ffffff" strokeWidth={3} draggable
                onMouseDown={(e) => { e.cancelBubble = true; }}
                onTouchStart={(e) => { e.cancelBubble = true; }}
                onDragEnd={(e) => {
                  e.cancelBubble = true;
                  updateWall(wall.id, {curveControl: toWorld({x:e.target.x(),y:e.target.y()})});
                }} />;
            })}
          </Layer>
        )}

        <Layer listening={!roofDrawMode && !roofVertexEditMode}>
          {plan.openings.map((opening) => {
            const wall = plan.walls.find(
              (item) => item.id === opening.wallId
            );

            if (!wall) return null;

            const dx = wall.end.x - wall.start.x;
            const dy = wall.end.y - wall.start.y;
            const length = Math.hypot(dx, dy);

            if (length < 0.001) return null;

            const center = toScreen(
                wall.curveControl
                  ? wallArcPosition(wall, opening.offset).point
                  : {
                      x: wall.start.x + (dx / length) * opening.offset,
                      y: wall.start.y + (dy / length) * opening.offset,
                    }
              );

            return (
              <Group key={opening.id}>
                <OpeningSymbol
                  key={`symbol-${opening.id}`}
                  opening={opening}
                  wall={wall}
                  scale={SCALE}
                  centerX={center.x}
                  centerY={center.y}
                />
                {activeTool !== "door" && activeTool !== "window" && (
                  <Circle
                    key={`handle-${opening.id}`}
                    x={center.x}
                    y={center.y}
                    radius={Math.max(10, opening.width * SCALE / 3)}
                    fill={selectedOpeningId === opening.id ? "#0d948833" : "#ffffff01"}
                    stroke={selectedOpeningId === opening.id ? "#0d9488" : undefined}
                    strokeWidth={2}
                    draggable={!wall.curveControl}
                    onMouseDown={(event) => { event.cancelBubble = true; }}
                    onTouchStart={(event) => { event.cancelBubble = true; }}
                    onClick={(event) => { event.cancelBubble = true;
                      if (activeTool !== "select") {
                        useArchitectStore.getState().setTool("select");
                      }
                      selectOpening(opening.id); }}
                    onTap={(event) => { event.cancelBubble = true;
                      if (activeTool !== "select") {
                        useArchitectStore.getState().setTool("select");
                      }
                      selectOpening(opening.id); }}
                    onDragEnd={(event) => {
                      event.cancelBubble = true;
                      const point = toWorld({ x: event.target.x(), y: event.target.y() });
                      const offset = ((point.x - wall.start.x) * dx + (point.y - wall.start.y) * dy) / length;
                      if (!updateOpening(opening.id, { offset })) {
                        event.target.position(center);
                        setWallMessage("Cannot move opening: keep clearance from corners and other openings.");
                      }
                      selectOpening(opening.id);
                    }}
                  />
                )}
              </Group>
            );
          })}
        </Layer>

        <Layer listening={!roofDrawMode && !roofVertexEditMode && activeTool === "select"}>
          {detectedRooms.map((room) => {
            if (room.area <= 0) return null;

            // Polygon centroid, with an average-point fallback.
            let twiceArea = 0;
            let centroidX = 0;
            let centroidY = 0;

            for (let i = 0; i < room.points.length; i++) {
              const current = room.points[i];
              const next = room.points[(i + 1) % room.points.length];
              const cross =
                current.x * next.y - next.x * current.y;

              twiceArea += cross;
              centroidX += (current.x + next.x) * cross;
              centroidY += (current.y + next.y) * cross;
            }

            const center =
              Math.abs(twiceArea) > 1e-8
                ? {
                    x: centroidX / (3 * twiceArea),
                    y: centroidY / (3 * twiceArea),
                  }
                : room.points.reduce(
                    (sum, point) => ({
                      x: sum.x + point.x / room.points.length,
                      y: sum.y + point.y / room.points.length,
                    }),
                    { x: 0, y: 0 },
                  );

            const screenCenter = toScreen(center);
            // TECHUVO_ADAPTIVE_ANNOTATIONS_V3
              const squareFeet = room.area * 10.7639;
              const screenArea = room.area * SCALE * SCALE;
              if (screenArea < 4200) return null;
              const compact = screenArea < 14000;
              const matchingSpace = findRoomFloorSpace(room.points, plan.spaces);
              const name = matchingSpace && matchingSpace.name !== "Room floor"
                ? matchingSpace.name : `Room ${room.id.replace(/^room-/, "")}`;
              const label = compact
                ? `${name} ✎\n${Math.round(squareFeet)} ft²`
                : `${name} ✎\n${room.area.toFixed(1)} m²\n${Math.round(squareFeet)} ft²`;

            return (
              <Text
                key={`room-area-label-${room.id}`}
                x={screenCenter.x - 76}
                y={screenCenter.y - (compact ? 22 : 29)}
                width={152}
                align="center"
                text={label}
                onMouseEnter={(event) => { event.target.getStage()!.container().style.cursor = "text"; }}
                onMouseLeave={(event) => { event.target.getStage()!.container().style.cursor = "default"; }}
                onClick={(event) => { event.cancelBubble = true; openRoomNameEditor(room); }}
                onTap={(event) => { event.cancelBubble = true; openRoomNameEditor(room); }}
                fontSize={compact ? 11 : 13}
                fontFamily="Arial"
                fontStyle="bold"
                lineHeight={1.35}
                fill="#DADADA"
                shadowColor="#383838"
                shadowBlur={4}
                shadowOpacity={0.95}
              />
            );
          })}

          {plan.walls.map((wall) => {
            const a = toScreen(wall.start);
            const b = toScreen(wall.end);
              const screenLength = Math.hypot(b.x - a.x, b.y - a.y);
              if (zoom < 1.15 || screenLength < 115) return null;

              const labelX = (a.x + b.x) / 2;
              const labelY = (a.y + b.y) / 2;

              const overlapsRoom = detectedRooms.some((room) => {
                if (room.area <= 0 || room.points.length < 3) return false;

                const center = room.points.reduce(
                  (sum, point) => ({
                    x: sum.x + point.x / room.points.length,
                    y: sum.y + point.y / room.points.length,
                  }),
                  { x: 0, y: 0 }
                );

                const screenCenter = toScreen(center);

                return (
                  Math.abs(labelX - screenCenter.x) < 85 &&
                  Math.abs(labelY - screenCenter.y) < 48
                );
              });

              if (overlapsRoom) return null;

            return (
              <Text
                key={`label-${wall.id}`}
                listening={false}
                x={(a.x + b.x) / 2 - 25}
                y={(a.y + b.y) / 2 - 20}
                text={`${wallLength(
                  wall.start,
                  wall.end
                ).toFixed(2)} m`}
                fontSize={12}
                fontFamily="Arial"
                fill="#C3C3C3"
              />
            );
          })}

          {previewStart && previewEnd && (
            <>
              <Line
                listening={false}
                points={[
                  previewStart.x,
                  previewStart.y,
                  previewEnd.x,
                  previewEnd.y,
                ]}
                stroke="#0d9488"
                strokeWidth={3}
                dash={[8, 5]}
              />

              <Circle
                listening={false}
                x={previewStart.x}
                y={previewStart.y}
                radius={5}
                fill="#0d9488"
              />

              <Text
                listening={false}
                x={
                  (previewStart.x + previewEnd.x) / 2
                }
                y={
                  (previewStart.y + previewEnd.y) / 2 -
                  22
                }
                text={`${wallLength(
                  startPoint!,
                  cursor!
                ).toFixed(2)} m`}
                fontSize={13}
                fontStyle="bold"
                fill="#0d9488"
              />
            </>
          )}
        </Layer>
        {/* TECHUVO_FURNITURE_2D_EDIT_V1: single-source furniture footprints. */}
        <Layer listening={!roofDrawMode && !roofVertexEditMode && activeTool === "select"}>
          {(plan.sceneObjects ?? []).map((object) => {
            const asset = SCENE_ASSETS[object.assetId];
            if (!asset) return null;

            // 3D SceneObjects3D uses world [x, elevation, z] and stores z in position.y.
            // The blueprint uses the identical plan-space x/y pair, so no mirroring.
            const center = toScreen(object.position);
            const widthPx = asset.dimensions.width * object.scale.x * SCALE;
            const depthPx = asset.dimensions.depth * object.scale.y * SCALE;
            if (!Number.isFinite(widthPx) || !Number.isFinite(depthPx) ||
                widthPx <= 0 || depthPx <= 0) return null;

            const isSelected = selectedFurnitureId === object.id;
            const halfW = widthPx / 2;
            const halfD = depthPx / 2;
            const label = asset.name.length > 22
              ? `${asset.name.slice(0, 20)}…`
              : asset.name;

            return (
              <Group
                key={object.id}
                x={center.x}
                y={center.y}
                rotation={(object.rotation * 180) / Math.PI}
                draggable={activeTool === "select"}
                onMouseDown={(event) => {
                  event.cancelBubble = true;
                  selectFurniture(object.id);
                }}
                onTouchStart={(event) => {
                  event.cancelBubble = true;
                  selectFurniture(object.id);
                }}
                onClick={(event) => {
                  event.cancelBubble = true;
                  selectFurniture(object.id);
                }}
                onTap={(event) => {
                  event.cancelBubble = true;
                  selectFurniture(object.id);
                }}
                onDragStart={(event) => {
                  event.cancelBubble = true;
                  selectFurniture(object.id);
                }}
                onDragEnd={(event) => {
                  event.cancelBubble = true;
                  const next = toWorld({
                    x: event.target.x(),
                    y: event.target.y(),
                  });
                  // One persistent store update per drag: preserves Undo without
                  // creating dozens of history snapshots during pointer movement.
                  updateFurniture(object.id, { position: next });
                  event.target.position(toScreen(next));
                }}
                onMouseEnter={(event) => {
                  const stage = event.target.getStage();
                  if (stage) stage.container().style.cursor = "grab";
                }}
                onMouseLeave={(event) => {
                  const stage = event.target.getStage();
                  if (stage) stage.container().style.cursor = "default";
                }}
              >
                <Rect
                  x={-halfW} y={-halfD}
                  width={widthPx} height={depthPx}
                  cornerRadius={0}
                  fill={isSelected ? "rgba(245,121,42,0.24)" : "rgba(93,160,186,0.25)"}
                  stroke={isSelected ? "#f5792a" : "#31758b"}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  dash={isSelected ? undefined : [5, 3]}
                  hitStrokeWidth={8}
                />
                <Line
                  points={[0, Math.min(halfD - 3, 0), 0, -Math.max(6, halfD - 4)]}
                  stroke={isSelected ? "#f5792a" : "#31758b"}
                  strokeWidth={2}
                  lineCap="round"
                  listening={false}
                />
                {widthPx > 48 && depthPx > 27 && (
                  <Text
                    text={label}
                    x={-halfW + 3}
                    y={-7}
                    width={Math.max(1, widthPx - 6)}
                    align="center"
                    fontSize={Math.min(12, Math.max(8, widthPx / 12))}
                    fontStyle="bold"
                    fill={isSelected ? "#f5792a" : "#215262"}
                    listening={false}
                    ellipsis
                  />
                )}
                {isSelected && (
                  <Group x={0} y={-halfD - 17}>
                    <Circle
                      radius={12}
                      fill="#303030"
                      stroke="#f5792a"
                      strokeWidth={2}
                      onMouseDown={(event) => { event.cancelBubble = true; }}
                      onTouchStart={(event) => { event.cancelBubble = true; }}
                      onClick={(event) => {
                        event.cancelBubble = true;
                        updateFurniture(object.id, { rotation: object.rotation + Math.PI / 12 });
                      }}
                      onTap={(event) => {
                        event.cancelBubble = true;
                        updateFurniture(object.id, { rotation: object.rotation + Math.PI / 12 });
                      }}
                    />
                    <Text
                      text="↻"
                      x={-9} y={-9}
                      width={18} height={18}
                      align="center"
                      fontSize={17}
                      fill="#f5792a"
                      listening={false}
                    />
                  </Group>
                )}
              </Group>
            );
          })}
        </Layer>
        {/* V73Q: 2D draft only; no mutation of visible/physics slabs while dragging. */}
        {editingSlabV73Q&&slabBoundaryDraftV73Q&&<Layer>
          <Line points={slabBoundaryDraftV73Q.points.flatMap(p=>{const v=toScreen(p);return [v.x,v.y]})}
            closed fill={slabReviewV73Q?.valid?'rgba(0,210,224,.12)':'rgba(255,107,82,.15)'}
            stroke={slabReviewV73Q?.valid?'#00d2e0':'#ff6b52'} strokeWidth={2.8} dash={[6,4]}
            listening={false}/>
          {slabBoundaryDraftV73Q.points.map((p,i)=>{const v=toScreen(p);return <Circle key={`${slabBoundaryDraftV73Q.id}-${i}`}
            x={v.x} y={v.y} radius={i===slabCornerV73Q?9:7}
            fill={i===slabCornerV73Q?'#00d2e0':'#fff'} stroke='#007a89' strokeWidth={2.5}
            draggable onMouseDown={e=>{e.cancelBubble=true;setSlabCornerV73Q(i);}}
            onTouchStart={e=>{e.cancelBubble=true;setSlabCornerV73Q(i);}}
            onClick={e=>{e.cancelBubble=true;setSlabCornerV73Q(i);}}
            onTap={e=>{e.cancelBubble=true;setSlabCornerV73Q(i);}}
            onDragMove={e=>{e.cancelBubble=true;
              const candidate=toWorld({x:e.target.x(),y:e.target.y()});
              setSlabBoundaryDraftV73Q(prev=>prev?{...prev,points:moveSlabVertexV73Q(prev.points,i,candidate)}:prev);
            }}
            onDragEnd={e=>{e.cancelBubble=true;
              const candidate=toWorld({x:e.target.x(),y:e.target.y()});
              setSlabBoundaryDraftV73Q(prev=>prev?{...prev,points:moveSlabVertexV73Q(prev.points,i,candidate)}:prev);
            }}/>;})}
        </Layer>}
        {/* TECHUVO_PLAN_CAMERA_SYNC_V1: 3D viewpoint projected onto the 2D blueprint */}
        <Layer listening={false}>
          <Group ref={cameraPlanMarkerRef} visible={false}>
            {/* Heading and field-of-view cone; forward points toward negative Y */}
            <Line
              points={[0, 0, -27, -72, 27, -72]}
              closed
              stroke="#F5792A"
              strokeWidth={1.8}
              fill="rgba(245,121,42,0.12)"
              dash={[7, 5]}
            />
            <Line points={[0, 0, 0, -48]} stroke="#F5792A" strokeWidth={2.5} />
            <Circle radius={9} fill="#F5792A" stroke="#292929" strokeWidth={2.5} />
            <Circle radius={3} fill="#fff" />
          </Group>
        </Layer>
        {/* TECHUVO_FIT_TO_HOUSE_PREVIEW_V1: ghost footprint and landing clearances */}
        {fitPreview && selectedStaircase && (
          <Layer listening={false}>
            <Line
              points={fitPreview.footprint.points.flatMap(point => {
                const p = toScreen(point);
                return [p.x, p.y];
              })}
              closed
              fill="rgba(0,210,224,0.19)"
              stroke="#00a6b9"
              strokeWidth={3}
              dash={[10, 5]}
            />
            {([fitPreview.lowerLanding, fitPreview.upperLanding]).map((landing, index) => (
              <Line
                key={index}
                points={landing.points.flatMap(point => {
                  const p = toScreen(point);
                  return [p.x, p.y];
                })}
                closed
                fill="rgba(47,170,130,0.10)"
                stroke="#268b73"
                strokeWidth={2}
                dash={[5, 4]}
              />
            ))}
          </Layer>
        )}
      </Stage>

      
      {blueprintImage && blueprintScale && aiRoomData && (
        <button
          type="button"
          onClick={() => setAiRoomsVisible(value => !value)}
          aria-pressed={aiRoomsVisible}
          style={{
            position: "absolute",
            right: 12,
            bottom: 12,
            zIndex: 8,
            padding: "8px 12px",
            background: aiRoomsVisible ? "#ede9fe" : "#f8faf8",
            color: "#5b21b6",
            border: "1px solid #c4b5fd",
            borderRadius: 6,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {aiRoomsVisible ? "Rooms: On" : "Rooms: Off"}
        </button>
      )}

      {blueprintImage && blueprintScale && (
        <div
          className="ta-blueprint-canvas-controls"
          role="toolbar"
          aria-label="Blueprint controls"
          style={{
            position: "absolute",
            right: 12,
            bottom: 12,
            zIndex: 5,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 6,
            maxWidth: "calc(100% - 144px)",
            padding: 8,
            background: "rgba(255,255,255,0.96)",
            border: "1px solid #d6e0dc",
            borderRadius: 10,
            boxShadow: "0 6px 20px rgba(0,0,0,0.1)",
          }}
        >
          <button
            type="button"
            onClick={() => setBlueprintVisible((value) => !value)}
            style={blueprintButtonStyle}
          >
            {blueprintVisible ? "Hide" : "Show"}
          </button>

          <button
            type="button"
            onClick={fitBlueprintToCanvas}
            style={blueprintButtonStyle}
          >
            Fit
          </button>

          <button
            type="button"
            onClick={() => {
              setMovingBlueprint((value) => !value);
              blueprintDragRef.current = null;
            }}
            aria-pressed={movingBlueprint}
            style={{
              ...blueprintButtonStyle,
              background: movingBlueprint ? "#dbeafe" : "#f8faf8",
            }}
          >
            {movingBlueprint ? "Done" : "Move"}
          </button>

          <button
            type="button"
            onClick={() => setBlueprintPosition({ x: 0, y: 0 })}
            style={blueprintButtonStyle}
          >
            Reset
          </button>

          {blueprintVisible && (
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                color: "#41594d",
              }}
            >
              Opacity
              <input
                aria-label="Blueprint opacity"
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={blueprintOpacity}
                onChange={(event) =>
                  setBlueprintOpacity(Number(event.target.value))
                }
                style={{ width: 82 }}
              />
            </label>
          )}
        </div>
      )}

      {/* TECHUVO_TRACE_REFERENCE_IMPORT_V14: compact optional calibrated image import */}
      <details style={{ position: "absolute", zIndex: 8, top: 58, right: 12,
                        maxWidth: "min(268px, calc(100% - 24px))", padding: 8,
                        border: "1px solid #5e5e5e", background: "#363636", color: "#eee",
                        fontSize: 12, boxShadow: "0 5px 18px #0006" }}>
        <summary style={{ cursor: "pointer" }} title="Import a plan image at real-world scale and trace on the existing 2D canvas">Trace reference</summary>
        <div style={{ display: "grid", gap: 8, paddingTop: 10 }}>
          <label>Image width in real-world meters
            <input aria-label="Reference image real width in meters" type="number" min={1} max={500}
                   step={0.5} value={traceReferenceWidth}
                   onChange={e => setTraceReferenceWidth(Number(e.target.value))}
                   style={{ marginTop: 4, boxSizing: "border-box", width: "100%" }} />
          </label>
          <label>Architectural plan image
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"
                   aria-label="Import architectural reference image"
                   onChange={e => loadTraceReference(e.target.files?.[0])}
                   style={{ marginTop: 4, maxWidth: "100%" }}/>
          </label>
          <span style={{ color: "#bbb" }}>Reference only; use a plan you own or have permission to trace. Scale is approximate until calibrated.</span>
          {traceReferenceError && <span role="alert" style={{ color: "#ff9e9e" }}>{traceReferenceError}</span>}
        </div>
      </details>

      <div className="cad-zoom-indicator">
        {Math.round(zoom * 100)}%
      </div>

      {activeTool === "wall" && (
        <div style={{position:"absolute", right:14, bottom:startPoint ? 58 : 14,
          zIndex:8, pointerEvents:"none", maxWidth:"min(370px, calc(100% - 145px))",
          background:"rgba(19,30,35,0.9)", border:"1px solid #00d2e0",
          padding:"7px 10px", color:"#e8f9fa", fontSize:12, lineHeight:1.5}}>
          {startPoint
            ? "Click to add the next straight wall · Esc or double-click to finish"
            : "Wall tool · Click a turquoise endpoint, then click the next corner"}
        </div>
      )}
      {activeTool === "wall" && startPoint && (
        <div className="techuvo-calm-drawing-cancel">
          <button type="button" onClick={() => { setStartPoint(null); setCursor(null); useArchitectStore.getState().setTool("select"); }}>Finish / cancel drawing</button>
        </div>
      )}
    </div>
  );
}
