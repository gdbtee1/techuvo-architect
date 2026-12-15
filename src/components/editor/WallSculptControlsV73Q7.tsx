/** V73Q7: selected wall elevation cutter; draft-only until user confirms.
 * WallLocal coordinates are meters, separate from doors/windows and slab cuts.
 */
import {useState} from 'react';
import type {PointerEvent as ReactPointerEvent} from 'react';
import type {Opening,Point2D,Wall,WallSculptCutV73Q7} from '../../types/architecture';
import {useArchitectStore} from '../../store/useArchitectStore';
import {makeWallRectangleV73Q7,makeWallArchV73Q7,reviewWallSculptV73Q7,
  snapWallPointV73Q7,wallLengthV73Q7} from '../../engine/geometry/wallSculptV73Q7';

type Tool='rectangle'|'arch'|'polygon';
const btn={background:'#fff',color:'#1d424b',border:'1px solid #aac4ca',borderRadius:0,
  cursor:'pointer',padding:'7px 9px'} as const;
export default function WallSculptControlsV73Q7({wall,openings}:{wall:Wall;openings:Opening[]}){
  const add=useArchitectStore(s=>s.addWallSculptV73Q7);
  const remove=useArchitectStore(s=>s.removeWallSculptV73Q7);
  const [tool,setTool]=useState<Tool>('rectangle');
  const [start,setStart]=useState<Point2D|null>(null);
  const [points,setPoints]=useState<Point2D[]>([]);
  const [notice,setNotice]=useState('');
  const length=wallLengthV73Q7(wall);
  const width=262,height=Math.max(90,Math.min(180,262*wall.height/Math.max(length,1)));
  const valid=points.length>=3?reviewWallSculptV73Q7(wall,openings,wall.sculptCutsV73Q7??[],{points}):null;
  function point(event:ReactPointerEvent<SVGSVGElement>):Point2D{
    const rect=event.currentTarget.getBoundingClientRect();
    return snapWallPointV73Q7({x:Math.max(0,Math.min(length,(event.clientX-rect.left)/rect.width*length)),
      y:Math.max(0,Math.min(wall.height,(1-(event.clientY-rect.top)/rect.height)*wall.height))});
  }
  function shapeToSvg(vertices:Point2D[]){return vertices.map(p=>`${(p.x/length*width).toFixed(2)},${((1-p.y/wall.height)*height).toFixed(2)}`).join(' ');}
  function down(event:ReactPointerEvent<SVGSVGElement>){
    if(event.button!==0)return;
    event.stopPropagation();
    const p=point(event);
    if(tool==='polygon'){
      if(points.length<16)setPoints(previous=>[...previous,p]);
    }else{
      setStart(p);setPoints([]);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setNotice('');
  }
  function move(event:ReactPointerEvent<SVGSVGElement>){
    if(!start||tool==='polygon')return;
    const p=point(event);
    setPoints(tool==='arch'?makeWallArchV73Q7(start,p):makeWallRectangleV73Q7(start,p));
  }
  function up(event:ReactPointerEvent<SVGSVGElement>){
    if(start){move(event);setStart(null);
      if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }
  function commit(){
    if(!valid?.valid){setNotice(valid?.reason??'Draw a cut first.');return;}
    const cut:WallSculptCutV73Q7={id:crypto.randomUUID(),kind:tool,points:points.map(p=>({...p}))};
    const ok=add(wall.id,cut);
    setNotice(ok?'Wall cut saved · Undo available':'Wall cut rejected; refresh selection and retry.');
    if(ok)setPoints([]);
  }
  return <section aria-label="Wall Sculpt V73Q7" style={{display:'grid',gap:8,borderTop:'1px solid #c6d9dd',paddingTop:10}}>
    <strong>Wall Sculpt · Custom openings</strong>
    <span style={{fontSize:11,color:'#52727a'}}>Select a straight wall, then carve its vertical elevation. Preview first; no material, structure or collision changes until Apply.</span>
    <div style={{display:'flex',gap:5,flexWrap:'wrap'}}>
      {(['rectangle','arch','polygon'] as const).map(item=><button key={item} type="button" aria-pressed={tool===item}
        style={{...btn,background:tool===item?'#c7f3f6':'white'}} onClick={()=>{setTool(item);setPoints([]);setStart(null);setNotice('');}}>
        {item==='rectangle'?'Rectangle':item==='arch'?'Arch':'Polygon'}
      </button>)}
    </div>
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Interactive wall elevation: drag to cut or click polygon corners"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      style={{background:'#e8e5dd',border:'1px solid #a1b6bb',touchAction:'none',cursor:'crosshair'}}>
      <rect width={width} height={height} fill="#eee9e1" stroke="#647e84" strokeWidth="2"/>
      {(wall.sculptCutsV73Q7??[]).map(c=><polygon key={c.id} points={shapeToSvg(c.points)} fill="#9bcbd1" stroke="#49737c" strokeWidth="1.2"/>) }
      {points.length>=2&&<polygon points={shapeToSvg(points)} fill="#70c9db" fillOpacity="0.4" stroke="#007f9a" strokeDasharray="4 2" strokeWidth="2"/>}
      {points.map((p,i)=><circle key={i} cx={p.x/length*width} cy={(1-p.y/wall.height)*height} r="3" fill="#00a7c5"/>)}
    </svg>
    <span style={{fontSize:10,color:'#59767c'}}>Wall {length.toFixed(2)}m × {wall.height.toFixed(2)}m · {tool==='polygon'?'Click 3–16 convex corners':'Drag one opening'} · 5cm grid</span>
    {valid&&<span role="status" style={{fontSize:11,color:valid.valid?'#247461':'#a83c33'}}>{valid.reason}</span>}
    <div style={{display:'flex',gap:6}}>
      <button type="button" style={{...btn,flex:1}} disabled={!valid?.valid} onClick={commit}>Apply wall cut</button>
      <button type="button" style={btn} onClick={()=>{setPoints([]);setStart(null);setNotice('');}}>Clear draft</button>
    </div>
    {notice&&<span role="status" style={{fontSize:11,color:notice.startsWith('Wall cut saved')?'#247461':'#ab453e'}}>{notice}</span>}
    {(wall.sculptCutsV73Q7?.length??0)>0&&<div style={{display:'grid',gap:5,borderTop:'1px solid #ccd8dc',paddingTop:8}}>
      <strong>Existing wall cuts</strong>
      {(wall.sculptCutsV73Q7??[]).map((cut,i)=><div key={cut.id} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6}}>
        <span>{cut.kind} #{i+1}</span><button type="button" style={btn} onClick={()=>{
          const ok=remove(wall.id,cut.id);setNotice(ok?'Wall cut restored · Undo available':'Could not restore cut.');
        }}>Restore wall</button>
      </div>)}
    </div>}
    <span style={{fontSize:10,color:'#697b80'}}>Phase 1: isolated interior convex wall openings. No wall-edge or roof-support cuts, curved walls, or automatic structural certification. Openings and Rapier collisions share the same cut mesh.</span>
  </section>;
}
