import { saveImportedBlueprint } from "../utils/blueprintStorage";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Camera,
  Check,
  FileImage,
  FolderOpen,
  House,
  Layers3,
  PencilRuler,
  Sparkles,
  X,
} from "lucide-react";
import { useArchitectStore } from "../store/useArchitectStore";
import { generateProceduralHouse } from "../engine/generation/proceduralHouseGenerator";
import type { FloorPlan } from "../types/architecture";
import { normalizeBuildingPlan } from "../utils/buildingLevels";
import {
  createBlankProjectV58, listSavedProjectsV58,
  saveAndHandoffProjectV58, type ArchivedProjectV58,
  type TechuvoProjectCategoryV58,
} from "../utils/projectLifecycleV58";

import "./StartPage.css";

export default function StartPage() {
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [idea, setIdea] = useState("");
  const [active, setActive] = useState<"photo" | "idea" | "projects" | null>(null);
  const [savedProjects, setSavedProjects] = useState<ArchivedProjectV58[]>([]);
  const setTool = useArchitectStore((s) => s.setTool);

  function openStudio() {
    setTool("select");
    navigate("/studio");
  }

  // TECHUVO_V58 — all creation flows share the same non-destructive handoff.
  function activateProject(plan: FloorPlan, category: TechuvoProjectCategoryV58) {
    const current = useArchitectStore.getState().plan;
    const normalized = normalizeBuildingPlan(plan);
    saveAndHandoffProjectV58({
      local: window.localStorage,
      session: window.sessionStorage,
      currentPlan: current,
      nextPlan: normalized,
      category,
    });
    useArchitectStore.setState({
      plan: normalized, past: [], future: [],
      selectedWallId: null, selectedOpeningId: null, selectedObjectId: null,
      selectedSpaceId: null, selectedBuildingSurfaceV44: null,
      selectedRoofEdgeIndex: null,
      roofDrawMode: false, roofVertexEditMode: false,
      activeTool: plan.blueprintOptOutV58 ? "wall" : "select",
      editorMode: "2d",
    });
    navigate("/studio");
  }

  function startFromScratch() {
    try {
      activateProject(createBlankProjectV58(), "residential");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Could not safely create a blank project.");
    }
  }

  function showSavedProjects() {
    try {
      setSavedProjects(listSavedProjectsV58(window.localStorage, useArchitectStore.getState().plan));
      setActive("projects");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Could not read saved projects.");
    }
  }

  // TECHUVO_TEXT_TO_CAD_V1
  function generateFromIdea() {
    const description = idea.trim();

    if (!description) {
      window.alert("Describe the home you want to create.");
      return;
    }

    const bedroomMatch = description.match(/(\d+)\s*(?:bedrooms?|beds?)/i);
    const bathroomMatch = description.match(/(\d+)\s*(?:bathrooms?|baths?)/i);
    const areaMatch = description.match(/([\d,]+)\s*(?:sq\.?\s*ft|square feet|sqft)/i);

    const bedrooms = bedroomMatch ? Number(bedroomMatch[1]) : 3;
    const bathrooms = bathroomMatch ? Number(bathroomMatch[1]) : 2;
    const squareFeet = areaMatch
      ? Number(areaMatch[1].replaceAll(",", ""))
      : 2400;

    const tier = /luxury|mansion|estate|grand|deluxe/i.test(description)
      ? "deluxe"
      : "premium";

    if (
      bedrooms < 1 || bedrooms > 12 ||
      bathrooms < 1 || bathrooms > 12 ||
      squareFeet < 1500 || squareFeet > 4500
    ) {
      window.alert(
        "This first generator supports 1–12 bedrooms, " +
        "1–12 bathrooms, and 1,500–4,500 square feet."
      );
      return;
    }

    if (!window.confirm(
      "Generate an editable " + tier + " home with " +
      bedrooms + " bedrooms, " + bathrooms + " bathrooms, and " +
      squareFeet.toLocaleString() + " square feet? " +
      "Your current project will be saved under Previous projects."
    )) return;

    try {
      const plan = generateProceduralHouse({
        tier,
        bedrooms,
        bathrooms,
        squareFeet,
      });

      // The same archive and handoff is used for new blank and generated plans.
      const category = tier === "deluxe" ? "luxury" : "residential";
      activateProject(plan, category);
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Could not generate your architectural design."
      );
    }
  }

  function handlePhoto(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Please choose an image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(String(reader.result));
      setActive("photo");
    };
    reader.readAsDataURL(file);
  }

  return (
    <main className="ta-start">
      <header className="ta-start-header">
        <Link to="/" className="ta-start-brand">
          <span className="ta-start-logo"><Layers3 size={21} /></span>
          <span>techuvo <strong>architect</strong></span>
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button className="ta-start-existing" onClick={showSavedProjects}>
            <FolderOpen size={17} /> Previous projects
          </button>
          <button className="ta-start-existing" onClick={openStudio}>
            <FolderOpen size={17} /> Open Studio
          </button>
        </div>
      </header>

      <section className="ta-start-content">
        <div className="ta-start-intro">
          <span className="ta-start-eyebrow">
            YOUR SPACE STARTS HERE
          </span>
          <h1>What will you create?</h1>
          <p>
            Every great space begins with an idea.
            Choose how you'd like to get started.
          </p>
        </div>

        <div className="ta-start-grid">
          <button
            className="ta-start-card ta-start-card-featured"
            onClick={() => fileInput.current?.click()}
          >
            <div className="ta-start-card-art ta-start-photo-art">
              <div className="ta-start-sketch">
                <div className="ta-sketch-room ta-sketch-room-one" />
                <div className="ta-sketch-room ta-sketch-room-two" />
                <div className="ta-sketch-room ta-sketch-room-three" />
                <div className="ta-sketch-door" />
              </div>
              <span className="ta-start-art-icon"><Camera size={22} /></span>
            </div>
            <div className="ta-start-card-copy">
              <div>
                <h2>Take a photo</h2>
                <p>Start with a sketch or floor plan you already have.</p>
              </div>
              <ArrowRight size={19} />
            </div>
          </button>

          <button className="ta-start-card" onClick={() => navigate("/starter-designs")}>
            <div className="ta-start-card-art ta-start-home-art">
              <House size={86} strokeWidth={1.1} />
              <span className="ta-start-art-icon"><Layers3 size={22} /></span>
            </div>
            <div className="ta-start-card-copy">
              <div>
                <h2>Choose a starting design</h2>
                <p>Explore existing layouts and design inspiration.</p>
              </div>
              <ArrowRight size={19} />
            </div>
          </button>

          <button className="ta-start-card" onClick={() => setActive("idea")}>
            <div className="ta-start-card-art ta-start-idea-art">
              <Sparkles size={75} strokeWidth={1.2} />
              <span className="ta-start-art-icon"><Sparkles size={22} /></span>
            </div>
            <div className="ta-start-card-copy">
              <div>
                <h2>Describe your idea</h2>
                <p>Put your vision into words and begin planning.</p>
              </div>
              <ArrowRight size={19} />
            </div>
          </button>

          <button className="ta-start-card" onClick={startFromScratch}>
            <div className="ta-start-card-art ta-start-draw-art">
              <PencilRuler size={76} strokeWidth={1.2} />
              <span className="ta-start-art-icon"><PencilRuler size={22} /></span>
            </div>
            <div className="ta-start-card-copy">
              <div>
                <h2>Start from scratch</h2>
                <p>Open the precision workspace and design freely.</p>
              </div>
              <ArrowRight size={19} />
            </div>
          </button>
        </div>

        <div className="ta-start-bottom">
          <Check size={16} />
          <span>Built for ideas big and small.</span>
        </div>
      </section>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => handlePhoto(e.target.files?.[0])}
      />

      {active && (
        <div className="ta-start-modal-backdrop" onClick={() => setActive(null)}>
          <section
            className="ta-start-modal"
            role="dialog"
            aria-modal="true"
            aria-label={active === "photo" ? "Your uploaded plan" : active === "projects" ? "Previous projects" : "Describe your idea"}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="ta-start-modal-close" onClick={() => setActive(null)} aria-label="Close">
              <X size={20} />
            </button>

            {active === "photo" ? (
              <>
                <FileImage size={28} color="#2879b8" />
                <h2>Your starting image</h2>
                <p>Photo-to-floor-plan conversion is coming next. Your image is ready for review, but has not been converted into walls.</p>
                {photo && <img src={photo} alt="Uploaded floor plan" className="ta-start-preview" />}
                <button
                  className="ta-start-primary"
                  disabled={!photo}
                  onClick={() => {
                    if (!photo) return;

                    const filename =
                      fileInput.current?.files?.[0]?.name ??
                      "Uploaded floor plan";

                    const saved = saveImportedBlueprint(
                      photo,
                      filename,
                    );

                    if (!saved) {
                      window.alert(
                        "This image could not be saved locally. Try a smaller image."
                      );
                      return;
                    }

                    navigate("/blueprint");
                  }}
                >
                  Continue with blueprint <ArrowRight size={17} />
                </button>
                <button className="ta-start-primary" onClick={() => fileInput.current?.click()}>
                  Choose another image
                </button>
              </>
            ) : active === "projects" ? (
              <>
                <FolderOpen size={28} color="#2879b8" />
                <h2>Previous projects</h2>
                <p>Choose an existing design. Switching projects saves the current one here first.</p>
                {savedProjects.length === 0 && <p>No saved projects yet.</p>}
                <div style={{ maxHeight: "42vh", overflowY: "auto", display: "grid", gap: 8, width: "100%" }}>
                  {savedProjects.map(item => (
                    <button key={item.id} type="button" className="ta-start-existing"
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 12px", textAlign: "left" }}
                      onClick={() => {
                        try {
                          if (item.plan.id === useArchitectStore.getState().plan.id) { openStudio(); return; }
                          activateProject(item.plan, item.category);
                        } catch (error) {
                          window.alert(error instanceof Error ? error.message : "Could not restore the selected project.");
                        }
                      }}>
                      <span><strong>{item.plan.name}</strong><span style={{ display: "block", opacity: 0.7, fontSize: 12 }}>{item.category} · {item.plan.walls.length} walls</span></span>
                      <ArrowRight size={17} />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <Sparkles size={28} color="#2879b8" />
                <h2>Describe your space</h2>
                <p>Tell us what you're imagining. AI layout generation will be added in a future development step.</p>
                <textarea
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  placeholder="A modern three-bedroom home with an open kitchen, natural light, and a spacious backyard..."
                  rows={5}
                />
                <button className="ta-start-primary" onClick={generateFromIdea}>
                  Generate Editable Design <ArrowRight size={17} />
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
