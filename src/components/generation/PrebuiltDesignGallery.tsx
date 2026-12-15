import { useState } from "react";
import "./PrebuiltDesignGallery.css";

export type PrebuiltChoice = {
  kind: "compact" | "family" | "luxury" | "agricultural" | "optimized-luxury" | "curated-residence" | "spacious-luxury" | "two-story-estate";
  bedrooms: number;
  bathrooms: number;
  seed: number;
};

const OPTIONS = [
  { kind: "compact", title: "One-bedroom home", description: "Compact residence with a living area, bedroom and bathroom.", category: "Residential" },
  { kind: "family", title: "Family residence", description: "Editable two- to four-bedroom procedural home with rooms and openings.", category: "Residential" },
  { kind: "two-story-estate", title: "Two-Story Luxury Estate", description: "Editable two-level estate with grand foyer, stair hall, upper gallery and private suites.", category: "Residential" },
  { kind: "spacious-luxury", title: "Spacious Luxury Residence", description: "Open-concept 4BR / 3BA luxury home with spacious rooms, elevated ceilings and editable architecture.", category: "Experimental" },
  { kind: "curated-residence", title: "Curated 4BR / 3BA Residence", description: "Experimental single-story home with furnished rooms, connected circulation and editable architecture.", category: "Experimental" },
  { kind: "optimized-luxury", title: "Optimized Luxury — Experimental", description: "Experimental 4–5 bedroom luxury layouts with optimized circulation and verified essential fixtures.", category: "Experimental" },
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
  const maxBedrooms = kind === "luxury" || kind === "optimized-luxury" ? 6 : 4;
  const maxBathrooms = kind === "luxury" || kind === "optimized-luxury" ? 5 : 3;
  const fixed = kind === "two-story-estate" || kind === "compact" || kind === "agricultural" || kind === "curated-residence" || kind === "spacious-luxury";
  const optimized = kind === "optimized-luxury";
  return <div className="techuvo-prebuilt-overlay" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="techuvo-prebuilt" role="dialog" aria-modal="true" aria-label="Choose a prebuilt design" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <header className="techuvo-prebuilt-header"><div><small>TECHUVO ARCHITECT</small><h2>Start with a complete design</h2><p>Choose a building to generate, then edit its walls, rooms, roof and finishes in the studio.</p></div><button onClick={onClose} aria-label="Close prebuilt gallery">×</button></header>
      <div className="techuvo-prebuilt-grid">{OPTIONS.map(item => <button type="button" key={item.kind} className={kind === item.kind ? "selected" : ""} onClick={() => {setKind(item.kind);setBedrooms(item.kind === "compact" ? 1 : (item.kind === "curated-residence" || item.kind === "spacious-luxury") ? 4 : (item.kind === "luxury" || item.kind === "optimized-luxury") ? 4 : 3);setBathrooms(item.kind === "compact" ? 1 : (item.kind === "curated-residence" || item.kind === "spacious-luxury") ? 3 : (item.kind === "luxury" || item.kind === "optimized-luxury") ? 3 : 2);}}><small>{item.category}</small><strong>{item.title}</strong><span>{item.description}</span></button>)}</div>
      <div className="techuvo-prebuilt-options"><div><strong>{selected.title}</strong><p>{fixed ? "This template has fixed starting dimensions. Modify it after generation." : "Choose the room count for your editable starting layout."}</p></div>
        {!fixed && <><label>Bedrooms <select value={Math.min(bedrooms,maxBedrooms)} onChange={e=>{const n=Number(e.target.value);setBedrooms(n);if(optimized)setBathrooms(n-1);}}>{(optimized ? [4,5] : Array.from({length:maxBedrooms},(_,i)=>i+1)).map(n=><option key={n} value={n}>{n}</option>)}</select></label><label>Bathrooms <select value={Math.min(bathrooms,maxBathrooms)} onChange={e=>{const n=Number(e.target.value);setBathrooms(n);if(optimized)setBedrooms(n+1);}}>{(optimized ? [3,4] : Array.from({length:maxBathrooms},(_,i)=>i+1)).map(n=><option key={n} value={n}>{n}</option>)}</select></label><label>Layout variation <input type="number" min={0} max={999999} step={1} value={seed} onChange={e=>setSeed(Math.max(0,Math.min(999999,Number(e.target.value)||0)))}/></label></>}
      </div>
      <footer><p>Your current design will be downloaded as JSON before it is replaced in the workspace. These are editable concept layouts, not construction-ready plans. AI prompting is a future feature.</p><div><button type="button" onClick={onClose}>Cancel</button><button type="button" className="primary" onClick={()=>onCreate({kind,bedrooms:(kind === "curated-residence" || kind === "spacious-luxury") ? 4 :fixed?1:Math.min(bedrooms,maxBedrooms),bathrooms:(kind === "curated-residence" || kind === "spacious-luxury") ? 3 :fixed?1:Math.min(bathrooms,maxBathrooms),seed})}>Generate editable design</button></div></footer>
    </section>
  </div>;
}
