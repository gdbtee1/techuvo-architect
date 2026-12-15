import { useState } from "react";
import "./PrebuiltDesignGallery.css";

export type PrebuiltChoice = {
  kind: "compact" | "family" | "luxury" | "agricultural";
  bedrooms: number;
  bathrooms: number;
  seed: number;
};

const OPTIONS = [
  { kind: "compact", title: "One-bedroom home", description: "Compact residence with a living area, bedroom and bathroom.", category: "Residential" },
  { kind: "family", title: "Family residence", description: "Editable two- to four-bedroom procedural home with rooms and openings.", category: "Residential" },
  { kind: "luxury", title: "Luxury residence", description: "Large editable home with configurable bedrooms and bathrooms.", category: "Residential" },
  { kind: "agricultural", title: "Agricultural facility", description: "Constructed facility template with editable walls and layout.", category: "Facilities" },
] as const;

export default function PrebuiltDesignGallery({ onClose, onCreate }: {
  onClose: () => void;
  onCreate: (choice: PrebuiltChoice) => void;
}) {
  const [kind, setKind] = useState<PrebuiltChoice["kind"]>("family");
  const [bedrooms, setBedrooms] = useState(3);
  const [bathrooms, setBathrooms] = useState(2);
  const [seed, setSeed] = useState(42);
  const selected = OPTIONS.find((item) => item.kind === kind)!;
  const maxBedrooms = kind === "luxury" ? 6 : 4;
  const maxBathrooms = kind === "luxury" ? 5 : 3;
  const fixed = kind === "compact" || kind === "agricultural";
  return <div className="techuvo-prebuilt-overlay" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="techuvo-prebuilt" role="dialog" aria-modal="true" aria-label="Choose a prebuilt design" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <header className="techuvo-prebuilt-header"><div><small>TECHUVO ARCHITECT</small><h2>Start with a complete design</h2><p>Choose a building to generate, then edit its walls, rooms, roof and finishes in the studio.</p></div><button onClick={onClose} aria-label="Close prebuilt gallery">×</button></header>
      <div className="techuvo-prebuilt-grid">{OPTIONS.map(item => <button type="button" key={item.kind} className={kind === item.kind ? "selected" : ""} onClick={() => {setKind(item.kind);setBedrooms(item.kind === "compact" ? 1 : item.kind === "luxury" ? 4 : 3);setBathrooms(item.kind === "compact" ? 1 : item.kind === "luxury" ? 3 : 2);}}><small>{item.category}</small><strong>{item.title}</strong><span>{item.description}</span></button>)}</div>
      <div className="techuvo-prebuilt-options"><div><strong>{selected.title}</strong><p>{fixed ? "This template has fixed starting dimensions. Modify it after generation." : "Choose the room count for your editable starting layout."}</p></div>
        {!fixed && <><label>Bedrooms <select value={Math.min(bedrooms,maxBedrooms)} onChange={e=>setBedrooms(Number(e.target.value))}>{Array.from({length:maxBedrooms},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label><label>Bathrooms <select value={Math.min(bathrooms,maxBathrooms)} onChange={e=>setBathrooms(Number(e.target.value))}>{Array.from({length:maxBathrooms},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label><label>Layout variation <input type="number" min={0} max={999999} step={1} value={seed} onChange={e=>setSeed(Math.max(0,Math.min(999999,Number(e.target.value)||0)))}/></label></>}
      </div>
      <footer><p>Your current design will be downloaded as JSON before it is replaced in the workspace. These are editable concept layouts, not construction-ready plans. AI prompting is a future feature.</p><div><button type="button" onClick={onClose}>Cancel</button><button type="button" className="primary" onClick={()=>onCreate({kind,bedrooms:fixed?1:Math.min(bedrooms,maxBedrooms),bathrooms:fixed?1:Math.min(bathrooms,maxBathrooms),seed})}>Generate editable design</button></div></footer>
    </section>
  </div>;
}
