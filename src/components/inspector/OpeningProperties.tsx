import { useEffect, useState } from "react";
import { useArchitectStore } from "../../store/useArchitectStore";
import type { Opening } from "../../types/architecture";

type Changes = Partial<Pick<Opening, "offset" | "width" | "height" | "sillHeight">>;

export default function OpeningProperties() {
  const plan = useArchitectStore((s) => s.plan);
  const selectedOpeningId = useArchitectStore((s) => s.selectedOpeningId);
  const updateOpening = useArchitectStore((s) => s.updateOpening);
  const deleteOpening = useArchitectStore((s) => s.deleteOpening);
  const selectOpening = useArchitectStore((s) => s.selectOpening);
  const opening = plan.openings.find((o) => o.id === selectedOpeningId);
  if (!opening) return <p className="property-muted">Select a door or window to edit it.</p>;
  return <OpeningForm key={opening.id} opening={opening} onUpdate={(changes) => updateOpening(opening.id, changes)} onDelete={() => deleteOpening(opening.id)} onClose={() => selectOpening(null)} />;
}

function OpeningForm({ opening, onUpdate, onDelete, onClose }: {
  opening: Opening;
  onUpdate: (changes: Changes) => boolean;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [offset, setOffset] = useState(String(opening.offset));
  const [width, setWidth] = useState(String(opening.width));
  const [height, setHeight] = useState(String(opening.height));
  const [sillHeight, setSillHeight] = useState(String(opening.sillHeight));
  const [error, setError] = useState("");
  useEffect(() => { setOffset(String(opening.offset)); }, [opening.offset]);
  useEffect(() => { setWidth(String(opening.width)); }, [opening.width]);
  useEffect(() => { setHeight(String(opening.height)); }, [opening.height]);
  useEffect(() => { setSillHeight(String(opening.sillHeight)); }, [opening.sillHeight]);
  const field = (label: string, value: string, setter: (next: string) => void) => (
    <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#52665d" }}>
      {label}
      <input aria-label={label} type="number" step="0.05" value={value} onChange={(e) => setter(e.target.value)} style={{ padding: 9, border: "1px solid #cbd5e1", borderRadius: 4, width: "100%", color: "#21332b", background: "#fff" }} />
    </label>
  );
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ textTransform: "capitalize" }}>{opening.type} properties</strong>
        <button type="button" onClick={onClose} aria-label="Deselect opening">×</button>
      </div>
      {field("Position along wall (m)", offset, setOffset)}
      {field("Width (m)", width, setWidth)}
      {field("Height (m)", height, setHeight)}
      {opening.type === "window" && field("Sill height (m)", sillHeight, setSillHeight)}
      {error && <p role="alert" style={{ color: "#b91c1c", fontSize: 12 }}>{error}</p>}
      <button type="button" onClick={() => {
        const inputs = opening.type === "window" ? [offset, width, height, sillHeight] : [offset, width, height];
        if (inputs.some((v) => v.trim() === "")) { setError("All dimensions are required."); return; }
        const changes: Changes = { offset: Number(offset), width: Number(width), height: Number(height), sillHeight: opening.type === "door" ? 0 : Number(sillHeight) };
        if (onUpdate(changes)) setError("");
        else setError("Invalid dimensions, overlapping openings, or insufficient wall clearance.");
      }} style={{ background: "#0f766e", color: "white", border: 0, padding: 10, borderRadius: 4 }}>Apply changes</button>
      <button type="button" onClick={onDelete} style={{ color: "#b91c1c", background: "transparent", border: "1px solid #e0b4b4", padding: 9, borderRadius: 4 }}>Delete opening</button>
    </div>
  );
}
