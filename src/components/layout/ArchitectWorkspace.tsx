import HomeWelcomeV8021 from "./HomeWelcomeV8021";
import "./HomeWelcomeV8021.css";
import {useEffect as useEstimateEffectV19} from "react";
// TECHUVO_PRICE_ESTIMATOR_V66
import PriceEstimatorV66 from "../estimating/PriceEstimatorV66";

import {
  useSyncExternalStore as useSyncExternalStoreV65,
  useLayoutEffect as useLayoutEffectV65,
  useCallback as useCallbackV65
} from "react";

import "./TechuvoMobileDemoV8016B52.css";
import "./TechuvoWorkspaceV8016B44A.css";
import TechuvoMasterCatalog, {
  withOutdoorDemoSceneV60
} from "../generation/TechuvoMasterCatalog";

import {SceneQuickControlsV60}
  from "../viewport/environment/SiteControlsV74";
import "./TechuvoIPadFoundation.css";
import RoofDesigner from "../editor/RoofDesigner";
import PrebuiltDesignGallery, { type PrebuiltChoice } from "../generation/PrebuiltDesignGallery";
import { createPlanFromLayout } from "../../data/starterLayouts";
import { generateProceduralHouse } from "../../engine/generation/proceduralHouseGenerator";
import { generateProceduralHouse as generateOptimizedHouse } from "../../engine/generation/proceduralHouseGenerator.pairedCandidate";
import { generateProceduralHouse as generateCuratedResidence } from "../../engine/generation/curatedResidentialGenerator";
import { generateLuxuryResidentialHouse } from "../../engine/generation/luxuryResidentialGenerator";
import { createConstructedTemplate, validateConstructedPlan } from "../../engine/generation/constructedTemplates";
import "./ArchitectViewportLayout.css";
import "./TechuvoContextualInspector.css";
import "./TechuvoWorkspaceRefactor.css";
import "./TechuvoLayoutV2.css";
import "./TechuvoResizableWorkspace.css";
import "./TechuvoCalmWorkspace.css";
import "./TechuvoSlideoutInspector.css";
import "./TechuvoIPadStudio.css";
import "./TechuvoTabletContext.css";
import "./TechuvoCategoryOffsetV5.css"; // TECHUVO_CATEGORY_MENU_SAFE_OFFSET_V5
import "./TechuvoBlenderWorkspace.css"; // TECHUVO_BLENDER_WORKSPACE_V1
import "./UserModeNavV804.css";
import "./UserModePolishV804.css";
import "./UserModeFocusV8052.css";
import "./UserModeResponsiveV806.css";
import ObjectInspector from "../inspector/ObjectInspector";
import FurnitureCatalog from "../catalog/FurnitureCatalog";
import DownloadedObjectsCatalog from "../catalog/DownloadedObjectsCatalog";
import { useCadKeyboard } from "../../hooks/useCadKeyboard";
import Residential3D from "../viewport/Residential3D";
import CadCanvas from "../editor/CadCanvas";
import PrintPlanDialogV78 from "../drawings/PrintPlanDialogV78"; // V78.1 scalable vector print
import UserModeV80 from './UserModeV80';
import GuideModeV802 from './GuideModeV802';
import {userToolV80,type UserToolV80} from '../../engine/user/userToolsV80';
import type { LevelCreationModeV63 } from "../../utils/buildingLevels";
import { exteriorWallsV63 } from "../../utils/buildingLevels";
import "./MultilevelConstructionV63.css";
import WallProperties from "../editor/WallProperties";
import OpeningProperties from "../inspector/OpeningProperties";
import FloorProperties from "../inspector/FloorProperties";
import GeometryDiagnostics from "../editor/GeometryDiagnostics";
import ConstructionConflictPanelV69 from "../editor/ConstructionConflictPanelV69";
import { detectPlanarRooms } from "../../engine/geometry/planarRooms";
import RoomSceneOutlinerV62 from "./RoomSceneOutlinerV62";
import { sceneRoomsV62 } from "../../engine/geometry/roomSceneV62";
import { createBuildingFromFloorPlan } from "../../engine/core/architecturalEngine";

import { useEffect, useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent, CSSProperties } from "react";
import {
  ArrowLeft,
  Box,
  ChevronDown,
  DoorOpen,
  PanelsTopLeft,
  Grid2X2,
  Layers3,
  Home,
  Menu,
  MousePointer2,
  Footprints,
  Move,
  Ruler,
  Save,
  Settings2,
  SquarePen,
  Undo2,
  Redo2,
  X,
} from "lucide-react";

import {
  useArchitectStore,
} from "../../store/useArchitectStore";

import type {
  EditorTool,
  EditorMode,
  BuildingLevel,
} from "../../types/architecture";

const tools: {
  id: EditorTool;
  label: string;
  icon: typeof MousePointer2;
}[] = [
  { id: "select", label: "Select", icon: MousePointer2 },
  { id: "wall", label: "Draw wall", icon: SquarePen },
  { id: "floor", label: "Draw floor slab", icon: Grid2X2 },
  // TECHUVO_STAIRCASE_TOOLBAR_V1
  { id: "staircase", label: "Staircase", icon: Footprints },
  { id: "door", label: "Place door", icon: DoorOpen },
  { id: "window", label: "Place window", icon: PanelsTopLeft },
  { id: "pan", label: "Move canvas", icon: Move },
  { id: "measure", label: "Measure", icon: Ruler },
];


// TECHUVO_SINGLE_VIEWPORT_V8016B65
const mobileViewportQueryV65 =
  "(max-width: 900px), " +
  "(pointer: coarse) and (max-width: 1100px), " +
  "(pointer: coarse) and (max-height: 600px)";

function isMobileViewportV65() {
  return typeof window !== "undefined" &&
    window.matchMedia(mobileViewportQueryV65).matches;
}

function subscribeMobileViewportV65(
  notify: () => void
) {
  const query = window.matchMedia(mobileViewportQueryV65);
  query.addEventListener("change", notify);

  return () => {
    query.removeEventListener("change", notify);
  };
}

function ArchitectWorkspaceEditor({
  category,
  onCategoryChange,
  onNewConcept,
  launchDemoV54,
  onDemoEnteredV54, demoLoadingV8021
}: {
  category: TechuvoDesignCategory;
  onCategoryChange: (category: TechuvoDesignCategory) => void;
  onNewConcept: () => void;
  launchDemoV54: boolean;
  onDemoEnteredV54: () => void;
  demoLoadingV8021: boolean;
}) {
  // TECHUVO_SCENE_MENU_V60
  const [sceneMenuV60,setSceneMenuV60]=
    useState<"scene"|"lighting"|null>(null);

  const [printPlanOpenV78, setPrintPlanOpenV78] = useState(false);
  const [priceEstimatorOpenV66,setPriceEstimatorOpenV66] =
    useState(false);
  useEstimateEffectV19(()=>{
    const open=()=>setPriceEstimatorOpenV66(true);
    window.addEventListener("techuvo:open-estimate-v8019",open);
    return ()=>window.removeEventListener("techuvo:open-estimate-v8019",open);
  },[]);

  const [userModeV80,setUserModeV80]=useState(false);
  const [guideModeV802,setGuideModeV802]=useState(false);
  const [userToolV80Active,setUserToolV80Active]=useState<UserToolV80|null>(null);
  const [userToolPanelHiddenV806,setUserToolPanelHiddenV806]=useState(false);
  // TECHUVO_MOBILE_DEMO_V52

  // TECHUVO_IMMERSIVE_V53
  const [fullscreenV53,setFullscreenV53] = useState(
    ()=>Boolean(document.fullscreenElement)
  );

  useEffect(()=>{
    const sync=()=>setFullscreenV53(
      Boolean(document.fullscreenElement)
    );
    document.addEventListener("fullscreenchange",sync);
    return ()=>document.removeEventListener("fullscreenchange",sync);
  },[]);

  async function toggleFullscreenV53() {
    try {
      if(document.fullscreenElement) {
        await document.exitFullscreen();
      } else if(document.documentElement.requestFullscreen &&
                document.fullscreenEnabled) {
        await document.documentElement.requestFullscreen({
          navigationUI:"hide"
        });
      } else {
        window.alert(
          "For a fullscreen app experience on iPhone, use Safari's Share menu and Add to Home Screen."
        );
      }
    } catch {
      window.alert("Fullscreen is unavailable in this browser.");
    }
  }

  const [compactV52,setCompactV52] = useState(
    ()=>window.matchMedia("(max-width:900px), (pointer:coarse) and (max-height:600px)").matches
  );
  const [mobileToolsV52,setMobileToolsV52] = useState(false);
  const [welcomeV8021,setWelcomeV8021]=useState(()=>{
    try{return !localStorage.getItem("techuvo-home-welcome-v8021");}catch{return true;}
  });
  function dismissWelcomeV8021(){
    try{localStorage.setItem("techuvo-home-welcome-v8021","1");}catch{/* storage is optional */}
    setWelcomeV8021(false);
  }
  const [mobileNoticeV52,setMobileNoticeV52] = useState(
    ()=>!sessionStorage.getItem("techuvo-mobile-intro-v52")
  );

  useEffect(()=>{
    const media=window.matchMedia("(max-width:900px), (pointer:coarse) and (max-height:600px)");
    const update=()=>setCompactV52(media.matches);
    media.addEventListener("change",update);
    return ()=>media.removeEventListener("change",update);
  },[]);

  useEffect(()=>{
    if(!compactV52 || !mobileNoticeV52)return;
    sessionStorage.setItem("techuvo-mobile-intro-v52","1");
    const timer=window.setTimeout(()=>setMobileNoticeV52(false),6500);
    return ()=>window.clearTimeout(timer);
  },[compactV52,mobileNoticeV52]);

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);
  // Blender-style application workspace, existing architectural store unchanged.
  const [outlinerQuery, setOutlinerQuery] = useState("");
  const [outlinerExpanded, setOutlinerExpanded] = useState(true);
  // TECHUVO_REACT_DOCK_HIDE_V3
  const [showRightDock, setShowRightDock] = useState(true);
  const [propertyTab, setPropertyTab] = useState<"project" | "geometry" | "selection" | "checks">("geometry");
  const switchLevelInOutliner = useArchitectStore(s => s.switchLevel);
  const addLevelInStore = useArchitectStore(s => s.addLevel);
  const [addLevelOpen, setAddLevelOpen] = useState(false);
  const [levelCreationMode, setLevelCreationMode] = useState<LevelCreationModeV63>("blank");
  const [showBelow, setShowBelow] = useState(true);
  const [snapBelow, setSnapBelow] = useState(true);
  const [levelError, setLevelError] = useState("");


  /* TECHUVO_PROPERTIES_DRAWER_V3 */
  const [propertiesOpen, setPropertiesOpen] =
    useState(false);

  const inspectorWallId = useArchitectStore(
    (state) => state.selectedWallId
  );
  const inspectorOpeningId = useArchitectStore((state) => state.selectedOpeningId);
  const deleteSelectedWall = useArchitectStore((state) => state.deleteSelectedWall);
  const constructionEditFeedbackV794=useArchitectStore(state=>state.lastConstructionEditFeedbackV794);
  const clearConstructionEditFeedbackV794=useArchitectStore(state=>state.clearConstructionEditFeedbackV794);
  const wallEditFeedbackV793 = useArchitectStore((state) => state.lastWallEditFeedbackV793);
  const clearWallEditFeedbackV793 = useArchitectStore((state) => state.clearWallEditFeedbackV793);
  const inspectorFloorId = useArchitectStore((state) => state.selectedSpaceId);
  // TECHUVO_FURNITURE_2D_EDIT_V1: expose furniture in permanent Object Properties.
  const inspectorFurnitureId = useArchitectStore((state) => state.selectedObjectId);
  const selectFurnitureInOutliner = useArchitectStore((state) => state.selectSceneObject);

  const selectedArchitecture = Boolean(inspectorWallId || inspectorOpeningId || inspectorFloorId);

  // Persist only the divider width; selected elements and model remain untouched.
  const [planWidth, setPlanWidth] = useState(() => {
    try {
      const saved = Number(window.localStorage.getItem("techuvo:split-width"));
      return Number.isFinite(saved) && saved >= 25 && saved <= 75 ? saved : 42;
    } catch { return 42; }
  });
  const [resizing, setResizing] = useState(false);
  const resizeSplit = (event: ReactPointerEvent<HTMLDivElement>) => {
    const container = event.currentTarget.parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const next = Math.min(75, Math.max(25, ((event.clientX - rect.left) / rect.width) * 100));
    setPlanWidth(next);
  };
  const saveSplit = (value: number) => {
    try { window.localStorage.setItem("techuvo:split-width", String(value)); } catch { /* storage optional */ }
  };


  // TECHUVO_CONTEXTUAL_TOOLS_V3
  // TECHUVO_COORDINATED_EDITOR_V1
  const [activeEditorPanel, setActiveEditorPanel] =
    useState<"tool" | "furnishings" | "roof" | "landscape" | null>(null);

  const [landscapeSectionV44F,setLandscapeSectionV44F] =
    useState<"landscape" | "porch">("landscape");

  const toolPanelOpen = activeEditorPanel === "tool";

  function closeEditorPanel() {
    setActiveEditorPanel(null);
  }

  useCadKeyboard();

  const undo = useArchitectStore((s) => s.undo);
  const redo = useArchitectStore((s) => s.redo);
  const canUndo = useArchitectStore((s) => s.past.length > 0);
  const canRedo = useArchitectStore((s) => s.future.length > 0);

  const plan = useArchitectStore((s) => s.plan);
  const detectedRooms = detectPlanarRooms(plan.walls);
  const sourceLevelForNew = (plan.levels??[]).reduce((highest,level)=>
    !highest || level.elevation>highest.elevation ? level : highest,
    undefined as BuildingLevel | undefined);
  const canCopyExterior = Boolean(sourceLevelForNew &&
    exteriorWallsV63(sourceLevelForNew.walls).length);
  const hasBelowLevel = (plan.levels??[]).some(level=>
    level.id!==plan.activeLevelId && level.elevation <
    ((plan.levels??[]).find(v=>v.id===plan.activeLevelId)?.elevation??0));
  function createLevelInOutliner(){
    setLevelCreationMode(canCopyExterior?"exterior":(sourceLevelForNew?.walls.length?"all":"blank"));
    setLevelError("");
    setAddLevelOpen(true);
  }
  function confirmNewLevel(){
    if(levelCreationMode==="exterior" && !canCopyExterior){
      setLevelError("No closed exterior boundary found. Complete the footprint, or choose Copy all walls / Blank.");
      return;
    }
    addLevelInStore(levelCreationMode);
    setAddLevelOpen(false);
    setLevelError("");
  }
  // The Building Levels panel (including the Cad Ribbon entry) opens this
  // same dialog, rather than silently creating an unrelated blank level.
  useEffect(() => {
    const requestLevel = () => {
      setLevelCreationMode(canCopyExterior ? "exterior" :
        sourceLevelForNew?.walls.length ? "all" : "blank");
      setLevelError("");
      setAddLevelOpen(true);
    };
    window.addEventListener("techuvo:v63:request-add-level", requestLevel);
    return () => window.removeEventListener("techuvo:v63:request-add-level", requestLevel);
  }, [canCopyExterior, sourceLevelForNew]);


  // TECHUVO_LIVE_VALIDATION_INTERFACE_V1
  // Derive validation from the current plan rather than storing
  // a second, potentially stale copy of architectural state.
  const buildingValidation = useMemo(
    () => createBuildingFromFloorPlan(plan).validation,
    [plan]
  );

  const validationErrors = buildingValidation.issues.filter(
    issue => issue.severity === "error"
  );

  const validationWarnings = buildingValidation.issues.filter(
    issue => issue.severity === "warning"
  );

  const hasAnalyzableRooms = buildingValidation.roomCount > 0;

  const activeTool = useArchitectStore((s) => s.activeTool);
  const setTool = useArchitectStore((s) => s.setTool);
  
  const singleViewportV65 = useSyncExternalStoreV65(
    subscribeMobileViewportV65,
    isMobileViewportV65,
    () => false
  );

  const storedEditorModeV65 = useArchitectStore((s) => s.editorMode);

  const editorMode: EditorMode =
    singleViewportV65 && storedEditorModeV65 === "split"
      ? "3d"
      : storedEditorModeV65;

  // Give mobile users a full-size 3D view on entry.
  useLayoutEffectV65(() => {
    if (isMobileViewportV65()) {
      useArchitectStore.getState().setEditorMode("3d");
    }
  }, []);

  // Catch legacy or external requests for Split mode.
  useLayoutEffectV65(() => {
    if (
      singleViewportV65 &&
      storedEditorModeV65 === "split"
    ) {
      useArchitectStore.getState().setEditorMode("3d");
    }
  }, [singleViewportV65, storedEditorModeV65]);

  const setStoredEditorModeV65 = useArchitectStore(
    (s) => s.setEditorMode
  );

  const setEditorMode = useCallbackV65(
    (mode: EditorMode) => {
      const store=useArchitectStore.getState();
      const next=isMobileViewportV65() && mode==="split"?"3d":mode;
      if(store.editorMode!==next)store.setTool("select");
      setStoredEditorModeV65(next);
    },
    [setStoredEditorModeV65]
  );


  // V80.21: rotation must not override a deliberately selected 2D plan.
  useEffect(()=>{
    useArchitectStore.getState().setTool("select");
    return useArchitectStore.subscribe((next,previous)=>{
      if(next.plan.id!==previous.plan.id||next.plan.activeLevelId!==previous.plan.activeLevelId)
        next.setTool("select");
    });
  },[]);

  const modes: EditorMode[] = compactV52
    ? ["2d","3d"]
    : ["2d","3d","split"];
  const [exploreMode, setExploreMode] = useState(false);
  useEffect(() => {
    if (inspectorFurnitureId && !exploreMode) setPropertyTab("selection");
  }, [inspectorFurnitureId, exploreMode]);

  // Keep the right viewport unobstructed. The contextual inspector lives on the left.
  useEffect(() => {
    if (selectedArchitecture && !exploreMode) {
      setPropertiesOpen(false);
      setPropertyTab("selection");
      if (editorMode === "3d" && !userModeV80 && !singleViewportV65) setEditorMode("split");
    }
  }, [inspectorWallId, inspectorOpeningId, inspectorFloorId, exploreMode, userModeV80]);
  const [previousMode, setPreviousMode] =
    useState<EditorMode>("3d");

  function toggleExplore() {
    if (exploreMode) {
      setExploreMode(false);
      setEditorMode(previousMode);
    } else {
      setPreviousMode(editorMode);
      setEditorMode("3d");
      closeEditorPanel();
      setExploreMode(true);
    }
  }

  function enterGuideModeV802() {
    if (exploreMode) toggleExplore();
    setUserModeV80(false);
    setGuideModeV802(true);
    setEditorMode('split');
    setTool('select');
    closeEditorPanel();
  }
  function chooseGuideToolV802(tool:UserToolV80) {
    if(tool==='walk')setGuideModeV802(false);
    chooseUserToolV80(tool);
  }
  function enterUserModeV80() {
    setGuideModeV802(false);
    if (exploreMode) toggleExplore();
    setUserModeV80(true);
    setUserToolV80Active(null);
    setUserToolPanelHiddenV806(false);
    closeEditorPanel();
    setTool('select');
    setEditorMode('3d');
    setShowRightDock(false);
  }
  function leaveUserModeV80() {
    setUserModeV80(false);
    setUserToolV80Active(null);
    setShowRightDock(true);
    setTool('select');
    closeEditorPanel();
  }
  function returnToUserToolsV8052() {
    setUserToolPanelHiddenV806(false);
    setUserToolV80Active(null);
    setTool('select');
    closeEditorPanel();
    setEditorMode('3d');
    setShowRightDock(false);
  }
  function chooseUserToolV80(id:UserToolV80) {
    setUserToolPanelHiddenV806(false);
    const route=userToolV80(id);
    setUserToolV80Active(id);
    if (route.action==='walk') {
      leaveUserModeV80();
      if (!exploreMode)toggleExplore();
      return;
    }
    if (route.action==='print') {
      setPrintPlanOpenV78(true);
      return;
    }
    // V80.5.2: Roof/Furniture use a full 3D scene; 2D-dependent tools retain split mode.
    setEditorMode(route.action==='roof' || route.action==='furnish' ? '3d' : singleViewportV65 && route.view==='split' ? '2d' : route.view);
    if (route.tool) setTool(route.tool);
    if (route.action==='roof') {
      setActiveEditorPanel('roof');
    } else if (route.action==='furnish') {
      setActiveEditorPanel('furnishings');
    } else {
      closeEditorPanel();
    }
    if(route.action==='materials'||route.action==='select') {
      setShowRightDock(true);
      setPropertyTab(route.action==='materials'?'selection':'geometry');
    } else {
      setShowRightDock(false);
    }
    // These native controls remain the sole owners of site and porch edits.
    if(route.action==='porch')window.dispatchEvent(new Event('techuvo:v80:open-porch'));
    if(route.action==='landscape')window.dispatchEvent(new Event('techuvo:v80:open-site'));
  }

  // TECHUVO_DEMO_STARTUP_V54
  useEffect(()=>{
    if(!launchDemoV54)return;
    setEditorMode("3d");
    if(!exploreMode)toggleExplore();
    onDemoEnteredV54();
  },[
    launchDemoV54,
    exploreMode,
    toggleExplore,
    setEditorMode,
    onDemoEnteredV54
  ]);

  function exportPlan() {
              const blob = new Blob(
                [JSON.stringify(plan, null, 2)],
                { type: "application/json" }
              );

              const url = URL.createObjectURL(blob);
              const anchor = document.createElement("a");

              anchor.href = url;
              anchor.download = "residential-plan.json";
              anchor.click();

              URL.revokeObjectURL(url);
              }

  return (
    <div data-mobile-tools-v52={mobileToolsV52?"true":"false"} data-user-tool-v8052={userToolV80Active ?? ""} data-v806-panel-hidden={userToolPanelHiddenV806 ? "true" : "false"} className={`architect-app techuvo-blender-layout ${exploreMode ? "explore-active" : ""} ${userModeV80 ? "user-mode-v80" : ""}`}>
      <div className="ta-blender-titlebar" aria-label="Techuvo Architect workspace">
        <div className="ta-blender-windowdots" aria-hidden="true"><i/><i/><i/></div>
        <span className="ta-blender-windowtitle">{plan.name} — Techuvo Architect</span>
      </div>
      <header className="architect-header">
        <div className="brand-area">
          <button
            className="icon-button back-button"
            aria-label="Back"
            onClick={() => window.history.back()}
          >
            <ArrowLeft size={19} />
          </button>

          <div className="brand-mark">A</div>

          <div className="project-identity">
            <strong>ARCHITECT STUDIO</strong>
            <span>{plan.name}</span>
          </div>
        </div>

        <nav className="ta-blender-menubar" aria-label="Application menus">
          <details className="ta-blender-menu"><summary>File</summary>
            <div className="ta-blender-menu-items">
              <button type="button" onClick={onNewConcept}>New concept…</button>
              <button type="button" onClick={event=>{
                event.currentTarget.closest("details")
                  ?.removeAttribute("open");
                setPriceEstimatorOpenV66(true);
              }}>Price Estimator</button>

              <button type="button" onClick={exportPlan}>Export JSON…</button>
              <button type="button" onClick={() => setPrintPlanOpenV78(true)}>Print / Save Floor Plans…</button>
            </div>
          </details>
          <details className="ta-blender-menu"><summary>Edit</summary>
            <div className="ta-blender-menu-items">
              <button type="button" disabled={!canUndo} onClick={undo}>Undo</button>
              <button type="button" disabled={!canRedo} onClick={redo}>Redo</button>
            </div>
          </details>
          <details className="ta-blender-menu"><summary>View</summary>
            <div className="ta-blender-menu-items">
              {modes.filter(mode => !singleViewportV65 || mode !== "split").map(mode => <button key={mode} type="button" onClick={() => {
                if (exploreMode) toggleExplore();
                setEditorMode(mode);
              }}>{mode === "2d" ? "Floor plan" : mode === "3d" ? "3D viewport" : "Split view"}</button>)}
            </div>
          </details>
          <details className="ta-blender-menu"><summary>Render</summary>
            <div className="ta-blender-menu-items">
              <button type="button" onClick={() => { if (exploreMode) toggleExplore(); closeEditorPanel(); setEditorMode("3d"); }}>Preview 3D model</button>
            </div>
          </details>
          <details className="ta-blender-menu"><summary>Window</summary>
            <div className="ta-blender-menu-items">
              <button type="button" onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else void document.documentElement.requestFullscreen();
              }}>Toggle fullscreen</button>
            </div>
          </details>
          <details className="ta-blender-menu"><summary>Help</summary>
            <div className="ta-blender-menu-items">
              <button type="button" onClick={event=>{event.currentTarget.closest("details")?.removeAttribute("open");setWelcomeV8021(true);}}>Getting started</button>
              <button type="button" onClick={enterUserModeV80}>Open User Mode</button>
              <button type="button" onClick={enterGuideModeV802}>Open guided walkthroughs</button>
            </div>
          </details>
        </nav>

        <div className="header-center">
          <span className="project-indicator" />
          <span>{plan.name}</span>
        </div>

        <nav className="header-experience ta-blender-workspaces" aria-label="Workspaces">
          <button type="button" className={userModeV80 ? "active" : ""}
            aria-pressed={userModeV80}
            title="User: simple guided access to existing design tools"
            onClick={enterUserModeV80}>User</button>
          <button type="button" className={!userModeV80 && !exploreMode && editorMode !== "3d" && !activeEditorPanel ? "active" : ""}
            aria-pressed={!userModeV80 && !exploreMode && editorMode !== "3d" && !activeEditorPanel}
            title="Layout: edit your 2D and 3D architecture"
            onClick={() => { setGuideModeV802(false); setUserModeV80(false); if (exploreMode) toggleExplore(); closeEditorPanel(); setEditorMode(singleViewportV65 ? "2d" : "split"); }}>Layout</button>
          <button type="button" className={!userModeV80 && !exploreMode && editorMode === "3d" && !activeEditorPanel ? "active" : ""}
            aria-pressed={!userModeV80 && !exploreMode && editorMode === "3d" && !activeEditorPanel}
            title="Modeling: inspect and edit the 3D design"
            onClick={() => { setGuideModeV802(false); setUserModeV80(false); if (exploreMode) toggleExplore(); closeEditorPanel(); setEditorMode("3d"); }}>Modeling</button>
          <button type="button" className={!userModeV80 && !exploreMode && activeEditorPanel === "furnishings" ? "active" : ""}
            aria-pressed={!userModeV80 && !exploreMode && activeEditorPanel === "furnishings"}
            title="Furnish: browse and place interior assets"
            onClick={() => { setGuideModeV802(false); setUserModeV80(false); if (exploreMode) toggleExplore(); setActiveEditorPanel("furnishings"); if (editorMode === "2d") setEditorMode("3d"); }}>Furnish</button>
          <button type="button" className={!userModeV80 && !exploreMode && activeEditorPanel === "roof" ? "active" : ""}
            aria-pressed={!userModeV80 && !exploreMode && activeEditorPanel === "roof"}
            title="Roof: modify roof geometry and material"
            onClick={() => { setGuideModeV802(false); setUserModeV80(false); if (exploreMode) toggleExplore(); setActiveEditorPanel("roof"); if (editorMode === "2d") setEditorMode("split"); }}>Roof</button>

          <button type="button"
            className={!userModeV80 && !exploreMode && activeEditorPanel === "landscape" ? "active" : ""}
            aria-pressed={!userModeV80 && !exploreMode && activeEditorPanel === "landscape"}
            title="Landscape: edit scenery, terrain and exterior features"
            onClick={() => {
              setGuideModeV802(false);
              setUserModeV80(false);
              if (exploreMode) toggleExplore();
              setLandscapeSectionV44F("landscape");
              setActiveEditorPanel("landscape");
              setEditorMode("3d");
            }}>Landscape</button>
          <button type="button" className={guideModeV802 ? "active" : ""}
            aria-pressed={guideModeV802}
            title="Guide: interactive design walkthroughs"
            onClick={enterGuideModeV802}>Guide</button>
          <button type="button" className={exploreMode ? "active" : ""}
            aria-pressed={exploreMode}
            title="Explore: walk through your building"
            onClick={() => { setGuideModeV802(false); setUserModeV80(false); if (!exploreMode) toggleExplore(); }}>Explore</button>
        </nav>
        <div className="header-actions">
          <TechuvoMasterCatalog onDemoLoaded={()=>{
            setGuideModeV802(false);
            setUserModeV80(false);
            setEditorMode("3d");
            if(!exploreMode)toggleExplore();
          }} />
          
          
          
          <details className="techuvo-mobile-menu-v52 techuvo-mobile-projects-v55">
            <summary>Projects</summary>

            <div className="techuvo-mobile-menu-content-v52">

              <button onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                window.dispatchEvent(
                  new Event("techuvo:master-projects-v57")
                );
              }}>Browse original buildings</button>

              <button onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                onNewConcept();
              }}>Generate a new design</button>

              {(["residential","agricultural","luxury"] as const).map(id=>
                <button key={id} onClick={event=>{
                  event.currentTarget.closest("details")?.removeAttribute("open");
                  onCategoryChange(id);
                  setEditorMode("3d");
                }}>
                  {id.charAt(0).toUpperCase()+id.slice(1)} workspace
                </button>
              )}

            </div>
          </details>

          <details className="techuvo-mobile-menu-v52">
            <summary>Menu ☰</summary>
            <div className="techuvo-mobile-menu-content-v52">
              <button onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                void toggleFullscreenV53();
              }}>
                {fullscreenV53?"Exit fullscreen":"Enter fullscreen"}
              </button>

              <button onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                window.dispatchEvent(
                  new Event("techuvo:master-projects-v57")
                );
              }}>Projects / Browse buildings</button>
              <button type="button" onClick={event=>{event.currentTarget.closest("details")?.removeAttribute("open");setWelcomeV8021(true);}}>Getting started</button>
              <button type="button" onClick={event=>{
                event.currentTarget.closest("details")
                  ?.removeAttribute("open");
                setPriceEstimatorOpenV66(true);
              }}>Price Estimator</button>


              <button type="button" onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                setSceneMenuV60("scene");
              }}>Scene</button>

              <button type="button" onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                setSceneMenuV60("lighting");
              }}>Lighting</button>

              {exploreMode && <>
                {([
                  ["advanced","Advanced editing"],
                  ["xray","Construction X-ray"],
                  ["graphics","Graphics quality"]
                ] as const).map(([mode,label])=>
                  <button type="button" key={mode}
                    onClick={event=>{
                      event.currentTarget.closest("details")
                        ?.removeAttribute("open");

                      window.dispatchEvent(
                        new CustomEvent(
                          "techuvo:open-overlay-v62",
                          {detail:{mode}}
                        )
                      );
                    }}
                  >{label}</button>
                )}
              </>}

              <button onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                setMobileToolsV52(false);
                closeEditorPanel();
                if(!exploreMode)toggleExplore();
              }}>Walk + Edit</button>

              <button onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                if(exploreMode)toggleExplore();
                closeEditorPanel();
                setEditorMode("3d");
              }}>3D model</button>

              <button onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                if(exploreMode)toggleExplore();
                closeEditorPanel();
                setTool("select");setEditorMode("2d");
              }}>Floor plan</button>

              <button onClick={event=>{
                event.currentTarget.closest("details")?.removeAttribute("open");
                setMobileToolsV52(v=>!v);
              }}>{mobileToolsV52?"Hide design tools":"Show design tools"}</button>

              <button disabled={!canUndo} onClick={undo}>Undo</button>
              <button disabled={!canRedo} onClick={redo}>Redo</button>

              <button onClick={exportPlan}>Export project</button>

              <button onClick={()=>setPrintPlanOpenV78(true)}>
                Print plans
              </button>
            </div>
          </details>

          <span className="save-status">
            Local prototype
          </span>

          <button type="button" className="header-save" onClick={() => setPrintPlanOpenV78(true)} title="Print dimensioned vector floor plans or save as PDF">
            <Ruler size={16} /><span>Print Plans</span>
          </button>

          <button
            className="header-save"
            title="Export current project as JSON"
            onClick={exportPlan}
          >
            <Save size={16} />
            <span>Export JSON</span>
          </button>

          <button
            className="icon-button mobile-menu-trigger"
            aria-label="Open menu"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu size={21} />
          </button>
        </div>
      </header>

      {sceneMenuV60 && <SceneQuickControlsV60
        mode={sceneMenuV60}
        onMode={setSceneMenuV60}
        onClose={()=>setSceneMenuV60(null)}
      />}

      {compactV52 && mobileNoticeV52 && !welcomeV8021 && !demoLoadingV8021 &&
        <div className="techuvo-mobile-notice-v52" role="status">
          <button aria-label="Dismiss welcome"
            onClick={()=>setMobileNoticeV52(false)}>×</button>
          <strong>Explore Techuvo Architect</strong>
          <span>Rotate your phone for a wider view.</span>
          <small>Desktop recommended for advanced design.</small>
        </div>
      }

      <div
        className={
          "architect-body " +
          (toolPanelOpen && !exploreMode ? "tool-inspector-visible" : "")
        }
      >
        <main className="design-main">
          

          <div className="workspace-topbar">
            <details className="techuvo-category-menu">
              <summary><span>{category.charAt(0).toUpperCase() + category.slice(1)}</span><ChevronDown size={14}/></summary>
              <div className="techuvo-category-menu-content">
                {(["residential", "agricultural", "luxury"] as const).map((item) => (
                  <button type="button" key={item} className={category === item ? "active" : ""}
                    onClick={(event) => { onCategoryChange(item); event.currentTarget.closest("details")?.removeAttribute("open"); }}>
                    {item.charAt(0).toUpperCase() + item.slice(1)}
                  </button>
                ))}
                <div className="techuvo-category-divider" />
                <button type="button" onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); onNewConcept(); }}>
                  New concept from template
                </button>
              </div>
            </details>
            <div className="breadcrumb">
              PROJECT / {category.toUpperCase()} / LEVEL 01
            </div>

            <div className="workspace-view-actions">
              {!exploreMode && (
                <button
                  type="button"
                  className="floorplan-toggle"
                  onClick={() =>
                    setEditorMode(
      editorMode === "3d"
        ? (singleViewportV65 ? "2d" : "split")
        : "3d"
    )
                  }
                  aria-pressed={editorMode !== "3d"}
                >
                  <Grid2X2 size={16} />
                  <span>
                    {editorMode === "3d" ? "Show floor plan" : "Hide floor plan"}
                  </span>
                </button>
              )}
              {!exploreMode && (
                <div className="view-switcher">
              {modes.filter(mode => !singleViewportV65 || mode !== "split").map((mode) => (
                <button
                  key={mode}
                  className={
                    editorMode === mode ? "selected" : ""
                  }
                  onClick={() => setEditorMode(mode)}
                >
                  {mode.toUpperCase()}
                </button>
              ))}
            </div>
              )}
            </div>


            {!exploreMode && (
              <button
                type="button"
                title="Toggle Scene Collection and Properties"
                onClick={() => setShowRightDock(v => !v)}
                style={{
                  background: "#3c3c3c",
                  color: "#ddd",
                  border: "1px solid #555",
                  borderRadius: 2,
                  padding: "4px 7px",
                  fontSize: 11,
                }}
              >
                {showRightDock ? "Hide Panels" : "Show Panels"}
              </button>
            )}
            <div className="history-controls">
              <button
                title="Undo"
                onClick={undo}
                disabled={!canUndo}
              >
                <Undo2 size={17} />
              </button>
              <button
                title="Redo"
                onClick={redo}
                disabled={!canRedo}
              >
                <Redo2 size={17} />
              </button>
            </div>
          </div>

          <div
            className={
              "drawing-surface techuvo-coordinated-surface " +
              (activeEditorPanel ? "has-editor-panel" : "")
            }
          >
        {/* TECHUVO_UNIFIED_DOCK_V1 */}
        <div className="techuvo-unified-dock">
          <aside className="desktop-toolbar">
          <div className="toolbar-caption">DESIGN</div>

          {tools.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={
                "tool-button " + (activeTool === id ? "active" : "")
              }
              title={label}
              aria-label={label}
              aria-pressed={activeTool === id}
              data-tooltip={`${label} — ${id === "wall" ? "Draw building walls" : id === "staircase" ? "Place a staircase between floors" : id === "pan" ? "Drag to move the view" : "Architectural editing tool"}`}
              onClick={() => {
                setTool(id);
                closeEditorPanel();
              }}
            >
              <Icon size={21} strokeWidth={1.8} />
            </button>
          ))}

          <button
            type="button"
            className={
              "tool-button " +
              (activeEditorPanel === "furnishings" ? "active" : "")
            }
            title="Furnishings" data-tooltip="Furnishings — Browse and place furniture"
            aria-label="Furnishings"
            aria-pressed={activeEditorPanel === "furnishings"}
            onClick={() => {
              setActiveEditorPanel((current) =>
                current === "furnishings" ? null : "furnishings"
              );
              if (editorMode === "2d") setEditorMode("3d");
            }}
          >
            <Box size={21} />
          </button>

          <button type="button" className={"tool-button " + (activeEditorPanel === "roof" ? "active" : "")}
            title="Roof Designer" data-tooltip="Roof Designer — Edit roof geometry" aria-label="Roof Designer" aria-pressed={activeEditorPanel === "roof"}
            onClick={() => {setActiveEditorPanel(current=>current === "roof" ? null : "roof"); if (editorMode === "2d") setEditorMode("split");}}>
            <Home size={21} />
          </button>

          <div className="toolbar-divider" />

          <button
            className="tool-button"
            title="Layers" data-tooltip="Layers — Scene collection and building properties"
            onClick={() => setPropertiesOpen(true)}
          >
            <Layers3 size={21} />
          </button>

          <button
            className="tool-button"
            title="Project settings" data-tooltip="Project settings — Edit design properties"
            onClick={() => setPropertiesOpen(true)}
          >
            <Settings2 size={21} />
          </button>
        </aside>
          {!exploreMode && (
          <section
            id="techuvo-v806-advanced-tool-panel"
            className={
              "techuvo-tool-inspector " +
              (activeEditorPanel ? "is-open" : "is-closed")
            }
            aria-label="Selected design tool"
          >
            <div className="techuvo-tool-inspector-top">
              {userModeV80 && userToolV80Active && (
                <button type="button" className="techuvo-v8052-all-tools" onClick={returnToUserToolsV8052}
                  title="Return to simple design tools">← All tools</button>
              )}
              <span>
                {activeEditorPanel === "furnishings"
                  ? "FURNISHINGS"
                  : activeEditorPanel === "roof" ? "ROOF DESIGNER" : activeEditorPanel === "landscape" ? "LANDSCAPE" : "DESIGN TOOL"}
              </span>
              <button
                type="button"
                aria-label="Close tool panel"
                onClick={closeEditorPanel}
              >
                ×
              </button>
            </div>

            {activeEditorPanel === "roof" ? (
      <div className="techuvo-roof-workspace-v44a">
        <RoofDesigner />
      </div>
    ) : activeEditorPanel === "landscape" ? (
      <div className="techuvo-landscape-workspace-v44f">

        <div className="techuvo-landscape-tabs-v44f">
          <button type="button"
            aria-pressed={landscapeSectionV44F === "landscape"}
            onClick={()=>setLandscapeSectionV44F("landscape")}>
            Scene &amp; terrain
          </button>

          <button type="button"
            aria-pressed={landscapeSectionV44F === "porch"}
            onClick={()=>setLandscapeSectionV44F("porch")}>
            Exterior surfaces
          </button>
        </div>

        {!userModeV80 && (
          landscapeSectionV44F === "landscape"
            ? <div id="techuvo-v8052-site-slot" />
            : <div id="techuvo-v8052-porch-slot" />
        )}

      </div>
    ) : activeEditorPanel === "furnishings" ? (
              <div className="techuvo-furnishings-content">
                <FurnitureCatalog />
                <DownloadedObjectsCatalog />
                <ObjectInspector />
              </div>
            ) : (
            <div className="techuvo-tool-inspector-body">
              <div className="techuvo-tool-inspector-icon">
                {(() => {
                  const tool = tools.find((item) => item.id === activeTool);
                  const Icon = tool?.icon ?? MousePointer2;
                  return <Icon size={22} />;
                })()}
              </div>

              <h3>
                {tools.find((item) => item.id === activeTool)?.label}
              </h3>

              <p>
                {{
                  select: "Click an existing wall to select it and inspect its properties.",
                  wall: "Click a starting point, then an ending point to draw a wall.",
                  floor: "Click the footprint corners to draw a floor slab, then finish the floor.",
                  door: "Click an existing wall to add a doorway.",
                  window: "Click an existing wall to add a window.",
                  pan: "Drag or use two-finger scrolling to move around the blueprint.",
                  measure: "Inspect dimensions and distances in your floor plan.",
                    staircase: "Click the floor plan to place a staircase connecting two building levels.",
                }[activeTool]}
              </p>

              <div className="techuvo-tool-inspector-divider" />

              <span className="techuvo-tool-inspector-label">
                WORKSPACE
              </span>

              <button
                type="button"
                className="techuvo-tool-inspector-action"
                onClick={() => {
                  setEditorMode("split");
                  closeEditorPanel();
                }}
              >
                <Grid2X2 size={16} />
                Open floor plan
              </button>

              <div className="techuvo-tool-inspector-tip">
                Blueprint edits automatically update the 3D model.
              </div>
            </div>
            )}
          </section>
        )}
          {!exploreMode && (
            <aside id="techuvo-v806-tool-panel" className="techuvo-v8052-focus-panel" data-visible-v8052={userModeV80 && !!userToolV80Active && !['roof','furnish','walk'].includes(userToolV80Active) ? 'true' : 'false'} aria-label="Focused home design tools">
              <div className="techuvo-v8052-focus-heading">
                <strong>{userToolV80Active ? userToolV80(userToolV80Active).label : "Design tools"}</strong>
                <button type="button" onClick={returnToUserToolsV8052} title="Choose another design tool">← All tools</button>
              </div>
              <div className="techuvo-v8052-focus-intro">{userToolV80Active ? userToolV80(userToolV80Active).instruction : "Select a tool to edit your home."}</div>
              <div className="techuvo-v8052-view-controls" role="group" aria-label="Working view">
                {(['2d','split','3d'] as const).filter(view => !singleViewportV65 || view !== 'split').map(view=>(
                  <button key={view} type="button" aria-pressed={editorMode===view} onClick={()=>setEditorMode(view)}>
                    {view==='2d'?'2D':view==='3d'?'3D':'Split'}
                  </button>
                ))}
              </div>
              {userToolV80Active==='materials' && <div className="techuvo-v8052-tip">Select a wall, window or finish in the model. The object inspector contains the available materials.</div>}
              {['rooms','walls','door','window','stairs'].includes(userToolV80Active??'') &&
                <div className="techuvo-v8052-tip">Use the floor plan to place and adjust elements. The 3D view updates from the same validated model.</div>}
              {(activeEditorPanel !== "landscape" || userModeV80) && <>
                <div id="techuvo-v8052-site-slot" className="techuvo-v8052-widget-slot" aria-label="Site settings" />
                <div id="techuvo-v8052-porch-slot" className="techuvo-v8052-widget-slot" aria-label="Porch settings" />
              </>}
            </aside>
          )}
        </div>

            {userModeV80 && userToolV80Active && !exploreMode &&
              <button
                type="button"
                className="techuvo-v806-panel-toggle"
                aria-label={userToolPanelHiddenV806 ? "Show selected design tool controls" : "Hide selected design tool controls"}
                aria-controls={userToolV80Active==='roof'||userToolV80Active==='furnish' ? 'techuvo-v806-advanced-tool-panel' : 'techuvo-v806-tool-panel'}
                aria-expanded={!userToolPanelHiddenV806}
                onClick={()=>setUserToolPanelHiddenV806(v=>!v)}
              >{userToolPanelHiddenV806 ? `Show ${userToolV80(userToolV80Active).label} controls` : 'Hide controls'}</button>}

            {!exploreMode && <div className="canvas-top-label">
              <Grid2X2 size={15} />
              <span>{editorMode === "2d" ? "TOP ORTHOGRAPHIC — FLOOR PLAN" : "ARCHITECTURAL VIEW"}</span>
            </div>}

            
            {/* TECHUVO_VIEWPORT_GRID_V1 */}
            <div
              key={exploreMode ? "explore" : editorMode}
              className={
                "architect-view techuvo-viewport-layout " +
                (exploreMode ? "mode-3d" : `mode-${editorMode}`)
              }
              style={editorMode === "split" && !exploreMode ? { "--techuvo-split": `minmax(0, ${planWidth}fr) 9px minmax(0, ${100 - planWidth}fr)` } as CSSProperties : undefined}
            >
              {!exploreMode &&
                (editorMode === "2d" || editorMode === "split") && (
                  <div className="techuvo-viewport-pane techuvo-viewport-pane--blueprint techuvo-slideout-workspace">
                    <div className="techuvo-slideout-plan-header">
                      <span>Floor plan</span>
                      <div className="techuvo-slideout-plan-tools">
                        {selectedArchitecture && <button type="button" title="Edit selected element in the right Properties panel" onClick={() => setPropertyTab("selection")}>Properties</button>}
                        <button type="button" onClick={() => window.dispatchEvent(new Event("techuvo:fit-plan"))} title="Fit drawing to viewport">Fit view</button>
                      </div>
                    </div>
                    <div className="techuvo-plan-live"><CadCanvas showBelow={showBelow} snapBelow={snapBelow} /></div>
                  </div>
                )}

              {!exploreMode && editorMode === "split" && (
                <div
                  className={"techuvo-resize-divider" + (resizing ? " is-dragging" : "")}
                  role="separator"
                  aria-label="Resize floor plan and 3D view"
                  aria-orientation="vertical"
                  aria-valuemin={25}
                  aria-valuemax={75}
                  aria-valuenow={Math.round(planWidth)}
                  tabIndex={0}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setResizing(true);
                    resizeSplit(event);
                  }}
                  onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) resizeSplit(event); }}
                  onPointerUp={(event) => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                    setResizing(false);
                    const rect = event.currentTarget.parentElement?.getBoundingClientRect();
                    if (rect) saveSplit(Math.min(75, Math.max(25, ((event.clientX - rect.left) / rect.width) * 100)));
                  }}
                  onPointerCancel={() => setResizing(false)}
                  onDoubleClick={() => { setPlanWidth(42); saveSplit(42); }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "Home") {
                      event.preventDefault();
                      const next = event.key === "Home" ? 42 : Math.min(75, Math.max(25, planWidth + (event.key === "ArrowRight" ? 2 : -2)));
                      setPlanWidth(next);
                      saveSplit(next);
                    }
                  }}
                  title="Drag to resize · Double-click to reset"
                ><span className="techuvo-resize-grip" /></div>
              )}

              {(exploreMode ||
                editorMode === "3d" ||
                editorMode === "split") && (
                  <div className="techuvo-viewport-pane techuvo-viewport-pane--model">
                    <Residential3D explore={exploreMode}
                      userToolFocusV8052={
                        userModeV80 ? userToolV80Active :
                        !exploreMode && activeEditorPanel === "landscape"
                          ? landscapeSectionV44F : null
                      }
                      directWallEditV804={userModeV80 && userToolV80Active==='walls'} />
                  </div>
                )}
            </div>

            {!exploreMode && <div className="canvas-scale">
              <span className="scale-line" />
              <span>1m reference</span>
            </div>}
            {guideModeV802 && !exploreMode && <GuideModeV802
              onClose={()=>setGuideModeV802(false)} onTool={chooseGuideToolV802} />}
            {userModeV80 && !exploreMode && !userToolV80Active && <UserModeV80
              active={userToolV80Active} onChoose={chooseUserToolV80}
              onAdvanced={leaveUserModeV80} onClose={leaveUserModeV80} />}
          </div>

          {!exploreMode && (
            <div className="ta-blender-timeline" role="toolbar" aria-label="Building level navigator">
              <span className="ta-blender-timeline-label"><Layers3 size={13}/> Building Levels</span>
              {hasBelowLevel && <div className="ta-v63-level-controls">
                <label><input type="checkbox" checked={showBelow} onChange={e=>setShowBelow(e.target.checked)}/> Show floor below</label>
                <label><input type="checkbox" checked={snapBelow} onChange={e=>setSnapBelow(e.target.checked)}/> Snap to below</label>
              </div>}
              <div className="ta-blender-level-track">
                {(plan.levels ?? []).map((level, i) => (
                  <button type="button" key={level.id}
                    className={plan.activeLevelId === level.id ? "current" : ""}
                    aria-pressed={plan.activeLevelId === level.id}
                    title={`Switch to ${level.name}`}
                    onClick={() => switchLevelInOutliner(level.id)}>
                    <span>{i + 1}</span><small>{level.name}</small>
                  </button>
                ))}
              </div>
              <button type="button" className="ta-blender-add-level" title="Add building level"
                onClick={createLevelInOutliner}>+ Add Level</button>
            </div>
          )}

          <div className="workspace-status">
            <span>
              <span className="status-dot" />
              READY
            </span>

            <span>{plan.walls.length} WALLS</span>
            {hasAnalyzableRooms && (
              <span
                role="status"
                aria-live="polite"
                style={{
                  color: validationErrors.length
                    ? "#B42318"
                    : validationWarnings.length
                      ? "#B54708"
                      : "#16803C",
                  fontWeight: 700,
                }}
              >
                {validationErrors.length
                  ? `${validationErrors.length} DESIGN ERRORS`
                  : validationWarnings.length
                    ? `${validationWarnings.length} WARNINGS`
                    : "DESIGN CHECKS PASSED"}
              </span>
            )}
            <span>METRIC (m)</span>
            <span>CONCEPT DESIGN</span>
          </div>
        </main>

        {addLevelOpen && <div className="ta-v63-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setAddLevelOpen(false);}}>
          <section className="ta-v63-modal" role="dialog" aria-modal="true" aria-label="Add building level">
            <header><h3>Add building level</h3><button type="button" aria-label="Close" onClick={()=>setAddLevelOpen(false)}>×</button></header>
            <p>Choose what to bring up from the floor below. Existing levels remain unchanged.</p>
            {([
              ["exterior","Copy exterior walls","Carry up the detected exterior footprint; redraw partitions upstairs."],
              ["all","Copy all walls","Duplicate walls and their openings. Interior floor finishes carry over."],
              ["blank","Blank level","Begin with no walls; use the locked floor-below reference."],
            ] as const).map(([value,title,description])=><label key={value} className="ta-v63-level-choice">
              <input type="radio" name="new-level-mode" value={value} checked={levelCreationMode===value}
                onChange={()=>{setLevelCreationMode(value);setLevelError("");}} />
              <span><strong>{title}</strong><small>{description}</small></span>
            </label>)}
            {!canCopyExterior && <p className="ta-v63-note">Exterior-only copying requires a detected closed footprint. Copy all walls or start blank if your layout is unfinished.</p>}
            <label className="ta-v63-checkbox"><input type="checkbox" checked={showBelow} onChange={e=>setShowBelow(e.target.checked)}/> Show the lower floor as a locked blueprint</label>
            <label className="ta-v63-checkbox"><input type="checkbox" checked={snapBelow} onChange={e=>setSnapBelow(e.target.checked)}/> Snap new walls to lower-level endpoints</label>
            {levelError && <p role="alert" className="ta-v63-error">{levelError}</p>}
            <footer><button type="button" onClick={()=>setAddLevelOpen(false)}>Cancel</button><button type="button" className="ta-v63-primary" onClick={confirmNewLevel}>Create level</button></footer>
          </section>
        </div>}

        {!exploreMode && showRightDock && (
        <aside className={`ta-blender-right-column ta-blender-tab-${propertyTab}`} aria-label="Scene and properties">
          <section className="ta-blender-outliner" aria-label="Scene Collection">
            <div className="ta-blender-outliner-bar">
              <span><Layers3 size={13}/> Scene Collection</span>
              <button type="button" title="Add building level" aria-label="Add building level"
                onClick={createLevelInOutliner}>+</button>
            </div>
            <div className="ta-blender-outliner-search">
              <input type="search" aria-label="Filter scene collection" placeholder="Search"
                value={outlinerQuery} onChange={event => setOutlinerQuery(event.target.value)}/>
            </div>
            <div className="ta-blender-outliner-tree">
              <button type="button" className="ta-blender-tree-root" title="Show or hide building floors"
                onClick={() => setOutlinerExpanded(v => !v)}>
                <span>{outlinerExpanded ? "▾" : "▸"}</span><Box size={13}/>
                <span>{plan.name}</span>
              </button>
              {outlinerExpanded && (plan.levels ?? []).filter(level =>
                !outlinerQuery || level.name.toLowerCase().includes(outlinerQuery.toLowerCase()) ||
                sceneRoomsV62({walls:level.id===plan.activeLevelId?plan.walls:level.walls,
                  spaces:level.id===plan.activeLevelId?plan.spaces:level.spaces})
                  .some(room=>room.name.toLowerCase().includes(outlinerQuery.toLowerCase()))
              ).map(level => (
                <div key={level.id} className="ta-blender-tree-level">
                  <button type="button" className={plan.activeLevelId === level.id ? "selected" : ""}
                    title={`Activate ${level.name}`}
                    onClick={() => switchLevelInOutliner(level.id)}>
                    <span className="ta-blender-tree-chevron">▸</span><Layers3 size={13}/>
                    <span>{level.name}</span>
                  </button>
                  {(level.staircases ?? []).filter(stair =>
                    !outlinerQuery || stair.name.toLowerCase().includes(outlinerQuery.toLowerCase())
                  ).map(stair => <div key={stair.id} className="ta-blender-tree-child"
                    title="Select staircases in the floor plan to edit them"><Footprints size={12}/>{stair.name}</div>)}
                  <RoomSceneOutlinerV62 levelId={level.id} query={outlinerQuery} />
                </div>
              ))}
              {(plan.sceneObjects ?? []).filter(object =>
                !outlinerQuery || object.assetId.toLowerCase().includes(outlinerQuery.toLowerCase())
              ).map(object => (
                <button type="button" key={object.id} className="ta-blender-furniture-entry"
                  title={`Select ${object.assetId.replace(/-/g, " ")}`}
                  aria-pressed={inspectorFurnitureId === object.id}
                  onClick={() => { selectFurnitureInOutliner(object.id); setPropertyTab("selection"); }}>
                  <Box size={12} /> {object.assetId.replace(/-/g, " ")}
                </button>
              ))}
              {!outlinerQuery && <div className="ta-blender-tree-footer">
                {plan.walls.length} walls · {plan.openings.length} openings
              </div>}
            </div>
          </section>
          <section className="ta-blender-props-shell" aria-label="Properties editor">
            <nav className="ta-blender-properties-tabs" aria-label="Property categories">
              {([
                { id: "project", label: "Scene", icon: Home },
                { id: "geometry", label: "Geometry", icon: Grid2X2 },
                { id: "selection", label: "Object", icon: MousePointer2 },
                { id: "checks", label: "Validation", icon: Settings2 },
              ] as const).map(({ id, label, icon: Icon }) => (
                <button type="button" key={id} title={label} data-tooltip={label}
                  className={propertyTab === id ? "active" : ""}
                  aria-pressed={propertyTab === id} aria-label={`${label} properties`}
                  onClick={() => setPropertyTab(id)}><Icon size={17}/></button>
              ))}
            </nav>
        <aside
          className={
            "properties-panel " +
            (propertiesOpen ? "mobile-visible" : "")
          }
        >
          <div className="properties-heading">
            <div>
              <span className="eyebrow">INSPECTOR</span>
              <h2>{propertyTab === "project" ? "Scene" : propertyTab === "geometry" ? "Geometry" : propertyTab === "selection" ? "Object" : "Validation"}</h2>
            </div>

            <button
              className="properties-close"
              aria-label="Close properties"
              onClick={() => setPropertiesOpen(false)}
            >
              <X size={19} />
            </button>
          </div>

          <div className="property-section" data-blender-section="project">
            <span className="property-label">PROJECT</span>
            <strong>{plan.name}</strong>
            <span className="property-muted">
              Residential design
            </span>
          </div>

          <div className="property-section" data-blender-section="geometry">
            <span className="property-label">
              GEOMETRY
            </span>

            <div className="property-row">
              <span>Walls</span>
              <strong>{plan.walls.length}</strong>
            </div>

            <div className="property-row">
              <span>Units</span>
              <strong>Meters</strong>
            </div>

            <div className="property-row">
              <span>Default wall height</span>
              <strong>2.70 m</strong>
            </div>

            <div className="property-row">
              <span>Default thickness</span>
              <strong>0.15 m</strong>
            </div>
          </div>


          <div className="inspector-tools">
            <div className="property-section" data-blender-section="selection">
              <span className="property-label">SELECTED ELEMENT</span>
              {constructionEditFeedbackV794 && <div role="alert" aria-live="polite"
                style={{background:'#fff1e6',color:'#693a20',border:'1px solid #d1a17e',padding:'10px',margin:'10px 0',fontSize:'12px',lineHeight:1.5}}>
                <strong>Construction edit rejected · {constructionEditFeedbackV794.code}</strong>
                <p style={{margin:'5px 0'}}>{constructionEditFeedbackV794.message}</p>
                <button type="button" onClick={clearConstructionEditFeedbackV794}
                  style={{background:'transparent',border:'none',textDecoration:'underline',cursor:'pointer',color:'inherit',padding:0}}>Dismiss</button>
              </div>}
              {wallEditFeedbackV793 && <div role="alert" aria-live="polite"
                style={{background:'#fff1e6',color:'#693a20',border:'1px solid #d1a17e',padding:'10px',margin:'10px 0',fontSize:'12px',lineHeight:1.5}}>
                <strong>Wall edit rejected · {wallEditFeedbackV793.code}</strong>
                <p style={{margin:'5px 0'}}>{wallEditFeedbackV793.message}</p>
                <button type="button" onClick={clearWallEditFeedbackV793}
                  style={{background:'transparent',border:'none',textDecoration:'underline',cursor:'pointer',color:'inherit',padding:0}}>Dismiss</button>
              </div>}
              {inspectorFurnitureId ? <ObjectInspector /> : inspectorFloorId ? <FloorProperties /> : inspectorOpeningId ? <OpeningProperties /> : inspectorWallId ? <WallProperties /> : <p className="property-muted">Select furniture, walls, floors, doors, or windows in the viewport to edit their properties.</p>}
              {inspectorWallId && <button type="button" className="ta-blender-delete-wall" onClick={deleteSelectedWall}>Delete wall</button>}
              {inspectorFloorId?.startsWith("manual-slab-") && <button type="button" className="ta-blender-delete-wall"
                onClick={()=>useArchitectStore.getState().deleteManualFloorV63(inspectorFloorId)}>Delete drawn floor</button>}
            </div>

            <div className="property-section" data-blender-section="rooms">
              <span className="property-label">ROOMS & AREAS</span>

              <div className="property-row">
                <span>Detected rooms</span>
                <strong>{detectedRooms.length}</strong>
              </div>
              <div className="property-row">
                <span>Drawn floor slabs</span>
                <strong>{(plan.spaces??[]).filter(s=>s.id.startsWith("manual-slab-")).length}</strong>
              </div>

              <div className="property-row">
                <span>Total area</span>
                <strong>
                  {detectedRooms.reduce((sum, room) => sum + room.area, 0).toFixed(1)} m²
                </strong>
              </div>

              <div className="property-row">
                <span>Square feet</span>
                <strong>
                  {(detectedRooms.reduce((sum, room) => sum + room.area, 0) * 10.7639).toFixed(0)} ft²
                </strong>
              </div>

              {sceneRoomsV62({walls:plan.walls,spaces:plan.spaces}).map(room => (
                <div className="property-row" key={room.id}>
                  <span>{room.name}</span>
                  <strong>{room.area.toFixed(1)} m²</strong>
                </div>
              ))}

              <p className="property-muted">
                Preliminary wall-line measurements. Not certified floor areas.
              </p>
            </div>

            {/* TECHUVO_LIVE_VALIDATION_PANEL_V1 */}
            <div className="property-section" data-blender-section="checks">
              <span className="property-label">
                DESIGN VALIDATION
              </span>

              <div className="property-row">
                <span>Rooms analyzed</span>
                <strong>{buildingValidation.roomCount}</strong>
              </div>

              <div className="property-row">
                <span>Errors</span>
                <strong style={{
                  color: validationErrors.length ? "#B42318" : "inherit"
                }}>
                  {validationErrors.length}
                </strong>
              </div>

              <div className="property-row">
                <span>Warnings</span>
                <strong style={{
                  color: validationWarnings.length ? "#B54708" : "inherit"
                }}>
                  {validationWarnings.length}
                </strong>
              </div>

              {!hasAnalyzableRooms ? (
                <p className="property-muted">
                  Add or generate defined rooms to begin
                  architectural connectivity checks.
                </p>
              ) : buildingValidation.issues.length === 0 ? (
                <p
                  className="property-muted"
                  style={{ color: "#16803C" }}
                >
                  No architectural validation issues detected.
                </p>
              ) : (
                <div
                  role="region"
                  aria-label="Architectural validation issues"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    marginTop: 12,
                    maxHeight: 260,
                    overflowY: "auto",
                  }}
                >
                  {buildingValidation.issues.map((issue, index) => (
                    <div
                      key={`${issue.code}-${issue.elementId ?? index}`}
                      style={{
                        borderLeft: `3px solid ${
                          issue.severity === "error"
                            ? "#B42318"
                            : "#B54708"
                        }`,
                        padding: "8px 10px",
                        background: "#F8F9FB",
                        fontSize: 12,
                        lineHeight: 1.5,
                      }}
                    >
                      <strong
                        style={{
                          display: "block",
                          marginBottom: 3,
                          color: issue.severity === "error"
                            ? "#B42318"
                            : "#B54708",
                        }}
                      >
                        {issue.severity.toUpperCase()}
                        {" · "}
                        {issue.code.replaceAll("_", " ")}
                      </strong>
                      <span>{issue.message}</span>
                    </div>
                  ))}
                </div>
              )}

              <p className="property-muted">
                Live concept-design checks. Not a building-code
                compliance or structural certification.
              </p>
            </div>

            <div className="property-section" data-blender-section="health">
              <span className="property-label">GEOMETRY HEALTH</span>
              <GeometryDiagnostics />
              <ConstructionConflictPanelV69 />
            </div>
          </div>

          <div className="inspector-note">
            <Layers3 size={18} />
            <p>
              Select an architectural element to
              inspect its dimensions and properties.
            </p>
          </div>
        </aside>
          </section>
        </aside>
        )}
      </div>

      <div className="mobile-history">
        <button onClick={undo} disabled={!canUndo}>
          <Undo2 size={17} /> Undo
        </button>
        <button onClick={redo} disabled={!canRedo}>
          <Redo2 size={17} /> Redo
        </button>
      </div>

      <nav className="mobile-tool-nav" aria-label="Drawing tools">
        {tools.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={activeTool === id ? "active" : ""}
            aria-pressed={activeTool === id}
            onClick={() => setTool(id)}
          >
            <Icon size={21} />
            <span>{label}</span>
          </button>
        ))}

        <button onClick={() => setPropertiesOpen(true)}>
          <Settings2 size={21} />
          <span>Details</span>
        </button>
      </nav>

      {mobileMenuOpen && (
        <div className="mobile-menu-overlay">
          <div className="mobile-menu-header">
            <strong>ARCHITECT STUDIO</strong>
            <button
              aria-label="Close menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X />
            </button>
          </div>

          <p>{plan.name}</p>

          <button
            onClick={() => {
              setPropertiesOpen(true);
              setMobileMenuOpen(false);
            }}
          >
            <Settings2 size={18} />
            Project properties
          </button>

          <button
            onClick={() => {
              setEditorMode("3d");
              setMobileMenuOpen(false);
            }}
          >
            <Box size={18} />
            3D workspace
          </button>
        </div>
      )}
      {demoLoadingV8021&&<div className="homewelcome-v8021-loading" role="status"><strong>Techuvo Architect</strong><span>Preparing your demo building…</span></div>}
      {welcomeV8021&&!demoLoadingV8021&&<HomeWelcomeV8021 onClose={dismissWelcomeV8021}
        onPlan={()=>{dismissWelcomeV8021();if(exploreMode)toggleExplore();setGuideModeV802(false);setUserModeV80(false);closeEditorPanel();setTool("select");setEditorMode("2d");}}
        onBrowse={()=>{dismissWelcomeV8021();window.dispatchEvent(new Event("techuvo:master-projects-v57"));}}
        onWalk={()=>{dismissWelcomeV8021();if(!exploreMode)toggleExplore();}}/>}
      {priceEstimatorOpenV66 && <PriceEstimatorV66
        key={plan.id}
        plan={plan}
        onClose={()=>setPriceEstimatorOpenV66(false)}
      />}
      {printPlanOpenV78 && <PrintPlanDialogV78 plan={plan} onClose={() => setPrintPlanOpenV78(false)} />}
    </div>
  );
}


// TECHUVO_UNIFIED_WORKSPACES_V2
type TechuvoDesignCategory =
  | "residential"
  | "agricultural"
  | "luxury";

export default function ArchitectWorkspace() {
  const [showPrebuilts, setShowPrebuilts] = useState(false);
  const [launchDemoV54,setLaunchDemoV54] = useState(false);
  const [demoLoadingV8021,setDemoLoadingV8021]=useState(false);
  const [designCategory, setDesignCategory] =
    useState<TechuvoDesignCategory>(() => {
      const value = localStorage.getItem("techuvo-architect-active-category-v1");
      return value === "agricultural" || value === "luxury" ? value : "residential";
    });

  useEffect(() => {
    // TECHUVO_GENERATED_HANDOFF_V1
    const handoffKey = "techuvo-generated-handoff-v1";
    const incomingId = sessionStorage.getItem(handoffKey);
    const currentPlan = useArchitectStore.getState().plan;

    if (incomingId && incomingId === currentPlan.id) {
      sessionStorage.removeItem(handoffKey);
      return;
    }

    const projects = readStoredProjects();
    const stored = projects[designCategory];

    // First-time visitors only. Existing projects and generated
    // handoffs always retain priority over the demo startup.
    const existingProjectV54 = Object.values(projects).some(
      value=>isWorkspacePlan(value)
    );

    const emptyPlanV54 =
      currentPlan.name === "Untitled Residence" &&
      currentPlan.walls.length === 0 &&
      currentPlan.openings.length === 0 &&
      !(currentPlan.spaces?.length) &&
      !(currentPlan.sceneObjects?.length) &&
      !(currentPlan.levels?.some(level=>
        level.walls.length ||
        level.openings.length ||
        level.spaces?.length ||
        level.staircases?.length
      ));

    // TECHUVO_ORIGINAL_DEMO_V58
    if(
      !incomingId &&
      !existingProjectV54 &&
      emptyPlanV54 &&
      !localStorage.getItem("techuvo-demo-started-v54")
    ) {
      const controller = new AbortController();

      async function loadOriginalDemoV58(){

        try{
          let demo:ReturnType<typeof createConstructedTemplate>;

          try{
            const response=await fetch(
              import.meta.env.BASE_URL +
              "templates/farm_barndominium_deluxe.json",
              {signal:controller.signal}
            );

            if(!response.ok){
              throw new Error("Template HTTP "+response.status);
            }

            const candidate:unknown=await response.json();

            if(!isWorkspacePlan(candidate) ||
               !candidate.levels?.length ||
               !candidate.levels.some(
                 level=>level.id===candidate.activeLevelId
               )){
              throw new Error("Invalid original demo plan");
            }

            demo=candidate;

          }catch(error){

            if(controller.signal.aborted)return;

            console.warn(
              "[Techuvo V58] Using constructed demo fallback",
              error
            );

            demo=createConstructedTemplate("agricultural");

            const issues=validateConstructedPlan(demo);

            if(issues.length)
              throw new Error(issues.join("; "));
          }

          // Never overwrite a project edited while loading.
          if(controller.signal.aborted ||
             useArchitectStore.getState().plan!==currentPlan){
            return;
          }

          demo=withOutdoorDemoSceneV60(demo);

          const nextProjects=readStoredProjects();

          nextProjects[designCategory]=currentPlan;
          nextProjects.agricultural=demo;

          localStorage.setItem(
            TECHUVO_PROJECT_KEY,
            JSON.stringify(nextProjects)
          );

          localStorage.setItem(
            TECHUVO_ACTIVE_KEY,
            "agricultural"
          );

          sessionStorage.setItem(
            "techuvo:demo-walk-edit-v58","1"
          );

          useArchitectStore.setState({
            plan:demo,
            past:[],
            future:[],
            selectedWallId:null,
            selectedOpeningId:null,
            selectedSpaceId:null,
            selectedObjectId:null,
            activeTool:"select",
            editorMode:"3d"
          });

          localStorage.setItem(
            "techuvo-demo-started-v54","1"
          );

          setDesignCategory("agricultural");
          setLaunchDemoV54(true);

        }catch(error){
          console.error(
            "[Techuvo V58] Demo startup failed",
            error
          );
        }
      }

      setDemoLoadingV8021(true);
      void loadOriginalDemoV58().finally(()=>{if(!controller.signal.aborted)setDemoLoadingV8021(false);});

      return ()=>controller.abort();
    }


    if (isWorkspacePlan(stored)) {
      useArchitectStore.setState({
        plan: stored,
        past: [],
        future: [],
        selectedWallId: null,
        selectedOpeningId: null,
        selectedObjectId: null,
      });
    }

    // Restore only once; switching is handled separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <ArchitectWorkspaceEditor
        category={designCategory}
        onCategoryChange={(id) => {
          if (id !== designCategory && switchCategoryTemplate(id)) setDesignCategory(id);
        }}
        onNewConcept={() => setShowPrebuilts(true)}
        demoLoadingV8021={demoLoadingV8021}
        launchDemoV54={launchDemoV54}
        onDemoEnteredV54={()=>setLaunchDemoV54(false)}
      />
      {showPrebuilts && <PrebuiltDesignGallery
        onClose={() => setShowPrebuilts(false)}
        onCreate={(choice: PrebuiltChoice) => {
          const current = useArchitectStore.getState().plan;
          try {
            const next = choice.kind === "two-story-estate"
                ? createConstructedTemplate("luxury")
                : choice.kind === "agricultural"
              ? createConstructedTemplate("agricultural")
              : choice.kind === "compact"
                ? createPlanFromLayout("compact")
                : choice.kind === "spacious-luxury"
                  ? generateLuxuryResidentialHouse({ tier: "deluxe", bedrooms: 4, bathrooms: 3, seed: choice.seed })
                  : choice.kind === "curated-residence"
                ? generateCuratedResidence({ tier: "deluxe", bedrooms: 4, bathrooms: 3, seed: choice.seed })
                : choice.kind === "optimized-luxury"
                ? (() => {
                    if (!((choice.bedrooms === 4 && choice.bathrooms === 3) || (choice.bedrooms === 5 && choice.bathrooms === 4))) {
                      throw new Error("Experimental optimization supports only 4BR/3BA or 5BR/4BA.");
                    }
                    return generateOptimizedHouse({
                      tier: "deluxe",
                      bedrooms: choice.bedrooms,
                      bathrooms: choice.bathrooms,
                      seed: choice.seed,
                    });
                  })()
                : generateProceduralHouse({
                    tier: choice.kind === "luxury" ? "deluxe" : "premium",
                    bedrooms: choice.bedrooms,
                    bathrooms: choice.bathrooms,
                    seed: choice.seed,
                  });
            const issues = validateConstructedPlan(next);
            if (issues.length) throw new Error(issues.join("\n"));
            const nextCategory: TechuvoDesignCategory = choice.kind === "agricultural"
              ? "agricultural" : (choice.kind === "two-story-estate" || choice.kind === "luxury" || choice.kind === "optimized-luxury" || choice.kind === "curated-residence" || choice.kind === "spacious-luxury") ? "luxury" : "residential";
            const projects = readStoredProjects();
            projects[designCategory] = current;
            projects[nextCategory] = next;
            // Do not replace the active project until backup and persistence succeed.
            downloadWorkspaceBackup(current);
            localStorage.setItem(TECHUVO_PROJECT_KEY, JSON.stringify(projects));
            localStorage.setItem(TECHUVO_ACTIVE_KEY, nextCategory);
            useArchitectStore.setState({
              plan: next, past: [], future: [],
              selectedWallId: null, selectedOpeningId: null,
              selectedObjectId: null, selectedSpaceId: null,
              activeTool: "select",
              editorMode: window.matchMedia(
                "(pointer:coarse)"
              ).matches ? "3d" : "split",
            });
            setDesignCategory(nextCategory);
            setShowPrebuilts(false);

            if(window.matchMedia("(pointer:coarse)").matches) {
              setLaunchDemoV54(true);
            }

          } catch (error) {
            window.alert("Could not generate design: " + String(error));
          }
        }}
      />}
    </>
  );
}


// TECHUVO_PERSISTENT_WORKSPACES_V1
type PersistentCategory =
  | "residential"
  | "agricultural"
  | "luxury";

const TECHUVO_PROJECT_KEY = "techuvo-architect-projects-v1";
const TECHUVO_ACTIVE_KEY = "techuvo-architect-active-category-v1";

function readStoredProjects(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(TECHUVO_PROJECT_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

function isWorkspacePlan(value: unknown): value is ReturnType<typeof createConstructedTemplate> {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return typeof p.id === "string" && typeof p.name === "string" &&
    p.units === "meters" && Array.isArray(p.walls) && Array.isArray(p.openings);
}

function downloadWorkspaceBackup(plan: ReturnType<typeof createConstructedTemplate>) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(plan, null, 2)], {type:"application/json"}));
  const a = document.createElement("a");
  a.href = url; a.download = `techuvo-${plan.id}-backup.json`;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function switchCategoryTemplate(category: PersistentCategory): boolean {
  const currentCategory = localStorage.getItem(TECHUVO_ACTIVE_KEY) || "residential";
  if (category === currentCategory) return true;
  // Snapshot before switching and persist synchronously to avoid debounce races.
  const current = useArchitectStore.getState().plan;
  const projects = readStoredProjects();
  projects[currentCategory] = current;
  let next = projects[category];
  if (!isWorkspacePlan(next)) {
    try { next = createConstructedTemplate(category); }
    catch (error) { window.alert("Could not create template: " + String(error)); return false; }
  }
  if (!isWorkspacePlan(next)) return false;
  projects[category] = next;
  try { localStorage.setItem(TECHUVO_PROJECT_KEY, JSON.stringify(projects)); }
  catch (error) { window.alert("Could not save your existing project. Switch cancelled: " + String(error)); return false; }
  localStorage.setItem(TECHUVO_ACTIVE_KEY, category);
  useArchitectStore.setState({plan:next, past:[],future:[],selectedWallId:null,selectedOpeningId:null,selectedObjectId:null,editorMode:"split",activeTool:"select"});
  return true;
}

// TECHUVO_PERSISTENT_WORKSPACES_AUTOSAVE_V1
let techuvoSaveTimer: ReturnType<typeof setTimeout> | null = null;

useArchitectStore.subscribe((state, previousState) => {
  if (state.plan === previousState.plan ||
      state.plan !== useArchitectStore.getState().plan) return;

  if (techuvoSaveTimer) clearTimeout(techuvoSaveTimer);
  const category = (localStorage.getItem(TECHUVO_ACTIVE_KEY) || "residential") as PersistentCategory;
  techuvoSaveTimer = setTimeout(() => {
    // Never save a superseded pre-normalization plan or write a previous
    // category's pending edit into the newly selected category.
    if ((localStorage.getItem(TECHUVO_ACTIVE_KEY) || "residential") !== category) return;
    const snapshot = useArchitectStore.getState().plan;
    const projects = readStoredProjects();
    projects[category] = snapshot;
    try { localStorage.setItem(TECHUVO_PROJECT_KEY, JSON.stringify(projects)); }
    catch (error) { console.warn("Workspace autosave failed", error); }
  }, 500);
});
