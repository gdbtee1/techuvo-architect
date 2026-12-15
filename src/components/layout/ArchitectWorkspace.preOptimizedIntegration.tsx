import "./TechuvoIPadFoundation.css";
import RoofDesigner from "../editor/RoofDesigner";
import PrebuiltDesignGallery, { type PrebuiltChoice } from "../generation/PrebuiltDesignGallery";
import { createPlanFromLayout } from "../../data/starterLayouts";
import { generateProceduralHouse } from "../../engine/generation/proceduralHouseGenerator";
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
import ObjectInspector from "../inspector/ObjectInspector";
import FurnitureCatalog from "../catalog/FurnitureCatalog";
import DownloadedObjectsCatalog from "../catalog/DownloadedObjectsCatalog";
import { useCadKeyboard } from "../../hooks/useCadKeyboard";
import Residential3D from "../viewport/Residential3D";
import CadCanvas from "../editor/CadCanvas";
import WallProperties from "../editor/WallProperties";
import OpeningProperties from "../inspector/OpeningProperties";
import FloorProperties from "../inspector/FloorProperties";
import GeometryDiagnostics from "../editor/GeometryDiagnostics";
import { detectPlanarRooms } from "../../engine/geometry/planarRooms";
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
} from "../../types/architecture";

const tools: {
  id: EditorTool;
  label: string;
  icon: typeof MousePointer2;
}[] = [
  { id: "select", label: "Select", icon: MousePointer2 },
  { id: "wall", label: "Draw wall", icon: SquarePen },
  // TECHUVO_STAIRCASE_TOOLBAR_V1
  { id: "staircase", label: "Staircase", icon: Footprints },
  { id: "door", label: "Place door", icon: DoorOpen },
  { id: "window", label: "Place window", icon: PanelsTopLeft },
  { id: "pan", label: "Move canvas", icon: Move },
  { id: "measure", label: "Measure", icon: Ruler },
];

function ArchitectWorkspaceEditor({ category, onCategoryChange, onNewConcept }: {
  category: TechuvoDesignCategory;
  onCategoryChange: (category: TechuvoDesignCategory) => void;
  onNewConcept: () => void;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  /* TECHUVO_PROPERTIES_DRAWER_V3 */
  const [propertiesOpen, setPropertiesOpen] =
    useState(false);

  const inspectorWallId = useArchitectStore(
    (state) => state.selectedWallId
  );
  const inspectorOpeningId = useArchitectStore((state) => state.selectedOpeningId);
  const clearSelection = useArchitectStore((state) => state.clearSelection);
  const deleteSelectedWall = useArchitectStore((state) => state.deleteSelectedWall);
  const inspectorFloorId = useArchitectStore((state) => state.selectedSpaceId);
  const selectedArchitecture = Boolean(inspectorWallId || inspectorOpeningId || inspectorFloorId);
  const [inspectorVisible, setInspectorVisible] = useState(true);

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
    useState<"tool" | "furnishings" | "roof" | null>(null);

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
  const editorMode = useArchitectStore((s) => s.editorMode);
  const setEditorMode = useArchitectStore(
    (s) => s.setEditorMode
  );

  useEffect(() => {
    const isMobile = window.matchMedia("(max-width: 700px)").matches;

    if (isMobile) {
      setEditorMode("2d");
    }
  }, [setEditorMode]);

  const modes: EditorMode[] = ["2d", "3d", "split"];
  const [exploreMode, setExploreMode] = useState(false);

  // Keep the right viewport unobstructed. The contextual inspector lives on the left.
  useEffect(() => {
    if (selectedArchitecture && !exploreMode) {
      setPropertiesOpen(false);
      setInspectorVisible(true);
      if (editorMode === "3d") setEditorMode("split");
    }
  }, [inspectorWallId, inspectorOpeningId, inspectorFloorId, exploreMode]);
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

  return (
    <div className={`architect-app ${exploreMode ? "explore-active" : ""}`}>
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

        <div className="header-center">
          <span className="project-indicator" />
          <span>{plan.name}</span>
        </div>

        <div className="header-experience">
          <div
                className="experience-switch"
                role="group"
                aria-label="Workspace experience"
              >
                <button
                  type="button"
                  className={!exploreMode ? "active" : ""}
                  onClick={() => {
                    if (exploreMode) toggleExplore();
                  }}
                  aria-pressed={!exploreMode}
                >
                  Design
                </button>
                <button
                  type="button"
                  className={exploreMode ? "active" : ""}
                  onClick={() => {
                    if (!exploreMode) toggleExplore();
                  }}
                  aria-pressed={exploreMode}
                >
                  Explore
                </button>
              </div>
        </div>

        <div className="header-actions">
          <span className="save-status">
            Local prototype
          </span>

          <button
            className="header-save"
            onClick={() => {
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
            }}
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
                    setEditorMode(editorMode === "3d" ? "split" : "3d")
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
              {modes.map((mode) => (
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
              onClick={() => {
                if (activeTool === id && activeEditorPanel === "tool") {
                  closeEditorPanel();
                } else {
                  setTool(id);
                  setActiveEditorPanel("tool");
                }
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
            title="Furnishings"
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
            title="Roof Designer" aria-label="Roof Designer" aria-pressed={activeEditorPanel === "roof"}
            onClick={() => {setActiveEditorPanel(current=>current === "roof" ? null : "roof"); if (editorMode === "2d") setEditorMode("split");}}>
            <Home size={21} />
          </button>

          <div className="toolbar-divider" />

          <button
            className="tool-button"
            title="Layers"
            onClick={() => setPropertiesOpen(true)}
          >
            <Layers3 size={21} />
          </button>

          <button
            className="tool-button"
            title="Project settings"
            onClick={() => setPropertiesOpen(true)}
          >
            <Settings2 size={21} />
          </button>
        </aside>
          {!exploreMode && (
          <section
            className={
              "techuvo-tool-inspector " +
              (activeEditorPanel ? "is-open" : "is-closed")
            }
            aria-label="Selected design tool"
          >
            <div className="techuvo-tool-inspector-top">
              <span>
                {activeEditorPanel === "furnishings"
                  ? "FURNISHINGS"
                  : activeEditorPanel === "roof" ? "ROOF DESIGNER" : "DESIGN TOOL"}
              </span>
              <button
                type="button"
                aria-label="Close tool panel"
                onClick={closeEditorPanel}
              >
                ×
              </button>
            </div>

            {activeEditorPanel === "roof" ? <RoofDesigner /> : activeEditorPanel === "furnishings" ? (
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
        </div>

            {!exploreMode && <div className="canvas-top-label">
              <Grid2X2 size={15} />
              <span>LEVEL 01 — FLOOR PLAN</span>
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
                        {selectedArchitecture && !inspectorVisible && <button type="button" onClick={() => setInspectorVisible(true)}>Properties</button>}
                        <button type="button" onClick={() => window.dispatchEvent(new Event("techuvo:fit-plan"))} title="Fit drawing to viewport">Fit view</button>
                      </div>
                    </div>
                    <div className="techuvo-plan-live"><CadCanvas /></div>
                    {selectedArchitecture && inspectorVisible && (
                      <aside className="techuvo-slideout-inspector" aria-label="Selected element properties">
                        <div className="techuvo-slideout-heading">
                          <div>
                            <span>SELECTED ELEMENT</span>
                            <h2>{inspectorFloorId ? "Floor" : inspectorOpeningId ? "Door / window" : "Wall"}</h2>
                          </div>
                          <button type="button" onClick={clearSelection} aria-label="Close properties"><X size={18}/></button>
                        </div>
                        <div className="techuvo-slideout-content">
                          {inspectorFloorId ? <FloorProperties /> : inspectorOpeningId ? <OpeningProperties /> : <WallProperties />}
                          {inspectorWallId && <button type="button" className="techuvo-slideout-delete" onClick={deleteSelectedWall}>Delete wall</button>}
                        </div>
                      </aside>
                    )}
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
                    <Residential3D explore={exploreMode} />
                  </div>
                )}
            </div>

            {!exploreMode && <div className="canvas-scale">
              <span className="scale-line" />
              <span>1m reference</span>
            </div>}
          </div>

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

        <aside
          className={
            "properties-panel " +
            (propertiesOpen ? "mobile-visible" : "")
          }
        >
          <div className="properties-heading">
            <div>
              <span className="eyebrow">INSPECTOR</span>
              <h2>Properties</h2>
            </div>

            <button
              className="properties-close"
              aria-label="Close properties"
              onClick={() => setPropertiesOpen(false)}
            >
              <X size={19} />
            </button>
          </div>

          <div className="property-section">
            <span className="property-label">PROJECT</span>
            <strong>{plan.name}</strong>
            <span className="property-muted">
              Residential design
            </span>
          </div>

          <div className="property-section">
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
            <div className="property-section">
              <span className="property-label">SELECTED ELEMENT</span>
              {inspectorOpeningId ? <OpeningProperties /> : inspectorWallId ? <WallProperties /> : <p className="property-muted">Select a wall, door, or window to edit its properties.</p>}
            </div>

            <div className="property-section">
              <span className="property-label">ROOMS & AREAS</span>

              <div className="property-row">
                <span>Detected rooms</span>
                <strong>{detectedRooms.length}</strong>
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

              {detectedRooms.map((room, index) => (
                <div className="property-row" key={room.id}>
                  <span>Room {index + 1}</span>
                  <strong>{room.area.toFixed(1)} m²</strong>
                </div>
              ))}

              <p className="property-muted">
                Preliminary wall-line measurements. Not certified floor areas.
              </p>
            </div>

            {/* TECHUVO_LIVE_VALIDATION_PANEL_V1 */}
            <div className="property-section">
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

            <div className="property-section">
              <span className="property-label">GEOMETRY HEALTH</span>
              <GeometryDiagnostics />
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
      />
      {showPrebuilts && <PrebuiltDesignGallery
        onClose={() => setShowPrebuilts(false)}
        onCreate={(choice: PrebuiltChoice) => {
          const current = useArchitectStore.getState().plan;
          try {
            const next = choice.kind === "agricultural"
              ? createConstructedTemplate("agricultural")
              : choice.kind === "compact"
                ? createPlanFromLayout("compact")
                : generateProceduralHouse({
                    tier: choice.kind === "luxury" ? "deluxe" : "premium",
                    bedrooms: choice.bedrooms,
                    bathrooms: choice.bathrooms,
                    seed: choice.seed,
                  });
            const issues = validateConstructedPlan(next);
            if (issues.length) throw new Error(issues.join("\n"));
            const nextCategory: TechuvoDesignCategory = choice.kind === "agricultural"
              ? "agricultural" : choice.kind === "luxury" ? "luxury" : "residential";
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
              activeTool: "select", editorMode: "split",
            });
            setDesignCategory(nextCategory);
            setShowPrebuilts(false);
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
  if (state.plan === previousState.plan) return;

  if (techuvoSaveTimer) clearTimeout(techuvoSaveTimer);
  const category = (localStorage.getItem(TECHUVO_ACTIVE_KEY) || "residential") as PersistentCategory;
  const snapshot = state.plan;
  techuvoSaveTimer = setTimeout(() => {
    const projects = readStoredProjects();
    projects[category] = snapshot;
    try { localStorage.setItem(TECHUVO_PROJECT_KEY, JSON.stringify(projects)); }
    catch (error) { console.warn("Workspace autosave failed", error); }
  }, 500);
});
