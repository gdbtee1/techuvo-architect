import { useMemo, useState } from "react";
import models from "../../data/techuvoDownloadedObjects.json";
import { useArchitectStore } from "../../store/useArchitectStore";
import "./DownloadedObjectsCatalog.css";

const categories = ["All", "Furniture", "Bedroom", "Lighting", "Landscape", "Decor & Other"];

export default function DownloadedObjectsCatalog() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const addSceneObject = useArchitectStore((state) => state.addSceneObject);
  const walls = useArchitectStore((state) => state.plan.walls);
  const items = useMemo(() => models.filter((item) =>
    (category === "All" || item.category === category) &&
    (item.name.toLowerCase().includes(query.toLowerCase()) || item.id.toLowerCase().includes(query.toLowerCase()))
  ), [category, query]);
  function add(id: string) {
    const coordinates = walls.flatMap((wall) => [wall.start, wall.end]);
    const x = coordinates.length ? (Math.min(...coordinates.map((point) => point.x)) + Math.max(...coordinates.map((point) => point.x))) / 2 : 0;
    const y = coordinates.length ? (Math.min(...coordinates.map((point) => point.y)) + Math.max(...coordinates.map((point) => point.y))) / 2 : 0;
    addSceneObject(`library.${id}`, { x, y });
  }
  return (
    <section className="techuvo-downloaded-library" aria-label="Downloaded 3D model library">
      <h3>3D Objects Library <small>{models.length} models</small></h3>
      <p>Select an object to add it near the center of the floor plan. Fine-tune position and scale in Object Properties.</p>
      <input aria-label="Search downloaded objects" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search sofas, chandeliers, plants…" />
      <select aria-label="Filter object category" value={category} onChange={(event) => setCategory(event.target.value)}>
        {categories.map((item) => <option key={item} value={item}>{item}</option>)}
      </select>
      <div className="techuvo-downloaded-list">
        {items.map((item) => <button type="button" key={item.id} onClick={() => add(item.id)} title={`Add ${item.name} to the design`}>
          <span className="techuvo-object-icon">{item.category === "Lighting" ? "✦" : item.category === "Landscape" ? "♧" : "▣"}</span>
          <span><strong>{item.name}</strong><small>{item.category}</small></span><span aria-hidden="true">＋</span>
        </button>)}
      </div>
      {items.length === 0 && <p>No matching objects.</p>}
    </section>
  );
}
