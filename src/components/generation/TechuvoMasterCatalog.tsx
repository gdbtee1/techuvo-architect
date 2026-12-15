// TECHUVO_MASTER_CATALOG_GUIDED_V6
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useArchitectStore } from "../../store/useArchitectStore";
import type { FloorPlan } from "../../types/architecture";

type Entry = {
  id: string;
  name: string;
  tier: string;
  category: string;
  masterId: string;
  status: string;
  planFile: string | null;
  previewImage?: string;
  grossAreaSqM?: number;
};
type Catalog = { templates: Entry[] };
type Step = 1 | 2 | 3;
type Finish = "original" | "oak-natural" | "marble-white" | "ceramic-tile" | "concrete-polished";
const BASE = import.meta.env.BASE_URL;
const CATEGORIES = [
  ["residential", "Residential"],
  ["agricultural_residential", "Agricultural Residential"],
  ["commercial", "Commercial"],
  ["industrial", "Industrial"],
] as const;
const FINISHES: { value: Finish; label: string }[] = [
  { value: "original", label: "Architect-specified materials" },
  { value: "oak-natural", label: "Warm natural oak" },
  { value: "marble-white", label: "White stone / marble" },
  { value: "ceramic-tile", label: "Porcelain tile" },
  { value: "concrete-polished", label: "Polished concrete" },
];
const panel: CSSProperties = {
  color: "#ddd", background: "#333", border: "1px solid #555",
  fontSize: 12, borderRadius: 2,
};
const action: CSSProperties = {
  ...panel, padding: "10px 14px", cursor: "pointer", fontWeight: 600,
};
function isPlan(v: unknown): v is FloorPlan {
  if (!v || typeof v !== "object") return false;
  const p = v as Partial<FloorPlan>;
  if (p.units !== "meters" || typeof p.id !== "string" || !Array.isArray(p.levels) || !p.levels.length) return false;
  if (!p.levels.every(l => typeof l.id === "string" && Array.isArray(l.walls) && Array.isArray(l.openings) && Array.isArray(l.spaces))) return false;
  return p.levels.some(l => l.id === p.activeLevelId);
}
function exportBackup(plan: FloorPlan) {
  const blob = new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `techuvo-before-template-${plan.id}.json`;
  document.body.appendChild(anchor);
  anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function withFinish(plan: FloorPlan, finish: Finish): FloorPlan {
  if (finish === "original") return plan;
  const copy = structuredClone(plan);
  // Avoid applying wood to bathrooms, crop rooms, and mechanical spaces.
  const eligible = (name: string) =>
    !/bath|wash|mechanical|utility|cold storage|crop|grow|packing|kitchen|mudroom|airlock/i.test(name);
  for (const level of copy.levels ?? []) {
    for (const space of level.spaces ?? []) {
      if (eligible(space.name)) space.floor = { ...space.floor, materialId: finish };
    }
  }
  const active = copy.levels?.find(l => l.id === copy.activeLevelId);
  if (active) copy.spaces = active.spaces;
  return copy;
}

export default function TechuvoMasterCatalog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [category, setCategory] = useState("residential");
  const [masterId, setMasterId] = useState("");
  const [tier, setTier] = useState("deluxe");
  const [finish, setFinish] = useState<Finish>("original");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<FloorPlan | null>(null);
  const templates = entries.filter(e => e.category === category);
  const masters = [...new Map(templates.map(e => [e.masterId, e.name.replace(/ — (Basic|Deluxe|Premium)$/i, "")])).entries()];
  const selected = entries.find(e => e.masterId === masterId && e.tier.toLowerCase() === tier);
  const roomSummary = useMemo(() => {
    if (!preview) return { rooms: 0, bedrooms: 0, bathrooms: 0, floors: 0 };
    const names = (preview.levels ?? []).flatMap(l => (l.spaces ?? []).map(s => s.name));
    return {
      rooms: names.length, bedrooms: names.filter(n => /bedroom/i.test(n)).length,
      bathrooms: names.filter(n => /bathroom/i.test(n)).length, floors: preview.levels?.length ?? 0,
    };
  }, [preview]);

  async function show() {
    setOpen(true); setError(""); setStep(1);
    try {
      const response = await fetch(`${BASE}templates/templates.json`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Catalog HTTP ${response.status}`);
      const data = await response.json() as Catalog;
      if (!Array.isArray(data.templates)) throw new Error("Invalid catalog manifest");
      setEntries(data.templates);
      setMasterId(current => current || data.templates.find(e => e.category === "residential")?.masterId || "");
    } catch (e) { setError(String(e)); }
  }
  async function nextPreview() {
    if (!selected?.planFile) { setError("Select an available style and tier."); return; }
    setBusy(true); setError("");
    try {
      const path = selected.planFile.replace(/^\/+/, "");
      if (!/^templates\/[a-z0-9_-]+\.json$/.test(path)) throw new Error("Invalid template file path");
      const response = await fetch(`${BASE}${path}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Template HTTP ${response.status}`);
      const data = await response.json() as unknown;
      if (!isPlan(data)) throw new Error("Template does not match Techuvo multi-level plan format");
      setPreview(data); setStep(2);
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }
  function load() {
    if (!preview || !selected) return;
    if (!window.confirm(`Load ${selected.name} into the studio? A backup of the existing project will download first.`)) return;
    try {
      const next = withFinish(preview, finish);
      const state = useArchitectStore.getState();
      exportBackup(state.plan);
      // Use the existing project state and undo protocol; no parallel plan cache.
      useArchitectStore.setState({
        plan: next, past: [], future: [], selectedWallId: null,
        selectedOpeningId: null, selectedObjectId: null,
        selectedSpaceId: null, activeTool: "select", editorMode: "split",
      });
      const key = "techuvo-architect-projects-v1";
      const categoryKey = "techuvo-architect-active-category-v1";
      const activeCategory = window.localStorage.getItem(categoryKey) || "residential";
      let record: Record<string, unknown> = {};
      try {
        const parsed: unknown = JSON.parse(window.localStorage.getItem(key) || "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) record = parsed as Record<string, unknown>;
      } catch { /* invalid legacy cache; retain current plan in memory */ }
      record[activeCategory] = next;
      window.localStorage.setItem(key, JSON.stringify(record));
      setOpen(false); setStep(1);
    } catch (e) { setError(`Unable to apply template: ${String(e)}`); }
  }

  return <>
    <button type="button" title="Create an editable architectural project from a validated concept template" onClick={show} style={action}>Create project</button>
    {open && <div role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }} style={{ position: "fixed", inset: 0, zIndex: 10010, background: "#000c", display: "grid", placeItems: "center", padding: 12 }}>
      <section role="dialog" aria-modal="true" aria-label="Techuvo guided project builder" style={{ ...panel, width: "min(820px, 98vw)", maxHeight: "88vh", display: "flex", flexDirection: "column", boxShadow: "0 16px 60px #000c" }}>
        <header style={{ padding: "16px 20px", borderBottom: "1px solid #555", display: "flex", justifyContent: "space-between", gap: 12 }}>
          <div><strong style={{ fontSize: 17 }}>Create architectural concept</strong><div style={{ color: "#aaa", marginTop: 5 }}>Step {step} of 3 — {step === 1 ? "Style & silhouette" : step === 2 ? "Configure" : "Review & open studio"}</div></div>
          <button type="button" title="Close project builder" onClick={() => setOpen(false)} style={action}>Close</button>
        </header>
        <div style={{ padding: 20, overflowY: "auto", flex: 1, display: "grid", gap: 16 }}>
          {step === 1 && <>
            <label>Project category <select value={category} onChange={e => { const c = e.target.value; setCategory(c); setMasterId(entries.find(t => t.category === c)?.masterId || ""); }} style={{ ...action, display: "block", marginTop: 6, width: "100%" }}>
              {CATEGORIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select></label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
              {masters.map(([id, name]) => <button key={id} type="button" onClick={() => setMasterId(id)} title={`Choose ${name}`} style={{ ...action, textAlign: "left", padding: 18, border: id === masterId ? "2px solid #f5792a" : "1px solid #555" }}>
                {/* TECHUVO_CURATED_MASTER_CATALOG_V14: actual concept-plan thumbnails */}
                {entries.find(entry => entry.masterId === id)?.previewImage && (
                  <img
                    src={`${BASE}${(entries.find(entry => entry.masterId === id)?.previewImage ?? "").replace(/^\/+/, "")}`}
                    alt={`${name} architectural concept plan`}
                    style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "contain", background: "#f5f4ef", marginBottom: 12 }}
                  />
                )}
                <strong>{name}</strong><div style={{ marginTop: 8, color: "#bcbcbc" }}>{id.replaceAll("_", " ")}</div>
              </button>)}
            </div>
            <label>Plan variation <select value={tier} onChange={e => setTier(e.target.value)} style={{ ...action, display: "block", width: "100%", marginTop: 6 }}>
              <option value="basic">Basic</option><option value="deluxe">Deluxe</option><option value="premium">Premium</option>
            </select></label>
            <div style={{ color: "#bbb" }}>Select a real building plan rather than generating unvalidated walls from a text prompt.</div>
          </>}
          {step === 2 && <>
            <strong>{selected?.name}</strong>
            <div>{roomSummary.floors} floor(s) · {roomSummary.rooms} zones · {roomSummary.bedrooms} bedrooms · {roomSummary.bathrooms} bathrooms</div>
            <label>Living / office floor finish <select value={finish} onChange={e => setFinish(e.target.value as Finish)} style={{ ...action, display: "block", width: "100%", marginTop: 6 }}>
              {FINISHES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select></label>
            <div style={{ color: "#aaa" }}>Bathrooms, kitchens, crop rooms, and mechanical spaces retain appropriate dedicated finishes.</div>
            <div style={{ padding: 12, background: "#292929", borderLeft: "3px solid #f5792a" }}>Expansion wings and bedroom-count controls are available only when pre-engineered expansion geometry exists. This version does not invent or silently distort rooms.</div>
          </>}
          {step === 3 && <>
            <strong>{selected?.name}</strong>
            <div>{roomSummary.rooms} usable design zones across {roomSummary.floors} level(s)</div>
            <div>Area: {selected?.grossAreaSqM ? `${Math.round(selected.grossAreaSqM)} m²` : "Not verified"}</div>
            <div>Finish selection: {FINISHES.find(o => o.value === finish)?.label}</div>
            <div style={{ color: "#aaa" }}>These are editable preliminary architectural concepts, not permit-ready or construction-certified plans. Verify stair headroom, elevations, roof structure, and local code before use.</div>
          </>}
          {error && <div role="alert" style={{ color: "#ff9898" }}>{error}</div>}
        </div>
        <footer style={{ padding: "12px 20px", borderTop: "1px solid #555", display: "flex", justifyContent: "space-between" }}>
          <button type="button" style={action} onClick={() => { if (step === 1) setOpen(false); else setStep(step === 3 ? 2 : 1); }}>{step === 1 ? "Cancel" : "Back"}</button>
          {step === 1 ? <button type="button" disabled={busy || !selected} title="Load this plan's program for configuration" onClick={nextPreview} style={{ ...action, background: "#f5792a", color: "#141414" }}>{busy ? "Loading…" : "Next: Customize"}</button>
            : step === 2 ? <button type="button" onClick={() => setStep(3)} style={{ ...action, background: "#f5792a", color: "#141414" }}>Next: Review</button>
            : <button type="button" onClick={load} style={{ ...action, background: "#f5792a", color: "#141414" }}>Open in studio</button>}
        </footer>
      </section>
    </div>}
  </>;
}
