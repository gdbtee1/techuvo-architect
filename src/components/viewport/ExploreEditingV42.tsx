import {useEffect as useEstimateEffectV20} from "react";
import {compareFinishV20} from "../../engine/estimating/budgetScenariosV8020";
import {readEstimateV18} from "../../engine/estimating/estimatePersistenceV8018";
import "../estimating/BudgetEstimateV8020.css";
import "./MobileSurfaceEditorV52B.css";
import type {SurfaceFinishV27} from "../../types/architecture";
import {SURFACE_FINISHES_V27} from "../../engine/lighting/surfaceFinishV8016B27";
/** Explore-to-edit bridge: one pointer gesture is one validated plan transaction.
 * Rendered only when the pointer is unlocked and 3D Edit is explicitly enabled.
 * Geometry remains owned by the existing FloorPlan/Zustand store.
 */
import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useArchitectStore } from "../../store/useArchitectStore";
import { WALL_FINISHES, FLOOR_FINISHES } from "../../data/architecturalMaterials";
import type { Opening, Wall, WallMaterialId, FloorMaterialId,WallFaceSideV73O,WallPaintScopeV73O } from "../../types/architecture";
import {previewWallPaintV73O,oppositeFaceV73O} from '../../engine/geometry/roomWallFinishesV73O';
import {
  openingDragCandidateV42, validOpeningCandidateV42,
  wallLengthV42, wallResizeCandidateV42,
  type OpeningDimensionsV42, type OpeningHandleV42,
} from "../../engine/geometry/exploreEditConstraintsV42";
import MaterialLibraryBrowser from "../inspector/MaterialLibraryBrowser";
import {StaircaseControlsV47,StaircaseCatalogV47} from "../editor/StaircaseControlsV47";
import SlabOpeningControlsV73K from '../editor/SlabOpeningControlsV73K';
import SlabCut3DControlsV73Q3 from '../editor/SlabCut3DControlsV73Q3';
import WallSculptControlsV73Q7 from '../editor/WallSculptControlsV73Q7';
import {useSlabCutDrawV73Q3} from '../../store/useSlabCutDrawV73Q3';
import {CEILING_FINISHES_V44,SLAB_FINISHES_V44,surfaceAppearanceV44} from "../../engine/geometry/buildingSurfaceFinishesV44";
import {dragWindowVertexV43,windowPointsV43,windowPresetV43,matchingWindowPresetV43,insertWindowVertexV43,removeWindowVertexV43,WINDOW_PRESET_LABELS_V43,type WindowPresetV43} from "../../engine/geometry/windowShapeV43";

type DragV42 =
  | { kind: "opening"; id: string; levelId: string; handle: OpeningHandleV42; original: Opening; wall: Wall; elevation: number; siblings: Opening[] }
  | { kind: "wall-length" | "wall-height"; id: string; levelId: string; original: Wall; elevation: number; openings: Opening[] }
  | {kind:"window-vertex"; id:string; levelId:string; vertexIndex:number; original:Opening; wall:Wall; elevation:number};
type PreviewV42 =
  | { kind: "opening"; id: string; dimensions: OpeningDimensionsV42 }
  | { kind: "wall"; id: string; end?: Wall["end"]; height?: number }
  | {kind:"window-vertex";id:string;points:Opening["shapePoints"]};

function wallPointFromRay(ray: THREE.Ray, wall: Wall, elevation: number): { along: number; height: number } | null {
  const length = wallLengthV42(wall);
  if (length < 1e-5) return null;
  const ux = (wall.end.x - wall.start.x) / length;
  const uz = (wall.end.y - wall.start.y) / length;
  const normal = new THREE.Vector3(-uz, 0, ux);
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, new THREE.Vector3(wall.start.x, elevation, wall.start.y));
  const point = ray.intersectPlane(plane, new THREE.Vector3());
  if (!point) return null;
  return { along: (point.x - wall.start.x) * ux + (point.z - wall.start.y) * uz, height: point.y - elevation };
}

function openingPickShapeV43(opening:Opening):THREE.Shape {
  const shape=new THREE.Shape();
  const pts=windowPointsV43(opening);
  pts.forEach((p,i)=>{
    const x=(p.x-0.5)*opening.width,y=(p.y-0.5)*opening.height;
    if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);
  });
  shape.closePath();return shape;
}

function SelectableWallV42({wall, openings, elevation, levelId, selected, selectedOpeningId, select, beginDrag, moveDrag, endDrag, preview}: {
  wall: Wall; openings: Opening[]; elevation: number; levelId: string;
  selected: boolean; selectedOpeningId: string | null;
  select: (levelId: string, kind: "wall" | "opening", id: string, side?:WallFaceSideV73O) => void;
  beginDrag: (drag: DragV42, event: ThreeEvent<PointerEvent>) => void;
  moveDrag: (event: ThreeEvent<PointerEvent>) => void;
  endDrag: (event: ThreeEvent<PointerEvent>) => void;
  preview: PreviewV42 | null;
}) {
  const length = wallLengthV42(wall);
  if (length < 0.1) return null;
  const rotation = -Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x);
  const visibleWallHeight = preview?.kind === "wall" && preview.id === wall.id ? (preview.height ?? wall.height) : wall.height;
  const currentEnd = preview?.kind === "wall" && preview.id === wall.id && preview.end ? preview.end : wall.end;
  const previewLength = Math.hypot(currentEnd.x - wall.start.x, currentEnd.y - wall.start.y);
  const front = Math.max(0.1, wall.thickness / 2 + 0.06);
  const passive = <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />;
  const handles = (x: number, y: number, handle: DragV42, name: string) => (
    <mesh
      key={name}
      position={[x, y, front + 0.14]}
      onPointerDown={event => beginDrag(handle, event)}
      onClick={event => event.stopPropagation()}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      renderOrder={999}
    >
      <sphereGeometry args={[0.115, 12, 10]} />
      <meshBasicMaterial color="#00c9dd" depthTest={false} />
    </mesh>
  );
  return <group position={[(wall.start.x + wall.end.x) / 2, elevation, (wall.start.y + wall.end.y) / 2]} rotation={[0,rotation,0]}>
    {/* Two-sided pickable front/back faces, independent of PBR/GLB materials. */}
    {[-1, 1].map(sign => <mesh key={`wall-${sign}`} position={[0, wall.height / 2, sign * front]}
      onClick={event => { event.stopPropagation(); select(levelId,"wall",wall.id,sign>0?"positive":"negative"); }}>
      <planeGeometry args={[length,wall.height]} />
      {passive}
    </mesh>)}
    {openings.filter(o => o.wallId === wall.id).flatMap(opening => {
      const displayed = preview?.kind === "opening" && preview.id === opening.id ? preview.dimensions : opening;
      const x = displayed.offset - length / 2;
      const y = displayed.sillHeight + displayed.height / 2;
      const selectedOpening = selectedOpeningId === opening.id;
      const pickOpening = preview?.kind === "window-vertex" && preview.id === opening.id
        ? {...opening,...displayed,shapePoints:preview.points} : {...opening,...displayed};
      return [
        ...[-1,1].map(sign => <mesh key={`opening-${opening.id}-${sign}`} position={[x,y,sign*(front+0.025)]}
          onClick={event => { event.stopPropagation(); select(levelId,"opening",opening.id); }}>
          {opening.type==='window' && opening.shapePoints?.length ?
            <shapeGeometry args={[openingPickShapeV43(pickOpening)]} /> :
            <planeGeometry args={[displayed.width,displayed.height]} />}
          {passive}
        </mesh>),
        selectedOpening ? <group key={`controls-${opening.id}`}>
          <mesh position={[x,y,front+0.08]}>
            {opening.type==='window' && opening.shapePoints?.length ?
              <shapeGeometry args={[openingPickShapeV43(pickOpening)]}/> :
              <planeGeometry args={[displayed.width,displayed.height]}/>}
            <meshBasicMaterial color="#00d2e0" transparent opacity={0.12} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          {(["move", "width", "height", ...(opening.type === "window" ? ["sill"] : [])] as OpeningHandleV42[]).map(handle => {
            const hx = handle === "width" ? x + displayed.width / 2 : x;
            const hy = handle === "height" ? displayed.sillHeight + displayed.height : handle === "sill" ? displayed.sillHeight : y;
            return handles(hx, hy, {kind:"opening", id:opening.id, levelId, handle, original:opening,wall,elevation,siblings:openings}, `${opening.id}-${handle}`);
          })}
          {opening.type === "window" && opening.shapePoints?.length && (preview?.kind === "window-vertex" && preview.id === opening.id && preview.points ? preview.points : windowPointsV43(opening)).map((pt,index)=>
            handles(x+(pt.x-0.5)*displayed.width,displayed.sillHeight+pt.y*displayed.height,
              {kind:"window-vertex",id:opening.id,levelId,vertexIndex:index,original:opening,wall,elevation},
              `${opening.id}-vertex-${index}`))}
        </group> : null,
      ];
    })}
    {selected && !wall.curveControl && <group>
      <mesh position={[0,visibleWallHeight/2,front+0.025]}>
        <planeGeometry args={[previewLength,visibleWallHeight]} />
        <meshBasicMaterial color="#00d2e0" transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {handles(previewLength-length/2, Math.min(1.25, visibleWallHeight/2), {kind:"wall-length",id:wall.id,levelId,original:wall,elevation,openings},"wall-length")}
      {handles(0,visibleWallHeight, {kind:"wall-height",id:wall.id,levelId,original:wall,elevation,openings},"wall-height")}
    </group>}
  </group>;
}

export function ExploreSelectionSurfacesV42({ onFeedback }: {onFeedback:(value:string)=>void}) {
  const plan = useArchitectStore(s=>s.plan);
  const selectedWallId = useArchitectStore(s=>s.selectedWallId);
  const selectedOpeningId = useArchitectStore(s=>s.selectedOpeningId);
  const switchLevel = useArchitectStore(s=>s.switchLevel);
  const selectWall = useArchitectStore(s=>s.selectWall);
  const selectOpening = useArchitectStore(s=>s.selectOpening);
  const [preview,setPreview] = useState<PreviewV42|null>(null);
  const drag = useRef<DragV42|null>(null);
  const editingLevels = plan.levels?.length ? plan.levels.map(level => ({
    id:level.id, elevation:level.elevation,
    walls:level.id===plan.activeLevelId?plan.walls:level.walls,
    openings:level.id===plan.activeLevelId?plan.openings:level.openings,
  })) : [{id:"single",elevation:0,walls:plan.walls,openings:plan.openings}];
  function select(levelId:string,kind:"wall"|"opening",id:string,side:WallFaceSideV73O="positive") {
    if (plan.activeLevelId && levelId!==plan.activeLevelId) switchLevel(levelId);
    if(kind==="wall") selectWall(id,side); else selectOpening(id);
    setPreview(null);
    onFeedback("");
  }
  // Fiber augments its event target with pointer-capture methods, although the
  // public target type is EventTarget | null. Feature-test rather than assume
  // this is a DOM Element (a Three.js Mesh is not an HTMLElement).
  type FiberCaptureTarget = EventTarget & {
    setPointerCapture?: (pointerId: number) => void;
    hasPointerCapture?: (pointerId: number) => boolean;
    releasePointerCapture?: (pointerId: number) => void;
  };
  function captureTarget(event: ThreeEvent<PointerEvent>): FiberCaptureTarget | null {
    return (event.target as FiberCaptureTarget | null) ?? null;
  }
  function beginDrag(value:DragV42,event:ThreeEvent<PointerEvent>) {
    event.stopPropagation();
    drag.current=value;
    captureTarget(event)?.setPointerCapture?.(event.pointerId);
  }
  function moveDrag(event:ThreeEvent<PointerEvent>) {
    const current=drag.current;
    if(!current)return;
    event.stopPropagation();
    const hit=wallPointFromRay(event.ray,current.kind==="opening"||current.kind==="window-vertex"?current.wall:current.original,current.elevation);
    if(!hit)return;
    if(current.kind==="window-vertex"){
      const points=dragWindowVertexV43(current.original,current.vertexIndex,hit.along,hit.height);
      if(points)setPreview({kind:"window-vertex",id:current.id,points});
    }else if(current.kind==="opening"){
      const dims=openingDragCandidateV42(current.original,current.handle,hit.along,hit.height);
      if(validOpeningCandidateV42(current.wall,current.original,dims,current.siblings)){
        setPreview({kind:"opening",id:current.id,dimensions:dims});
      }
    }else if(current.kind==="wall-length"){
      const candidate=wallResizeCandidateV42(current.original,hit.along,current.openings);
      if(candidate)setPreview({kind:"wall",id:current.id,end:candidate.end});
    }else{
      const height=Math.max(0.5,Math.min(10,hit.height));
      const tallestOpening=Math.max(0,...current.openings.filter(o=>o.wallId===current.id).map(o=>o.sillHeight+o.height));
      if(height>=tallestOpening)setPreview({kind:"wall",id:current.id,height});
    }
  }
  function endDrag(event:ThreeEvent<PointerEvent>) {
    if(!drag.current)return;
    event.stopPropagation();
    const target = captureTarget(event);
    if (target?.hasPointerCapture?.(event.pointerId)) {
      target.releasePointerCapture?.(event.pointerId);
    }
    const current=drag.current;
    drag.current=null;
    if(preview && preview.id===current.id){
      const state=useArchitectStore.getState();
      if(current.kind==="window-vertex" && preview.kind==="window-vertex"){
        if(!state.updateOpening(current.id,{shapePoints:preview.points}))onFeedback("Window cut rejected: invalid polygon or wall clearance.");
        else onFeedback("Custom window cut applied · Undo available");
      }else if(current.kind==="opening" && preview.kind==="opening"){
        if(!state.updateOpening(current.id,preview.dimensions))onFeedback("Opening edit rejected: clearance, collision or height constraint.");
        else onFeedback("Opening updated · Undo available");
      }else if(preview.kind==="wall"){
        const before=state.plan.walls.find(w=>w.id===current.id);
        if(before) {
          state.updateWall(current.id,preview.end?{end:preview.end}:{height:preview.height});
          const after=useArchitectStore.getState().plan.walls.find(w=>w.id===current.id);
          onFeedback(after!==before?"Wall updated · Undo available":"Wall edit rejected by connected-wall validation.");
        }
      }
    }
    setPreview(null);
  }
  return <group>
    {editingLevels.flatMap(level=>level.walls.map(wall=><SelectableWallV42
      key={`${level.id}-${wall.id}`} wall={wall} openings={level.openings} elevation={level.elevation} levelId={level.id}
      selected={selectedWallId===wall.id && (level.id===plan.activeLevelId||!plan.activeLevelId)}
      selectedOpeningId={level.id===plan.activeLevelId||!plan.activeLevelId?selectedOpeningId:null}
      select={select} beginDrag={beginDrag} moveDrag={moveDrag} endDrag={endDrag} preview={preview}
    />))}
  </group>;
}

function NumericEdit({label,value,apply,min=0.1,max=1000}: {label:string;value:number;apply:(value:number)=>boolean;min?:number;max?:number}){
  const [draft,setDraft]=useState(value.toFixed(2));
  const [notice,setNotice]=useState("");
  const currentValue=value.toFixed(2);
  // Remount only when the committed dimension changes; keep an in-progress draft otherwise.
  function commit() {
    const parsed=Number(draft);
    if(draft.trim()===""||!Number.isFinite(parsed)||parsed<min||parsed>max||!apply(parsed)){
      setNotice("Not a valid dimension");setDraft(currentValue);return;
    }
    setNotice("");setDraft(parsed.toFixed(2));
  }
  return <label style={{display:"grid",gap:4,fontSize:11,color:"#576c72"}}>
    {label}
    <input type="number" aria-label={label} min={min} max={max} step="0.05" value={draft}
      onChange={event=>setDraft(event.target.value)} onBlur={commit}
      onKeyDown={event=>{if(event.key==="Enter"){event.currentTarget.blur();}}}
      style={{width:"100%",padding:"7px 8px",background:"#fff",color:"#142b30",border:"1px solid #c9d6dc",borderRadius:0}} />
    {notice&&<span style={{color:"#b91c1c",fontSize:10}}>{notice}</span>}
  </label>;
}

function AdvancedExploreEditPanelV59({feedback,close,initialWallScopeV19="auto"}: {feedback:string;close:()=>void;initialWallScopeV19?:WallPaintScopeV73O}) {
  const plan=useArchitectStore(s=>s.plan);
  const selectedWallId=useArchitectStore(s=>s.selectedWallId);
  const selectedOpeningId=useArchitectStore(s=>s.selectedOpeningId);
  const selectedSpaceId=useArchitectStore(s=>s.selectedSpaceId);
  const selectedStairId=useArchitectStore(s=>s.selectedStairId);
  const selectStaircase=useArchitectStore(s=>s.selectStaircase);
  const switchStairLevel=useArchitectStore(s=>s.switchLevel);
  const selectedSurface=useArchitectStore(s=>s.selectedBuildingSurfaceV44);
  const activeSlabCutV73Q3=useSlabCutDrawV73Q3(s=>s.draft);
  const selectSurface=useArchitectStore(s=>s.selectBuildingSurfaceV44);
  const updateSurfaceFinish=useArchitectStore(s=>s.updateBuildingSurfaceFinishV44);
  const selectSpace=useArchitectStore(s=>s.selectSpace);
  const updateFloorMaterial=useArchitectStore(s=>s.updateFloorMaterial);
  const updateWall=useArchitectStore(s=>s.updateWall);
  const applyWallMaterialV73O=useArchitectStore(s=>s.applyWallMaterialV73O);
  const selectedWallFaceV73O=useArchitectStore(s=>s.selectedWallFaceV73O);
  const updateOpening=useArchitectStore(s=>s.updateOpening);
  const selectWall=useArchitectStore(s=>s.selectWall);
  const selectOpening=useArchitectStore(s=>s.selectOpening);
  const undo=useArchitectStore(s=>s.undo);
  const redo=useArchitectStore(s=>s.redo);
  const [showLibrary,setShowLibrary]=useState(false);
  const [wallFinishScopeV73O,setWallFinishScopeV73O]=useState<WallPaintScopeV73O>(initialWallScopeV19);
  const [wallFinishMessageV73O,setWallFinishMessageV73O]=useState('');
  const selectedStair=plan.levels?.flatMap(l=>l.staircases??[]).find(stair=>stair.id===selectedStairId);
  const stairChoices=(plan.levels??[]).flatMap(level=>(level.staircases??[])
    .filter(stair=>stair.visible!==false).map(stair=>({id:stair.id,name:stair.name||stair.type,levelId:level.id,levelName:level.name})));
  const wall=plan.walls.find(w=>w.id===selectedWallId);
  const finishPreviewV73O=wall?previewWallPaintV73O(plan.walls,wall.id,selectedWallFaceV73O,wallFinishScopeV73O):null;
  const positiveFaceInfoV73O=wall?previewWallPaintV73O(plan.walls,wall.id,'positive'):null;
  const negativeFaceInfoV73O=wall?previewWallPaintV73O(plan.walls,wall.id,'negative'):null;

  function closeMobileMaterialV55(){
    if(window.matchMedia("(pointer:coarse)").matches){
      setShowLibrary(false);
      useArchitectStore.getState().clearSelection();
    }
  }

  function applyFloorFinishV55(id:FloorMaterialId){
    updateFloorMaterial(id);
    closeMobileMaterialV55();
  }

  function applyFinishV73O(id:WallMaterialId){
    if(!wall)return;
    const count=applyWallMaterialV73O(wall.id,selectedWallFaceV73O,id,wallFinishScopeV73O);
    if(count>0)closeMobileMaterialV55();
    setWallFinishMessageV73O(count ? `Applied to ${count} wall${count===1?'':'s'} · Undo available` : 'No wall faces updated');
  }
  const opening=plan.openings.find(o=>o.id===selectedOpeningId);
  const selectedFloor=plan.spaces?.find(s=>s.id===selectedSpaceId);
  const selectedLevel=selectedSurface&&plan.levels?.find(l=>l.id===selectedSurface.levelId);
  const activeLevel=plan.levels?.find(l=>l.id===plan.activeLevelId)??plan.levels?.[0];
  const exposedSlabLevel=plan.levels?.find(l=>activeLevel&&l.id!==activeLevel.id&&l.elevation>activeLevel.elevation)??activeLevel;
  const owner=opening?plan.walls.find(w=>w.id===opening.wallId):null;
  const panel:CSSProperties={position:"absolute",right:16,top:62,zIndex:55,width:292,maxHeight:"calc(100% - 100px)",overflowY:"auto",background:"#f9fbfc",color:"#173138",border:"1px solid #cad7dd",padding:16,boxShadow:"0 18px 48px #0004",display:"grid",gap:12,fontSize:12};
  const selectStyle:CSSProperties={padding:8,width:"100%",background:"white",color:"#163238",border:"1px solid #c9d6dc",borderRadius:0};
  const smallBtn:CSSProperties={border:"1px solid #bbcbd0",background:"white",color:"#163238",padding:"7px 10px",cursor:"pointer",borderRadius:0};
  const choose=(label:string,value:string,options:{value:string;label:string}[],apply:(value:string)=>void)=><label style={{display:"grid",gap:5,fontSize:11,color:"#516870"}}>{label}<select style={selectStyle} aria-label={label} value={value} onChange={e=>apply(e.target.value)}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
  return <div
    className="techuvo-mobile-inspector-v52b"
    data-selection={Boolean(
      wall || opening || selectedFloor ||
      selectedStair || selectedLevel ||
      activeSlabCutV73Q3
    )?"true":"false"}
    style={panel} onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
      <strong style={{fontSize:14}}>3D EDIT <span style={{color:"#4e8591",fontSize:10}}>LIVE PLAN</span></strong>
      <button style={smallBtn} type="button" onClick={()=>{
      if(window.matchMedia("(pointer:coarse)").matches &&
          !activeSlabCutV73Q3) {
        useArchitectStore.getState().clearSelection();
      } else {
        close();
      }
    }}>Done</button>
    </div>
    <div className="techuvo-desktop-walk-hint-v55" style={{fontSize:11,color:"#516870"}}>WASD walks while you edit; hold the right mouse button over the 3D view to look around (or use arrow keys). Left-click selects and drags cyan handles. Immersive look is optional; Esc returns to the same uncommitted construction draft.</div>
    {activeLevel && <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>
      <button type="button" style={smallBtn} onClick={()=>selectSurface({kind:"ceiling",levelId:activeLevel.id})}>Select ceiling</button>
      {exposedSlabLevel && <button type="button" style={smallBtn} onClick={()=>selectSurface({kind:"slab",levelId:exposedSlabLevel.id})}>Select slab · {exposedSlabLevel.name}</button>}
    </div>}
    {stairChoices.length>0&&<label style={{display:"grid",gap:5,fontSize:11,color:"#516870"}}>
      Select staircase
      <select aria-label="Select staircase" style={selectStyle} value={selectedStairId??""} onChange={e=>{
        const choice=stairChoices.find(stair=>stair.id===e.target.value);
        if(choice&&plan.activeLevelId!==choice.levelId)switchStairLevel(choice.levelId);
        selectStaircase(choice?.id??null);
      }}>
        <option value="">Choose a staircase…</option>
        {stairChoices.map(stair=><option key={stair.id} value={stair.id}>{stair.name} · {stair.levelName}</option>)}
      </select>
    </label>}
    <StaircaseCatalogV47 key={plan.activeLevelId??"single"}/>
    {selectedStair ? <StaircaseControlsV47 stair={selectedStair}/> :wall ? <div key={`wall-${wall.id}`} style={{display:"grid",gap:10}}>
      <strong>Selected wall</strong>
      <label style={{display:'grid',gap:4}}>Wall side
        <select aria-label="Wall material face" style={selectStyle} value={selectedWallFaceV73O}
          onChange={event=>selectWall(wall.id,event.target.value as WallFaceSideV73O)}>
          <option value="positive">{positiveFaceInfoV73O?.scope==='room'?'Room-facing':positiveFaceInfoV73O?.scope==='exterior'?'Exterior-facing':'Unassigned'} · Face A</option>
          <option value="negative">{negativeFaceInfoV73O?.scope==='room'?'Room-facing':negativeFaceInfoV73O?.scope==='exterior'?'Exterior-facing':'Unassigned'} · Face B</option>
        </select>
      </label>
      <label style={{display:'grid',gap:4}}>Apply material to
        <select aria-label="Wall material coverage" style={selectStyle} value={wallFinishScopeV73O}
          onChange={event=>setWallFinishScopeV73O(event.target.value as WallPaintScopeV73O)}>
          <option value="auto">Automatic · room or exterior</option>
          <option value="room">All faces facing this room</option>
          <option value="exterior">Exterior side of building</option>
          <option value="face">This face only</option>
        </select>
      </label>
      <div style={{fontSize:11,color:'#4a6971'}}>{finishPreviewV73O?.reason} · {finishPreviewV73O?.targetIds.length??0} wall(s). Opposite room faces are unchanged.</div>
      {choose("Wall face material", wall.faceFinishesV73O?.[selectedWallFaceV73O]??wall.materialId??"plaster-white", [...WALL_FINISHES,{id:wall.faceFinishesV73O?.[selectedWallFaceV73O]??wall.materialId??"plaster-white",name:"Current material"}].filter((a,i,arr)=>arr.findIndex(b=>b.id===a.id)===i).map(f=>({value:f.id,label:f.name})),value=>applyFinishV73O(value as WallMaterialId))}
      <button style={smallBtn} type="button" onClick={()=>setShowLibrary(v=>!v)}>Browse scanned materials</button>
      {showLibrary&&<MaterialLibraryBrowser target="wall" onSelect={id=>{applyFinishV73O(id as WallMaterialId);setShowLibrary(false);}} onClose={()=>setShowLibrary(false)}/>}
      {wallFinishMessageV73O&&<div role="status" style={{fontSize:11,color:'#2e7360'}}>{wallFinishMessageV73O}</div>}
      <button type="button" style={smallBtn} onClick={()=>selectWall(wall.id,oppositeFaceV73O(selectedWallFaceV73O))}>Switch to opposite face</button>
      <NumericEdit key={`${wall.id}-height-${wall.height}`} label="Wall height (m)" value={wall.height} max={10} apply={value=>{
        if(plan.openings.some(o=>o.wallId===wall.id&&o.sillHeight+o.height>value))return false;
        updateWall(wall.id,{height:value});return true;
      }}/>
      <NumericEdit key={`${wall.id}-thickness-${wall.thickness}`} label="Wall thickness (m)" value={wall.thickness} min={0.05} max={2} apply={value=>{updateWall(wall.id,{thickness:value});return true;}}/>
      <NumericEdit key={`${wall.id}-length-${wallLengthV42(wall)}`} label="Wall length (m)" value={wallLengthV42(wall)} min={0.3} apply={value=>{
        const next=wallResizeCandidateV42(wall,value,plan.openings);if(!next)return false;updateWall(wall.id,{end:next.end});return true;
      }}/>
      <WallSculptControlsV73Q7 key={wall.id} wall={wall} openings={plan.openings}/>
      {wall.curveControl&&<span>Curved walls: edit control points in the 2D designer.</span>}
      <button style={smallBtn} type="button" onClick={()=>selectWall(null)}>Deselect</button>
    </div>:opening ? <div key={`opening-${opening.id}`} style={{display:"grid",gap:10}}>
      <strong style={{textTransform:"capitalize"}}>{opening.type} properties</strong>

      {opening.type==="door" && <button
        type="button"
        style={{
          ...smallBtn,
          padding:"12px",
          minHeight:44,
          background:"#225c65",
          color:"white",
          fontWeight:600
        }}
        onClick={()=>{
          window.dispatchEvent(
            new CustomEvent("techuvo:toggle-door-v57",{
              detail:{id:opening.id}
            })
          );

          selectOpening(null);
        }}
      >Open / Close door</button>}
      {owner&&<>
        {([['Position along wall (m)','offset'],['Width (m)','width'],['Height (m)','height'],...(opening.type==='window'?[['Sill height (m)','sillHeight']]:[])] as [string,keyof OpeningDimensionsV42][]).map(([label,key])=>
          <NumericEdit key={`${opening.id}-${key}-${opening[key]}`} label={label} value={opening[key]} min={key==='sillHeight'?0:0.3} max={key==='offset'?wallLengthV42(owner):10}
            apply={value=>updateOpening(opening.id,{[key]:value})} />)}
        {choose("Casing profile",opening.trimProfile??"flat",[{value:"minimal",label:"Minimal"},{value:"flat",label:"Flat"},{value:"craftsman",label:"Craftsman · projecting header"}],value=>{updateOpening(opening.id,{trimProfile:value as Opening['trimProfile']});})}
        {choose("Casing finish",opening.trimFinish??"white",[{value:"white",label:"Painted white"},{value:"oak",label:"Oak"},{value:"charcoal",label:"Dark charcoal"},{value:"bronze",label:"Bronze"}],value=>{updateOpening(opening.id,{trimFinish:value as Opening['trimFinish']});})}
        {opening.type==='door'&&choose(
          "Door design",
          opening.doorDesignV48??"classic",
          [
            {value:"classic",label:"Classic four-panel"},
            {value:"flush",label:"Modern flush"},
            {value:"shaker",label:"Shaker panel"},
            {value:"glazed",label:"Full glass panel"},
            {value:"legacy",label:"Original door asset"}
          ],
          value=>{updateOpening(opening.id,{
            doorDesignV48:value as Opening["doorDesignV48"]
          });}
        )}

        {opening.type==='door'?choose("Door leaf finish",opening.doorFinish??"original",[{value:"original",label:"Original door asset"},{value:"white",label:"White"},{value:"oak",label:"Natural oak"},
          {value:"oak-dark",label:"Dark stained oak"},
          {value:"charcoal",label:"Charcoal"},{value:"sage",label:"Sage"}],value=>{updateOpening(opening.id,{doorFinish:value as Opening['doorFinish']});}):choose("Window glass",opening.glazing??"clear",[{value:"clear",label:"Clear"},{value:"frosted",label:"Frosted"},{value:"smoked",label:"Smoked"}],value=>{updateOpening(opening.id,{glazing:value as Opening['glazing']});})}
        {opening.type === "window" && choose("Window dividers",opening.windowDivisions??"single",[{value:"single",label:"Single glass pane"},{value:"two-lite",label:"Two-lite vertical"},{value:"six-lite",label:"Six-lite divided glass"}],value=>{updateOpening(opening.id,{windowDivisions:value as Opening['windowDivisions']});})}
        {opening.type === "window" && <div style={{display:"grid",gap:8,borderTop:"1px solid #c9d6dc",paddingTop:10}}>
          <strong>Custom window shape</strong>
          {choose("Window cut", matchingWindowPresetV43(opening.shapePoints),
            [...Object.keys(WINDOW_PRESET_LABELS_V43).map(key=>({value:key,label:WINDOW_PRESET_LABELS_V43[key as WindowPresetV43]})),...(opening.shapePoints?.length?[{value:"custom",label:"Custom vertex shape"}]:[])],
            value=>{if(value!=="custom")updateOpening(opening.id,{shapePoints:value==="rectangle"?undefined:windowPresetV43(value as WindowPresetV43)});})}
          <div style={{fontSize:11,color:"#607781"}}>Select a preset, then drag the cyan polygon corner handles directly on the window to customize its cut. Glass, casing and wall collision will follow the aperture.</div>
          <div style={{display:"flex",gap:7}}>
            <button type="button" disabled={(opening.shapePoints?.length??4)>=16} style={{...smallBtn,flex:1}}
              onClick={()=>{const points=insertWindowVertexV43(windowPointsV43(opening));if(points)updateOpening(opening.id,{shapePoints:points});}}>+ Add corner</button>
            <button type="button" disabled={(opening.shapePoints?.length??4)<=3} style={{...smallBtn,flex:1}}
              onClick={()=>{const points=removeWindowVertexV43(windowPointsV43(opening));if(points)updateOpening(opening.id,{shapePoints:points});}}>Remove corner</button>
          </div>
          {!!opening.shapePoints?.length && <button type="button" style={smallBtn}
            onClick={()=>updateOpening(opening.id,{shapePoints:undefined})}>Reset to rectangular window</button>}
        </div>}
      </>}
      <button style={smallBtn} type="button" onClick={()=>selectOpening(null)}>Deselect</button>
    </div>:selectedLevel && selectedSurface ? <div key={`surface-${selectedSurface.kind}-${selectedLevel.id}`} style={{display:"grid",gap:10}}>
      <strong>{selectedSurface.kind==="ceiling"?"Finished ceiling":"Structural slab"} · {selectedLevel.name}</strong>
      <div style={{color:"#607781",fontSize:11}}>{selectedSurface.kind==="ceiling"
        ? "The ceiling finish is independent of the roof. Changes apply to this level and support Undo."
        : "This controls the exposed structural slab finish. For a room's final walking surface, select its room floor instead."}</div>
      {choose(selectedSurface.kind==="ceiling"?"Ceiling finish":"Exposed slab finish",
        selectedSurface.kind==="ceiling"?(selectedLevel.ceilingFinishV44??"paint-white"):(selectedLevel.slabFinishV44??"unfinished-concrete"),
        (selectedSurface.kind==="ceiling"?CEILING_FINISHES_V44:SLAB_FINISHES_V44).map(x=>({value:x.id,label:x.label})),
        value=>{updateSurfaceFinish(selectedSurface,value);})}
      <div style={{height:18,border:"1px solid #cad7dd",background:surfaceAppearanceV44(selectedSurface.kind,
        selectedSurface.kind==="ceiling"?selectedLevel.ceilingFinishV44:selectedLevel.slabFinishV44).color}} />
      <SlabCut3DControlsV73Q3 levelId={selectedLevel.id} source={selectedSurface.kind}/>
      {selectedSurface.kind==='slab' && !activeSlabCutV73Q3 &&
        <SlabOpeningControlsV73K levelId={selectedLevel.id}/>}
      <button type="button" style={smallBtn} onClick={()=>selectSurface(null)}>Deselect surface</button>
    </div>:selectedFloor ? <div key={`floor-${selectedFloor.id}`} style={{display:"grid",gap:10}}>
      <strong>Selected floor · {selectedFloor.name || "Room"}</strong>
      {choose("Floor material", selectedFloor.floor.materialId,
        [...FLOOR_FINISHES, {id:selectedFloor.floor.materialId, name:"Current material"}]
          .filter((f,i,list)=>list.findIndex(v=>v.id===f.id)===i)
          .map(f=>({value:f.id,label:f.name})),
        value=>applyFloorFinishV55(value as FloorMaterialId))}

      {selectedFloor.floor.materialId !== "pool-water" &&
        choose(
          "Surface appearance",
          selectedFloor.floor.surfaceFinishV27 ?? "original",
          SURFACE_FINISHES_V27.map(item => ({
            value:item.value,
            label:item.label
          })),
          value=>useArchitectStore.getState()
            .updateSurfaceFinishV27(value as SurfaceFinishV27)
        )
      }
      <button style={smallBtn} type="button" onClick={()=>setShowLibrary(v=>!v)}>Browse scanned floor materials</button>
      {showLibrary&&<MaterialLibraryBrowser target="floor" onSelect={id=>{applyFloorFinishV55(id as FloorMaterialId);setShowLibrary(false);}} onClose={()=>setShowLibrary(false)}/>}
      <button style={smallBtn} type="button" onClick={()=>selectSpace(null)}>Deselect floor</button>
    </div>:<div style={{padding:"12px 0",color:"#77878c"}}>No selection · click a wall, door, window, floor, ceiling or staircase</div>}
    {feedback&&<p role="status" style={{margin:0,fontSize:11,color:feedback.includes('rejected')?'#ae3f36':'#31735f'}}>{feedback}</p>}
    <div style={{display:"flex",gap:8}}><button type="button" style={{...smallBtn,flex:1}} onClick={undo}>↶ Undo</button><button type="button" style={{...smallBtn,flex:1}} onClick={redo}>↷ Redo</button></div>
  </div>;
}


// TECHUVO_CONTEXTUAL_EDIT_V59
type QuickKindV59 = "wall" | "floor" | "door" | "window";

type QuickPropsV59 = {
  feedback:string;
  close:()=>void;
  showUnselectedV62?:boolean;
};

const previewMapsV59:Record<string,string> = {
  "oak-natural":"oak",
  "oak-dark":"oak",
  "oak-panel":"oak",
  "walnut-panel":"oak",
  "plaster-white":"plaster",
  "plaster-warm":"plaster",
  "brick-red":"brick",
  "limestone":"limestone",
  "marble-white":"marble",
  "concrete":"concrete",
  "concrete-polished":"concrete",
  "ceramic-tile":"tile",
  "stone-travertine":"limestone",
  "outdoor-pavers":"pavers",
  "siding-charcoal":"siding"
};

function QuickSurfaceEditorV59({
  kind,id,feedback,close
}:QuickPropsV59 & {
  kind:QuickKindV59;
  id:string;
}){

  const [mode,setMode]=useState<
    "actions"|"materials"|"advanced"
  >("actions");

  const planV20=useArchitectStore(s=>s.plan);
  const walls=planV20.walls;
  const face=useArchitectStore(s=>s.selectedWallFaceV73O);
  const [chosenScope,setChosenScope]=useState<WallPaintScopeV73O|null>(null);
  const automatic=kind==="wall"?previewWallPaintV73O(walls,id,face):null;
  const scope=chosenScope==="face"||chosenScope===automatic?.scope?chosenScope??"face":(automatic?.scope==="room"?"room":"face");
  const preview=kind==="wall"?previewWallPaintV73O(walls,id,face,scope):null;
  const [compareV20,setCompareV20]=useState(false);
  const [candidateV20,setCandidateV20]=useState<string|null>(null);
  const [quoteV20,setQuoteV20]=useState<{plan:typeof planV20;material:string;side:typeof face;scope:typeof scope;result:ReturnType<typeof compareFinishV20>}|null>(null);
  useEstimateEffectV20(()=>{
    if(!compareV20||!candidateV20||mode!=="materials"||(kind!=="wall"&&kind!=="floor"))return;
    const timer=window.setTimeout(()=>{
      let result:ReturnType<typeof compareFinishV20>=null;
      try{result=compareFinishV20(planV20,readEstimateV18(planV20.id),{kind,id,material:candidateV20,side:face,scope});}
      catch(error){console.warn("Finish estimate preview unavailable",error);}
      setQuoteV20({plan:planV20,material:candidateV20,side:face,scope,result});
    },80);
    return ()=>window.clearTimeout(timer);
  },[compareV20,candidateV20,mode,kind,id,planV20,face,scope]);
  const validQuoteV20=quoteV20?.plan===planV20&&quoteV20.material===candidateV20&&quoteV20.side===face&&quoteV20.scope===scope?quoteV20:null;
  const usdV20=(value:number)=>value.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2});
  const dismiss=()=>{
    useArchitectStore.getState().clearSelection();
  };

  if(mode==="advanced"){
    return <AdvancedExploreEditPanelV59
      feedback={feedback}
      close={close}
      initialWallScopeV19={scope}
    />;
  }

  const materials=kind==="wall"
    ? WALL_FINISHES
    : FLOOR_FINISHES.filter(
        item=>item.id!=="pool-water"
      );

  function applyMaterial(material:string){

    const state=useArchitectStore.getState();

    if(kind==="wall"){
      const count=state.applyWallMaterialV73O(
        id,
        state.selectedWallFaceV73O,
        material as WallMaterialId,
        preview?.scope??"face"
      );

      if(count>0)dismiss();

    }else if(kind==="floor"){
      state.updateFloorMaterial(
        material as FloorMaterialId
      );
      dismiss();
    }
  }

  return <section
    className="techuvo-quick-edit-v59"
    data-mode={mode}
    aria-label="Contextual editing"
    onPointerDown={event=>event.stopPropagation()}
    onClick={event=>event.stopPropagation()}
  >

    <header>
      <strong>
        {kind==="floor"?"Floor":
         kind==="wall"?"Wall":
         kind==="door"?"Door":"Window"}
        {mode==="materials"?" materials":""}
      </strong>

      <button
        type="button"
        aria-label="Dismiss selection"
        onClick={dismiss}
      >×</button>

    </header>

    {mode==="actions" && <div
      className="techuvo-quick-actions-v59"
    >

      {kind==="door" && <button
        type="button"
        onClick={()=>{
          window.dispatchEvent(
            new CustomEvent(
              "techuvo:toggle-door-v57",
              {detail:{id}}
            )
          );
          dismiss();
        }}
      >Open / Close</button>}

      {(kind==="wall" || kind==="floor") &&
        <button
          type="button"
          onClick={()=>setMode("materials")}
        >Materials</button>}

      <button type="button"
        onClick={()=>setMode("advanced")}>
        {kind==="door" || kind==="window"
          ?"Customize":"Advanced"}
      </button>

    </div>}

    {mode==="materials" && <>

      {kind==="wall"&&<label style={{display:"grid",gap:4,fontSize:12}}>
        Apply to
        <select value={scope} onChange={e=>setChosenScope(e.target.value as WallPaintScopeV73O)}>
          {automatic?.scope==="room"&&<option value="room">Entire room</option>}
          <option value="face">Selected wall only</option>
          {automatic?.scope==="exterior"&&<option value="exterior">Exterior faces</option>}
        </select>
        <small>{preview?.targetIds.length??0} wall(s) · {preview?.reason}</small>
      </label>}
      <button type="button" aria-pressed={compareV20} onClick={()=>{setCompareV20(v=>!v);setCandidateV20(null);setQuoteV20(null);}}>
        {compareV20?"Price preview on · tap to disable":"Compare prices"}
      </button>
      {compareV20&&candidateV20&&<div className="ta-finish-quote-v20" role="status">
        <strong>{materials.find(m=>m.id===candidateV20)?.name??candidateV20}</strong>
        {!validQuoteV20?"Calculating priced scope…":validQuoteV20.result?<>
          <span>{validQuoteV20.result.tier} tier · priced scope only</span>
          <strong>{validQuoteV20.result.unresolved?"Partial change: ":"Estimate change: "}{validQuoteV20.result.delta>0?"+":validQuoteV20.result.delta<0?"−":""}{usdV20(Math.abs(validQuoteV20.result.delta))}</strong>
          <span>After change: {usdV20(validQuoteV20.result.after)}</span>
          <small>{validQuoteV20.result.unpriced} unpriced items. {validQuoteV20.result.unresolved?"Affected finish pricing is incomplete.":""}</small>
          {validQuoteV20.result.budget&&<small>{validQuoteV20.result.budget.over?"Over target: ":"Remaining against priced scope: "}{usdV20(Math.abs(validQuoteV20.result.budget.remaining))}</small>}
        </>:"Estimate unavailable for this selection."}
        <button type="button" disabled={!validQuoteV20} onClick={()=>applyMaterial(candidateV20)}>Apply material</button>
      </div>}
      <div className="techuvo-swatches-v59">

        {materials.map(item=>{

          const asset=previewMapsV59[item.id];

          return <button
            type="button"
            key={item.id}
            aria-pressed={compareV20?candidateV20===item.id:undefined}
            onClick={()=>{if(compareV20){if(candidateV20!==item.id){setCandidateV20(item.id);setQuoteV20(null);}}else applyMaterial(item.id);}}
          >

            {asset && <img
              alt=""
              loading="lazy"
              src={
                import.meta.env.BASE_URL+
                "materials/scanned/"+
                asset+"/color.jpg"
              }
            />}

            <span>{item.name}</span>

          </button>;
        })}

      </div>

      <button type="button"
        onClick={()=>setMode("advanced")}>
        Browse all materials
      </button>

      <button type="button"
        onClick={()=>setMode("actions")}>
        Back
      </button>

    </>}

    {feedback && mode==="actions" &&
      <small role="status">{feedback}</small>}

  </section>;
}

export function ExploreEditPanelV42(
  props:QuickPropsV59
){

  const wall=useArchitectStore(
    s=>s.selectedWallId
  );

  const floor=useArchitectStore(
    s=>s.selectedSpaceId
  );

  const opening=useArchitectStore(
    s=>s.plan.openings.find(
      item=>item.id===s.selectedOpeningId
    )
  );

  const stair=useArchitectStore(
    s=>s.selectedStairId
  );

  const surface=useArchitectStore(
    s=>s.selectedBuildingSurfaceV44
  );

  // Preserve specialized structural editing.
  if(stair || surface){
    return <AdvancedExploreEditPanelV59 {...props}/>;
  }

  if(opening && (
    opening.type==="door" ||
    opening.type==="window"
  )){
    return <QuickSurfaceEditorV59
      key={opening.id}
      kind={opening.type}
      id={opening.id}
      {...props}
    />;
  }

  if(wall){
    return <QuickSurfaceEditorV59
      key={wall}
      kind="wall"
      id={wall}
      {...props}
    />;
  }

  if(floor){
    return <QuickSurfaceEditorV59
      key={floor}
      kind="floor"
      id={floor}
      {...props}
    />;
  }

  return props.showUnselectedV62
    ? <AdvancedExploreEditPanelV59 {...props}/>
    : null;
}
