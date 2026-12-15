import { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, ExternalLink, Image as ImageIcon, X } from 'lucide-react';
import { GUIDE_TOURS_V802, guideStepKeyV802, parseGuideImagesV802, type GuideImagesV802 } from '../../engine/user/guideCurriculumV802';
import type { UserToolV80 } from '../../engine/user/userToolsV80';
import './GuideModeV802.css';

export default function GuideModeV802({ onClose, onTool }: {
  onClose:()=>void;
  onTool:(tool:UserToolV80)=>void;
}) {
  const [tourId,setTourId]=useState(GUIDE_TOURS_V802[0].id);
  const [stepIndex,setStepIndex]=useState(0);
  const [screenshots,setScreenshots]=useState<GuideImagesV802>({});
  const [imageFailed,setImageFailed]=useState(false);
  const tour=GUIDE_TOURS_V802.find(x=>x.id===tourId)??GUIDE_TOURS_V802[0];
  const step=tour.steps[stepIndex]??tour.steps[0];
  const screenshot=screenshots[guideStepKeyV802(tour.id,step.id)];
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/assets/guides/v80/manifest.json',{signal:controller.signal,cache:'no-store'})
      .then(res=>res.ok?res.json():null)
      .then(data=>{if(!controller.signal.aborted)setScreenshots(parseGuideImagesV802(data));})
      .catch(()=>{/* Guided text works offline even without an image manifest. */});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>setImageFailed(false),[tourId,stepIndex,screenshot]);
  const next=()=>setStepIndex(index=>Math.min(index+1,tour.steps.length-1));
  const previous=()=>setStepIndex(index=>Math.max(index-1,0));
  return <aside className="techuvo-v802-guide" aria-label="Guided home design" role="region">
    <header className="techuvo-v802-guide-header">
      <div><span className="techuvo-v802-guide-kicker"><BookOpen size={14}/> LEARNING CENTER</span>
      <strong>Build with guidance</strong><small>Follow along in your own project</small></div>
      <button type="button" className="techuvo-v802-guide-close" title="Close Guide Mode" aria-label="Close Guide Mode" onClick={onClose}><X size={18}/></button>
    </header>
    <div className="techuvo-v802-guide-scroll">
      <label htmlFor="techuvo-v802-tour">Choose a walkthrough</label>
      <select id="techuvo-v802-tour" value={tour.id} onChange={(e:{target:{value:string}})=>{setTourId(e.target.value);setStepIndex(0);}}>
        {GUIDE_TOURS_V802.map(x=><option value={x.id} key={x.id}>{x.title}</option>)}
      </select>
      <p className="techuvo-v802-tour-description">{tour.description}</p>
      <div className="techuvo-v802-progress" aria-label={`Step ${stepIndex+1} of ${tour.steps.length}`}>
        {tour.steps.map((x,i)=><button key={x.id} type="button" aria-label={`Go to step ${i+1}: ${x.title}`}
          title={x.title} aria-current={i===stepIndex?'step':undefined}
          className={i<=stepIndex?'visited':''} onClick={()=>setStepIndex(i)}/>) }
      </div>
      <div className="techuvo-v802-step-count">STEP {stepIndex+1} OF {tour.steps.length}</div>
      <h3>{step.title}</h3>
      {screenshot&&!imageFailed ?
        <img key={screenshot} src={screenshot} alt={`Tutorial screenshot for ${step.title}`}
          className="techuvo-v802-guide-screenshot" onError={()=>setImageFailed(true)} /> :
        <div className="techuvo-v802-image-empty"><ImageIcon size={19} aria-hidden="true"/>
          <span>Step-by-step instructions</span><small>Illustrated example available when added to this guide</small></div>}
      <p className="techuvo-v802-guide-instruction">{step.instruction}</p>
      {step.tip&&<p className="techuvo-v802-guide-tip">Tip · {step.tip}</p>}
      {step.tool&&<button type="button" className="techuvo-v802-guide-action" onClick={()=>onTool(step.tool!)}>
        <ExternalLink size={15}/> Open {step.tool==='landscape'?'Land':step.tool==='materials'?'Finishes':step.tool==='door'?'Doors':step.tool==='window'?'Windows':step.tool==='stairs'?'Stairs':step.tool==='print'?'Print Plans':step.tool==='porch'?'Porch':step.tool==='walls'?'Walls':step.tool==='rooms'?'Rooms':step.tool==='roof'?'Roof':'tool'}
      </button>}
    </div>
    <footer className="techuvo-v802-guide-footer">
      <button type="button" onClick={previous} disabled={stepIndex===0}><ChevronLeft size={15}/> Previous</button>
      <button type="button" onClick={stepIndex===tour.steps.length-1?onClose:next}>
        {stepIndex===tour.steps.length-1?'Finish guide':'Next step'} <ChevronRight size={15}/>
      </button>
    </footer>
    <p className="techuvo-v802-guide-notice">Guide progress is instructional, not a construction validation. Preliminary design only.</p>
  </aside>;
}
