import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { HOME_PACKAGES, type PackageId } from "../data/homePackages";
import { getDesignCompatibility } from "../data/packageDesignCatalog";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  House,
  Maximize2,
} from "lucide-react";
import {
  starterLayouts,
  type StarterLayoutId,
} from "../data/starterLayouts";
import { useArchitectStore } from "../store/useArchitectStore";
import { createPlanFromLayout } from "../data/starterLayouts";
import { normalizeBuildingPlan } from "../utils/buildingLevels";
import { saveAndHandoffProjectV58 } from "../utils/projectLifecycleV58";
import "./StarterDesignsPage.css";

const colors: Record<StarterLayoutId, string> = {
  compact: "#e8f1f6",
  family: "#e9f0ea",
  estate: "#f1eaf1",
};

export default function StarterDesignsPage() {
  const navigate = useNavigate();
  // Starting designs are new projects, not Undo steps inside the previous property.

  const [packageId] = useState<PackageId>(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("techuvo-home-configuration-v1") || "{}"
      ) as { packageId?: string };

      return saved.packageId === "deluxe" ? "deluxe" : "premium";
    } catch {
      return "premium";
    }
  });

  const selectedPackage = HOME_PACKAGES[packageId];

  function selectDesign(id: StarterLayoutId) {
    const compatibility = getDesignCompatibility(id, packageId);

    if (!compatibility.compatible) return;

    try {
      const next = normalizeBuildingPlan(createPlanFromLayout(id));
      saveAndHandoffProjectV58({
        local: window.localStorage,
        session: window.sessionStorage,
        currentPlan: useArchitectStore.getState().plan,
        nextPlan: next,
        category: id === "estate" ? "luxury" : "residential",
      });
      useArchitectStore.setState({
        plan: next, past: [], future: [],
        selectedWallId: null, selectedOpeningId: null, selectedObjectId: null,
        selectedSpaceId: null, selectedBuildingSurfaceV44: null,
        selectedRoofEdgeIndex: null,
        activeTool: "select", editorMode: "2d",
      });
      navigate("/studio");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Could not safely open the starting design.");
    }
  }

  return (
    <main className="ta-templates">
      <header className="ta-templates-header">
        <button onClick={() => navigate("/start")}>
          <ArrowLeft size={19} />
          Back
        </button>
        <span>techuvo <strong>architect</strong></span>
        <div className="ta-templates-header-spacer" />
      </header>

      <section className="ta-templates-content">
        <div className="ta-templates-intro">
          <span className="ta-templates-eyebrow">
            STARTING DESIGNS
          </span>
          <h1>Find your starting point.</h1>
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            margin: "20px 0",
            flexWrap: "wrap"
          }}>
            <strong>{selectedPackage.name} Collection</strong>
            <button
              type="button"
              onClick={() => navigate("/packages")}
              style={{
                border: "1px solid #b7c6bc",
                background: "transparent",
                color: "inherit",
                padding: "10px 16px",
                cursor: "pointer"
              }}
            >
              Change package
            </button>
          </div>
          <p>
            Choose a layout that feels right.
            Every wall can be adjusted once you enter the studio.
          </p>
        </div>

        <div className="ta-templates-grid">
          {starterLayouts.map((layout) => {
            const bounds = layout.walls.reduce(
              (result, wall) => ({
                minX: Math.min(result.minX, wall.start.x, wall.end.x),
                minY: Math.min(result.minY, wall.start.y, wall.end.y),
                maxX: Math.max(result.maxX, wall.start.x, wall.end.x),
                maxY: Math.max(result.maxY, wall.start.y, wall.end.y),
              }),
              {
                minX: Infinity,
                minY: Infinity,
                maxX: -Infinity,
                maxY: -Infinity,
              },
            );

            const width = bounds.maxX - bounds.minX;
            const depth = bounds.maxY - bounds.minY;

            const compatibility = getDesignCompatibility(
              layout.id,
              packageId
            );

            return (
              <article className="ta-template-card" key={layout.id}>
                <div
                  className="ta-template-visual"
                  style={{ background: colors[layout.id] }}
                >
                  <div className="ta-template-plan">
                    <svg
                      viewBox={`${bounds.minX - 1} ${bounds.minY - 1} ${width + 2} ${depth + 2}`}
                      role="img"
                      aria-label={`${layout.name} floor plan footprint`}
                    >
                      {layout.walls.map((wall, index) => (
                        <line
                          key={index}
                          x1={wall.start.x}
                          y1={wall.start.y}
                          x2={wall.end.x}
                          y2={wall.end.y}
                          stroke="#517789"
                          strokeWidth=".17"
                          strokeLinecap="square"
                        />
                      ))}
                    </svg>
                  </div>
                  <span className="ta-template-visual-label">
                    <House size={14} />
                    Editable layout
                  </span>
                </div>

                <div className="ta-template-body">
                  <div style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    marginBottom: 12,
                    color: compatibility.compatible ? "#416b52" : "#8b8b8b"
                  }}>
                    {compatibility.compatible
                      ? `${selectedPackage.name.toUpperCase()} DESIGN CONCEPT`
                      : "NOT INCLUDED IN SELECTED PACKAGE"}
                  </div>
                  <h2>{layout.name}</h2>
                  <p>{layout.description}</p>

                  <div className="ta-template-details">
                    <span>
                      <BedDouble size={16} />
                      {layout.bedrooms} bed concept
                    </span>
                    <span>
                      <Maximize2 size={16} />
                      {layout.approximateArea} m² footprint
                    </span>
                  </div>

                  <div className="ta-template-note">
                    <Check size={15} />
                    Editable walls and dimensions
                  </div>

                  <button
                    className="ta-template-select"
                    onClick={() => selectDesign(layout.id)}
                    disabled={!compatibility.compatible}
                    title={!compatibility.compatible
                      ? "Choose a compatible package to use this concept"
                      : "Open this design concept in Studio"}
                  >
                    {compatibility.compatible
                      ? "Customize concept"
                      : "Unavailable in this package"}
                    <ArrowRight size={18} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <p className="ta-templates-disclaimer">
          These are conceptual starting footprints. They are not yet
          full-size package-compliant homes or construction-ready plans.
          Final home models will be validated against package square
          footage, room counts, and architectural requirements.
        </p>
      </section>
    </main>
  );
}
