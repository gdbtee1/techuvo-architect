import type {SurfaceFinishV27} from "../../types/architecture";
import {SURFACE_FINISHES_V27} from "../../engine/lighting/surfaceFinishV8016B27";
import { useState } from "react";
import MaterialLibraryBrowser from "./MaterialLibraryBrowser";
import { useArchitectStore } from "../../store/useArchitectStore";
import { FLOOR_FINISHES } from "../../data/architecturalMaterials";
import type { FloorMaterialId } from "../../types/architecture";

export default function FloorProperties() {
  const [browse,setBrowse]=useState(false);
  const id = useArchitectStore(state=>state.selectedSpaceId);
  const space = useArchitectStore(state=>state.plan.spaces?.find(space=>space.id===id));
  const update = useArchitectStore(state=>state.updateFloorMaterial);
  const updateFinish = useArchitectStore(
    state => state.updateSurfaceFinishV27
  );

  if(!space) return null;
  return <section style={{padding:16,display:"grid",gap:12}}>
    <div style={{fontWeight:600}}>{space.name}</div>
    <label style={{display:"grid",gap:8,fontSize:13}}>Floor finish
      <select value={space.floor.materialId} onChange={event=>update(event.target.value as FloorMaterialId)}
        style={{maxWidth:"100%",width:"100%",padding:10,border:"1px solid #cbd5e1",borderRadius:6,background:"white"}}>
        {space.floor.materialId.startsWith("library:")&&<option value={space.floor.materialId}>{space.floor.materialId.slice(8).replaceAll("_"," ")}</option>}
        {FLOOR_FINISHES.filter(item=>item.id!=="pool-water").map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
    {space.floor.materialId !== "pool-water" &&
      <label style={{display:"grid",gap:8,fontSize:13}}>
        Surface appearance

        <select
          value={space.floor.surfaceFinishV27 ?? "original"}
          onChange={event=>updateFinish(
            event.target.value as SurfaceFinishV27
          )}
          style={{
            width:"100%",
            padding:10,
            border:"1px solid #cbd5e1",
            borderRadius:6
          }}
        >
          {SURFACE_FINISHES_V27.map(item =>
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          )}
        </select>
      </label>
    }

    <button type="button" onClick={()=>setBrowse(v=>!v)} style={{padding:10,cursor:"pointer"}}>Browse scanned materials</button>
    {browse&&<MaterialLibraryBrowser target="floor" onSelect={id=>update(id as FloorMaterialId)} onClose={()=>setBrowse(false)}/>}
    <button type="button" onClick={()=>update(space.floor.materialId,true)}
      style={{padding:10,background:"#315b4b",color:"white",border:0,borderRadius:6,cursor:"pointer"}}>
      Apply to all interior floors
    </button>
    <p style={{fontSize:12,color:"#63736b"}}>Floor materials are saved with your project and appear in Explore mode.</p>
  </section>;
}
