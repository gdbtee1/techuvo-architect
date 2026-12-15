import {useState} from 'react';
import {
  ChevronDown, ChevronUp, Boxes, DoorOpen, Footprints, Home, Layers2, Paintbrush, Printer,
  Ruler, Shapes, Sofa, Trees, SquarePen, MoveUpRight, X
} from 'lucide-react';
import { USER_TOOLS_V80, type UserToolV80 } from '../../engine/user/userToolsV80';
import './UserModeV80.css';

const icons = {
  rooms: Shapes, walls: SquarePen, door: DoorOpen, window: Layers2,
  stairs: Footprints, roof: Home, porch: Boxes, landscape: Trees,
  materials: Paintbrush, furnish: Sofa, print: Printer, walk: MoveUpRight,
} satisfies Record<UserToolV80, typeof Shapes>;

export default function UserModeV80({active,onChoose,onAdvanced,onClose}:{
  active:UserToolV80|null;
  onChoose:(id:UserToolV80)=>void;
  onAdvanced:()=>void;
  onClose:()=>void;
}) {
  const [collapsed,setCollapsed]=useState(false);
  const route=USER_TOOLS_V80.find(item=>item.id===active);
  return <section className="techuvo-v80-user-panel" aria-label="Simple home design tools">
    <header className="techuvo-v80-panel-head">
      <div><strong>Design your home</strong><small>Choose what you want to change</small></div>
      <div className="techuvo-v804-panel-actions">
        <button type="button" aria-label={collapsed?'Expand user tools':'Collapse user tools'}
          aria-expanded={!collapsed} title={collapsed?'Expand user tools':'Collapse user tools'}
          onClick={()=>setCollapsed(v=>!v)}>{collapsed?<ChevronDown size={16}/>:<ChevronUp size={16}/>}</button>
        <button type="button" aria-label="Close User Mode" title="Close User Mode" onClick={onClose}><X size={18}/></button>
      </div>
    </header>
    {!collapsed && <><div className="techuvo-v80-bubbles" role="toolbar" aria-label="Easy design tools">
      {USER_TOOLS_V80.map(item=>{
        const Icon=icons[item.id];
        return <button key={item.id} type="button" aria-pressed={active===item.id}
          className={active===item.id?'chosen':''} onClick={()=>onChoose(item.id)}
          title={item.instruction}>
          <Icon size={18} strokeWidth={1.8}/><span>{item.label}</span>
        </button>;
      })}
    </div>
    <div className="techuvo-v80-step" role="status" aria-live="polite">
      <Ruler size={16} aria-hidden="true"/>
      <div><strong>{route ? `Next · ${route.label}` : 'Start with a tool'}</strong>
      <p>{route?.instruction??'Select Walls, Roof, Porch, Land, Finishes or another option to work with the existing architectural editor.'}</p></div>
    </div>
    <footer><span>Preliminary concept · Measurements require review</span>
      <button type="button" onClick={onAdvanced}>Advanced editor</button>
    </footer></>}
  </section>;
}
