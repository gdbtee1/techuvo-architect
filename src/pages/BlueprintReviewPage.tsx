import { estimateBlueprintScale } from "../utils/estimateBlueprintScale";
import "./BlueprintReviewPage.css";
import { useArchitectStore } from "../store/useArchitectStore";
import { convertAIAnalysisToPlan, type SavedAIAnalysis } from "../utils/aiBlueprintGeometry";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Layers3 } from "lucide-react";
import BlueprintImporter from "../components/blueprint/BlueprintImporter";
import { BLUEPRINT_STORAGE_KEY } from "../utils/blueprintStorage";
import { evaluateMissingWallsAgainstBlueprint } from "../services/blueprintWallEvidence";


export default function BlueprintReviewPage() {
  const navigate = useNavigate();
  const [aiReady, setAiReady] = useState(
    () => Boolean(sessionStorage.getItem("techuvo-ai-blueprint-analysis"))
  );

  async function buildAIHouse() {
    try {
      const raw = sessionStorage.getItem(
        "techuvo-ai-blueprint-analysis"
      );

      if (!raw) {
        throw new Error("Analyze your blueprint with AI first.");
      }

      const saved = JSON.parse(raw) as SavedAIAnalysis;
      const plan = convertAIAnalysisToPlan(saved);

      // TECHUVO_BLUEPRINT_EVIDENCE_BUILD_V1
      // Evaluate missing walls without modifying the reconstructed plan.
      const blueprintRaw = localStorage.getItem(BLUEPRINT_STORAGE_KEY);

      if (blueprintRaw) {
        try {
          const blueprint = JSON.parse(blueprintRaw) as {
            image?: string;
          };

          if (blueprint.image) {
            const evidence = await evaluateMissingWallsAgainstBlueprint({
              walls: plan.walls,
              imageBase64: blueprint.image,
              imageWidth: saved.analysis.image_width,
              imageHeight: saved.analysis.image_height,
              pixelsPerMeter: saved.pixelsPerMeter,
              maxGapMeters: 2.5,
            });

            sessionStorage.setItem(
              "techuvo-blueprint-wall-evidence",
              JSON.stringify(evidence)
            );

            console.info(
              "[Techuvo Architect] Blueprint wall evidence:",
              {
                candidates: evidence.total_candidates,
                visuallySupported: evidence.visually_supported,
                ambiguous: evidence.candidates.filter(
                  candidate =>
                    candidate.image_evidence.classification === "ambiguous"
                ).length,
              }
            );
          }
        } catch (error) {
          console.warn(
            "[Techuvo Architect] Blueprint evidence unavailable:",
            error
          );

          sessionStorage.removeItem(
            "techuvo-blueprint-wall-evidence"
          );
        }
      }

      if (!window.confirm(
        `Build ${plan.walls.length} detected walls in the studio? ` +
        "This replaces the current design."
      )) return;

      useArchitectStore.setState((state) => ({
        plan,
        past: [...state.past, state.plan].slice(-50),
        future: [],
        selectedWallId: null,
        selectedObjectId: null,
        activeTool: "select",
        editorMode: "split",
      }));

      navigate("/studio");
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Could not construct the AI building."
      );
    }
  }

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisMessage, setAnalysisMessage] = useState("");
  const [analysisError, setAnalysisError] = useState(false);

  async function analyzeBlueprintWithAI() {
    if (analyzing) return;

    setAnalyzing(true);
    setAnalysisError(false);
    setAnalysisMessage("AI is interpreting your architectural blueprint...");

    try {
      const raw = localStorage.getItem(BLUEPRINT_STORAGE_KEY);

      if (!raw) {
        throw new Error("Upload a blueprint first.");
      }

      const blueprint = JSON.parse(raw) as {
        image?: string;
        filename?: string;
        pixelsPerMeter?: number | null;
      };

      if (!blueprint.image) {
        throw new Error("Blueprint image is missing.");
      }

      

      const imageResponse = await fetch(blueprint.image);
      const blob = await imageResponse.blob();

      const formData = new FormData();
      formData.append(
        "file",
        blob,
        blueprint.filename || "blueprint.png"
      );

      const response = await fetch(
        "http://127.0.0.1:8000/api/reconstruction/analyze",
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        const details = await response.json().catch(() => null);
        throw new Error(
          details?.detail ||
          `AI analysis failed (${response.status}).`
        );
      }

      const result = await response.json();

      sessionStorage.setItem(
        "techuvo-ai-blueprint-analysis",
        JSON.stringify({
          analysis: result,
          pixelsPerMeter:
            blueprint.pixelsPerMeter &&
            Number.isFinite(blueprint.pixelsPerMeter) &&
            blueprint.pixelsPerMeter > 0
              ? blueprint.pixelsPerMeter
              : estimateBlueprintScale({
                  imageWidth: result.image_width,
                  imageHeight: result.image_height,
                  walls: result.walls,
                }).pixelsPerMeter,
          filename: blueprint.filename,
          generatedAt: new Date().toISOString(),
        })
      );

      setAiReady(true);

      setAnalysisMessage(
        `AI analysis complete: ${result.walls?.length ?? 0} walls, ` +
        `${result.rooms?.length ?? 0} rooms, ` +
        `${result.openings?.length ?? 0} openings, ` +
        `${result.stairs?.length ?? 0} staircases detected.`
      );

    } catch (error) {
      setAnalysisError(true);
      setAnalysisMessage(
        error instanceof Error
          ? error.message
          : "Blueprint analysis failed."
      );
    } finally {
      setAnalyzing(false);
    }
  }



  function continueToStudio() {
    try {
      const raw = localStorage.getItem(BLUEPRINT_STORAGE_KEY);

      if (!raw) {
        window.alert("Upload a blueprint before continuing.");
        return;
      }

      JSON.parse(raw);

      

      navigate("/studio");
    } catch {
      window.alert("Blueprint data could not be read.");
    }
  }

  return (
    <main className="ta-blueprint-review-page">
      <header className="ta-blueprint-review-header">
        <Link to="/start" className="ta-blueprint-review-back">
          <ArrowLeft size={17} />
          Back
        </Link>
        <div className="ta-blueprint-review-brand">
          <Layers3 size={20} />
          techuvo architect
        </div>
      </header>

      <div className="ta-blueprint-review-content">
        <div className="ta-blueprint-review-intro">
          <span>BLUEPRINT WORKFLOW</span>
          <h1>Prepare your floor plan.</h1>
          <p>
            Review the uploaded drawing and establish its real-world
            scale before bringing it into the architectural editor.
          </p>
        </div>

        <BlueprintImporter />


      {aiReady && (
        <button
          type="button"
          onClick={() => {
            const raw = sessionStorage.getItem(
              "techuvo-ai-blueprint-analysis"
            );

            if (!raw) {
              window.alert("No saved AI analysis found.");
              return;
            }

            const saved = JSON.parse(raw);
            const analysis = saved.analysis;

            const diagnostic = {
              image: {
                width: analysis.image_width,
                height: analysis.image_height,
                pixelsPerMeter: saved.pixelsPerMeter,
              },
              counts: {
                walls: analysis.walls?.length ?? 0,
                rooms: analysis.rooms?.length ?? 0,
                openings: analysis.openings?.length ?? 0,
                stairs: analysis.stairs?.length ?? 0,
              },
              walls: analysis.walls,
              rooms: analysis.rooms,
              openings: analysis.openings,
              exterior_features: analysis.exterior_features,
              needs_review: analysis.needs_review,
            };

            const blob = new Blob(
              [JSON.stringify(diagnostic, null, 2)],
              { type: "application/json" }
            );

            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = "techuvo-ai-diagnostic.json";
            link.click();

            URL.revokeObjectURL(url);
          }}
          style={{
            padding: "12px 20px",
            marginTop: 12,
            background: "#e5e7eb",
            color: "#111827",
            border: "1px solid #cbd5e1",
            borderRadius: 6,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Download AI Diagnostic
        </button>
      )}

      {aiReady && (
        <button
          type="button"
          onClick={buildAIHouse}
          style={{
            display: "block",
            width: "100%",
            marginTop: 16,
            padding: "16px 24px",
            background: "#2563eb",
            color: "white",
            border: "none",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Build AI House in 3D Studio
        </button>
      )}


      <div
        style={{
          marginTop: 24,
          padding: 24,
          border: "1px solid #dbe1e8",
          background: "#f8fafc",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          AI Architectural Reconstruction
        </h3>

        <p style={{ color: "#475569" }}>
          Automatically analyze walls, rooms, doors, windows,
          and staircases from your uploaded blueprint.
        </p>

        <button
          type="button"
          onClick={analyzeBlueprintWithAI}
          disabled={analyzing}
          style={{
            background: "#111827",
            color: "#ffffff",
            padding: "14px 22px",
            border: 0,
            cursor: analyzing ? "wait" : "pointer",
            fontWeight: 600,
          }}
        >
          {analyzing
            ? "Analyzing Architecture..."
            : "Generate with AI"}
        </button>

        {analysisMessage && (
          <p
            role="status"
            style={{
              marginTop: 14,
              color: analysisError ? "#b91c1c" : "#166534",
            }}
          >
            {analysisMessage}
          </p>
        )}
      </div>


        <button
          type="button"
          className="ta-blueprint-review-continue"
          onClick={continueToStudio}
        >
          Continue to Studio
          <ArrowRight size={18} />
        </button>
      </div>
    </main>
  );
}
