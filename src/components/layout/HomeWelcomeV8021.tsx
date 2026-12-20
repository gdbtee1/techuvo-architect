import {useEffect,useRef} from "react";
export default function HomeWelcomeV8021({onClose,onPlan,onBrowse,onWalk}:{
  onClose:()=>void;onPlan:()=>void;onBrowse:()=>void;onWalk:()=>void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const d=dialog.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close();};},[]);
  return <dialog ref={dialog} className="homewelcome-v8021" onCancel={e=>{e.preventDefault();onClose();}} aria-labelledby="homewelcome-title-v8021">
    <button type="button" className="homewelcome-v8021-close" onClick={onClose} aria-label="Close getting started">×</button>
    <div className="homewelcome-v8021-brand">TECHUVO ARCHITECT</div>
    <h2 id="homewelcome-title-v8021">Design a space that feels like home.</h2>
    <p>Start with a building, walk through it, or edit the floor plan.</p>
    <div className="homewelcome-v8021-actions">
      <button type="button" onClick={onWalk}><strong>Explore the building</strong><span>Walk, tap a surface and change its finish.</span></button>
      <button type="button" onClick={onPlan}><strong>Edit floor plan</strong><span>Select walls, draw rooms, set dimensions or remove elements.</span></button>
      <button type="button" onClick={onBrowse}><strong>Browse buildings</strong><span>Choose one of our existing layouts and customize it.</span></button>
    </div>
    <details><summary>Where are the other tools?</summary><p>Use Projects for templates, Layout for plans, Modeling for 3D, Furnish for objects, Roof and Landscape for the exterior. Scene and Lighting change the environment. Price Estimator shows planning costs; Export saves your design.</p></details>
    <small>Best experience on desktop. On a phone, rotate sideways for more space. Use Menu to return to this guide.</small>
    <button type="button" className="homewelcome-v8021-skip" onClick={onClose}>Continue to editor</button>
  </dialog>;
}
