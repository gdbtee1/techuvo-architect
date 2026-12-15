import { useState } from "react";
import MaterialLibraryBrowser from "../inspector/MaterialLibraryBrowser";
import { useArchitectStore } from "../../store/useArchitectStore";
import { WALL_FINISHES } from "../../data/architecturalMaterials";
import type { Wall, WallMaterialId,WallFaceSideV73O,WallPaintScopeV73O } from "../../types/architecture";
import {previewWallPaintV73O} from '../../engine/geometry/roomWallFinishesV73O';

function getLength(wall: Wall) {
  return Math.hypot(
    wall.end.x - wall.start.x,
    wall.end.y - wall.start.y,
  );
}

export default function WallProperties() {
  const selectedWallId = useArchitectStore((s) => s.selectedWallId);
  const walls = useArchitectStore((s) => s.plan.walls);
  const updateWall = useArchitectStore((s) => s.updateWall);
  const applyWallMaterialV73O=useArchitectStore(s=>s.applyWallMaterialV73O);

  const wall = walls.find((item) => item.id === selectedWallId) ?? null;

  if (!wall) return null;

  return (
    <WallPropertiesForm
      key={[wall.id, wall.start.x, wall.start.y, wall.end.x, wall.end.y, wall.thickness, wall.height].join(":")}
      wall={wall}
      updateWall={updateWall}
      applyWallMaterialV73O={applyWallMaterialV73O}
      walls={walls}
    />
  );
}

function WallPropertiesForm({
  wall,
  updateWall,
  applyWallMaterialV73O,
  walls,
}: {
  wall: Wall;
  updateWall: (id: string, changes: Partial<Wall>) => void;
  applyWallMaterialV73O:(id:string,side:WallFaceSideV73O,finish:WallMaterialId,scope?:WallPaintScopeV73O)=>number;
  walls:Wall[];
}) {
  const [browseMaterials,setBrowseMaterials]=useState(false);
  const [faceSideV73O,setFaceSideV73O]=useState<WallFaceSideV73O>('positive');
  const [scopeV73O,setScopeV73O]=useState<WallPaintScopeV73O>('auto');
  const finishPreviewV73O=previewWallPaintV73O(walls,wall.id,faceSideV73O,scopeV73O);
  const positiveFaceInfoV73O=previewWallPaintV73O(walls,wall.id,'positive');
  const negativeFaceInfoV73O=previewWallPaintV73O(walls,wall.id,'negative');
  function applyFaceFinish(id:WallMaterialId){applyWallMaterialV73O(wall.id,faceSideV73O,id,scopeV73O);}
  function setFinish(event: React.ChangeEvent<HTMLSelectElement>) {applyFaceFinish(event.target.value as WallMaterialId);}

  function toggleCurve() {
    if (wall.curveControl) {
      updateWall(wall.id, {curveControl: undefined});
      return;
    }
    const midX = (wall.start.x + wall.end.x) / 2;
    const midY = (wall.start.y + wall.end.y) / 2;
    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const len = Math.hypot(dx,dy) || 1;
    updateWall(wall.id, {curveControl: {x:midX-dy/len*Math.min(len*0.3,1.5),y:midY+dx/len*Math.min(len*0.3,1.5)}});
  }
  const [length, setLength] = useState(() => getLength(wall).toFixed(3));
  const [thickness, setThickness] = useState(() => wall.thickness.toString());
  const [height, setHeight] = useState(() => wall.height.toString());
  /* TECHUVO_PRECISE_WALL_COORDINATES_V1 */
  const [startX, setStartX] = useState(() => wall.start.x.toFixed(3));
  const [startY, setStartY] = useState(() => wall.start.y.toFixed(3));
  const [endX, setEndX] = useState(() => wall.end.x.toFixed(3));
  const [endY, setEndY] = useState(() => wall.end.y.toFixed(3));
  const [message, setMessage] = useState("");
  /* TECHUVO_WALL_INSPECTOR_AUTO_OPEN_V1 */
  const [expanded, setExpanded] = useState(true);

  /* TECHUVO_PRECISION_WALL_EDITOR_V2 */
  const [editMode, setEditMode] = useState<"coordinates" | "length">(
    "coordinates"
  );

  function resetFields() {
    setStartX(wall.start.x.toFixed(3));
    setStartY(wall.start.y.toFixed(3));
    setEndX(wall.end.x.toFixed(3));
    setEndY(wall.end.y.toFixed(3));
    setLength(getLength(wall).toFixed(3));
    setThickness(wall.thickness.toString());
    setHeight(wall.height.toString());
    setMessage("");
  }

  function changeMode(mode: "coordinates" | "length") {
    resetFields();
    setEditMode(mode);
  }


  function applyChanges() {
    const parse = (value: string) =>
      value.trim() === "" ? NaN : Number(value);

    const sx = parse(startX);
    const sy = parse(startY);
    const ex = parse(endX);
    const ey = parse(endY);
    const requestedLength = parse(length);
    const nextThickness = parse(thickness);
    const nextHeight = parse(height);

    if (
      !Number.isFinite(nextThickness) ||
      !Number.isFinite(nextHeight) ||
      nextThickness < 0.05 ||
      nextThickness > 5 ||
      nextHeight < 0.1 ||
      nextHeight > 100
    ) {
      setMessage("Enter valid wall thickness and height.");
      return;
    }

    let start = { ...wall.start };
    let end: Wall["end"];

    if (editMode === "coordinates") {
      if (![sx, sy, ex, ey].every(Number.isFinite)) {
        setMessage("Enter valid start and end coordinates.");
        return;
      }

      start = { x: sx, y: sy };
      end = { x: ex, y: ey };

      const distance = Math.hypot(ex - sx, ey - sy);
      if (distance < 0.1 || distance > 1000) {
        setMessage("Wall length must be between 0.1 and 1000 meters.");
        return;
      }
    } else {
      if (
        !Number.isFinite(requestedLength) ||
        requestedLength < 0.1 ||
        requestedLength > 1000
      ) {
        setMessage("Enter a length between 0.1 and 1000 meters.");
        return;
      }

      const dx = wall.end.x - wall.start.x;
      const dy = wall.end.y - wall.start.y;
      const currentLength = Math.hypot(dx, dy);

      if (currentLength < 0.001) {
        setMessage("Cannot resize a wall with invalid geometry.");
        return;
      }

      end = {
        x: wall.start.x + (dx / currentLength) * requestedLength,
        y: wall.start.y + (dy / currentLength) * requestedLength,
      };
    }

    const before = useArchitectStore.getState().plan.walls.find(
      (item) => item.id === wall.id
    );

    if (!before) {
      setMessage("The selected wall no longer exists.");
      return;
    }

    const unchanged =
      before.start.x === start.x &&
      before.start.y === start.y &&
      before.end.x === end.x &&
      before.end.y === end.y &&
      before.thickness === nextThickness &&
      before.height === nextHeight;

    if (unchanged) {
      setMessage("No changes to apply.");
      return;
    }

    updateWall(wall.id, {
      start,
      end,
      thickness: nextThickness,
      height: nextHeight,
    });

    const after = useArchitectStore.getState().plan.walls.find(
      (item) => item.id === wall.id
    );

    if (
      !after ||
      Math.abs(after.start.x - start.x) > 0.00001 ||
      Math.abs(after.start.y - start.y) > 0.00001 ||
      Math.abs(after.end.x - end.x) > 0.00001 ||
      Math.abs(after.end.y - end.y) > 0.00001 ||
      after.thickness !== nextThickness ||
      after.height !== nextHeight
    ) {
      setMessage("Update rejected by geometry validation.");
      return;
    }

    setStartX(after.start.x.toFixed(3));
    setStartY(after.start.y.toFixed(3));
    setEndX(after.end.x.toFixed(3));
    setEndY(after.end.y.toFixed(3));
    setLength(getLength(after).toFixed(3));
    setThickness(after.thickness.toString());
    setHeight(after.height.toString());
    setMessage("Wall updated.");
  }

  const fieldStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "8px 9px",
    border: "1px solid #d7e0da",
    borderRadius: 6,
    fontSize: 13,
    color: "#17251d",
    background: "#fff",
  };

  return (
    <details
      open={expanded}
      aria-label="Wall properties"
      style={{
        position: "relative",
        width: "100%",
        boxSizing: "border-box",
        padding: 14,
        border: "1px solid #d7e0da",
        borderRadius: 10,
        background: "#fff",
        color: "#17251d",
        boxShadow: "0 4px 18px rgba(15, 35, 23, 0.12)",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <summary
        onClick={(event) => {
          event.preventDefault();
          setExpanded((value) => !value);
        }}
        style={{ cursor: "pointer", fontSize: 14, fontWeight: 700 }}
      >
        Wall Properties
      </summary>
      <label style={{display:"grid",gap:6,margin:"12px 0",fontSize:12,fontWeight:600}}>
        Wall side
        <select aria-label="Wall finish side" value={faceSideV73O} onChange={event=>setFaceSideV73O(event.target.value as WallFaceSideV73O)}>
          <option value="positive">{positiveFaceInfoV73O.scope==='room'?'Room-facing':positiveFaceInfoV73O.scope==='exterior'?'Exterior-facing':'Unassigned'} · Face A</option>
          <option value="negative">{negativeFaceInfoV73O.scope==='room'?'Room-facing':negativeFaceInfoV73O.scope==='exterior'?'Exterior-facing':'Unassigned'} · Face B</option>
        </select>
        Apply to
        <select aria-label="Wall material coverage" value={scopeV73O} onChange={event=>setScopeV73O(event.target.value as WallPaintScopeV73O)}>
          <option value="auto">Automatic · room or exterior</option>
          <option value="room">Faces facing this room</option>
          <option value="exterior">Outside of building</option>
          <option value="face">This wall face only</option>
        </select>
        <span style={{fontSize:11,fontWeight:400}}>{finishPreviewV73O.reason} · {finishPreviewV73O.targetIds.length} wall(s)</span>
        Wall face finish
        <select aria-label="Wall material" value={wall.faceFinishesV73O?.[faceSideV73O] ?? wall.materialId ?? "plaster-white"} onChange={setFinish}
          style={{padding:10,borderRadius:6,border:"1px solid #d4ded8",background:"#fff",color:"#21352b",maxWidth:"100%"}}>
          {(wall.faceFinishesV73O?.[faceSideV73O]??wall.materialId)?.startsWith("library:")&&<option value={wall.faceFinishesV73O?.[faceSideV73O]??wall.materialId}>{(wall.faceFinishesV73O?.[faceSideV73O]??wall.materialId)?.slice(8).replaceAll("_"," ")}</option>}
          {WALL_FINISHES.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="button" onClick={()=>setBrowseMaterials(v=>!v)} style={{padding:9,cursor:"pointer",width:"100%",marginTop:8}}>Browse scanned materials</button>
        {browseMaterials&&<MaterialLibraryBrowser target="wall" onSelect={id=>applyFaceFinish(id as WallMaterialId)} onClose={()=>setBrowseMaterials(false)}/>}
      </label>
      <button type="button" onClick={toggleCurve} style={{padding:"9px 12px",marginBottom:10,background:"#0f766e",color:"white",border:0,borderRadius:5,cursor:"pointer"}}>
        {wall.curveControl ? "Straighten wall" : "Convert to Curve"}
      </button>
      {wall.curveControl && <div style={{fontSize:11,marginBottom:8}}>Drag the teal control point in 2D to reshape the curve. Openings are not supported on curved walls yet.</div>}

      <div style={{ marginTop: 4, marginBottom: 12, fontSize: 11, color: "#64746a" }}>
        Edit dimensions in meters
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          {(["coordinates", "length"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={editMode === mode}
              onClick={() => changeMode(mode)}
              style={{
                padding: "9px 6px",
                border: "1px solid #d7e0da",
                borderRadius: 6,
                background: editMode === mode ? "#164f41" : "#fff",
                color: editMode === mode ? "#fff" : "#17251d",
                fontWeight: 700,
                fontSize: 11,
                cursor: "pointer",
              }}
            >
              {mode === "coordinates" ? "Coordinates" : "Length"}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 11, color: "#64746a", lineHeight: 1.5 }}>
          {editMode === "coordinates"
            ? "Set exact endpoints. Length updates automatically."
            : "Resize from the starting point, preserving direction."}
        </div>

        {editMode === "coordinates" && (
        <div style={{ fontSize: 11, fontWeight: 700, color: "#64746a" }}>
          POSITION — METERS
        </div>
        )}
        {editMode === "coordinates" && ([
          ["Start X", startX, setStartX],
          ["Start Y", startY, setStartY],
          ["End X", endX, setEndX],
          ["End Y", endY, setEndY],
        ] as const).map(([label, value, setter]) => (
          <label
            key={label}
            style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600 }}
          >
            {label}
            <input
              type="number"
              step="0.001"
              value={value}
              onChange={(event) => setter(event.target.value)}
              style={fieldStyle}
            />
          </label>
        ))}

        {editMode === "length" && (
        <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600 }}>
          Length (m)
          <input
            aria-label="Wall length in meters"
            type="number"
            min="0.1"
            max="1000"
            step="0.05"
            value={length}
            onChange={(event) => setLength(event.target.value)}
            style={fieldStyle}
          />
        </label>
        )}

        <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600 }}>
          Thickness (m)
          <input
            aria-label="Wall thickness in meters"
            type="number"
            min="0.05"
            max="5"
            step="0.01"
            value={thickness}
            onChange={(event) => setThickness(event.target.value)}
            style={fieldStyle}
          />
        </label>

        <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600 }}>
          Height (m)
          <input
            aria-label="Wall height in meters"
            type="number"
            min="0.1"
            max="100"
            step="0.1"
            value={height}
            onChange={(event) => setHeight(event.target.value)}
            style={fieldStyle}
          />
        </label>

        <button
          type="button"
          onClick={applyChanges}
          style={{
            padding: "10px 12px",
            border: 0,
            borderRadius: 6,
            background: "#164f41",
            color: "#fff",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Apply changes
        </button>
        <button
          type="button"
          onClick={resetFields}
          style={{
            padding: "9px 12px",
            border: "1px solid #d7e0da",
            borderRadius: 6,
            background: "#fff",
            color: "#17251d",
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Reset changes
        </button>

        {message && (
          <div role="status" style={{ fontSize: 11, lineHeight: 1.5, color: message === "Wall updated." ? "#166534" : "#b45309" }}>
            {message}
          </div>
        )}
      </div>
    </details>
  );
}
