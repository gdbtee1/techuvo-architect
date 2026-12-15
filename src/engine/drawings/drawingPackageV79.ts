/**
 * V79.1 preliminary architectural drawing overlay and opening schedules.
 * Uses the canonical wall / opening coordinates and V78's calibrated paper sheet.
 * Does not derive structural classification, door handing, or construction approval.
 */
import type { Opening, Wall } from '../../types/architecture';
import { wallArcSegments } from '../geometry/curvedWall';
import { buildDrawingSheetV78, type DrawingInputV78, type DrawingResultV78 } from './drawingSheetV78';

export type ScheduledOpeningV79 = {
  tag: string; id: string; type: 'door'|'window'; width: number;
  height: number; sillHeight: number; glazing: string; trim: string;
};
export type DrawingScheduleV79 = { svg:string; sheetNumber:string; rows:number; paperWidthMm:number; paperHeightMm:number };
export type DrawingPackageV79 = {
  plan: DrawingResultV78;
  schedules: DrawingScheduleV79[];
  openings: ScheduledOpeningV79[];
};
const escapeXml=(s:string):string=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const fmt=(v:number):string=>Number.isFinite(v)?v.toFixed(3):'0.000';
const m=(v:number):string=>`${v.toFixed(2)} m`;
const unique=(a:number[],tolerance=0.01):number[]=>a.filter(Number.isFinite).sort((x,y)=>x-y).filter((x,i,s)=>i===0||x-s[i-1]>tolerance);
const paper=(size:DrawingInputV78['sheetSize'])=>size==='arch-d'?{w:914.4,h:609.6}:{w:431.8,h:279.4};
const wallBounds=(walls:Wall[])=>{
  const points=walls.flatMap(w=>[w.start,w.end,...(w.curveControl?[w.curveControl]:[])]);
  if(!points.length)return null;
  return {minX:Math.min(...points.map(p=>p.x)), maxX:Math.max(...points.map(p=>p.x)),minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y))};
};

function validOpenings(walls:Wall[],openings:Opening[]):{list:Opening[];warnings:string[]} {
  const warnings:string[]=[];
  const indexed=new Map(walls.map(w=>[w.id,w]));
  const list=openings.filter(o=>{
    const wall=indexed.get(o.wallId);
    if(!wall){warnings.push(`Opening ${o.id} is missing its host wall and was omitted from schedules.`);return false;}
    const segments=wallArcSegments(wall);
    const length=segments.at(-1)?.to??0;
    if(!Number.isFinite(o.width)||!Number.isFinite(o.offset)||o.width<=0||o.offset-o.width/2<-0.001||o.offset+o.width/2>length+0.001){
      warnings.push(`Opening ${o.id} does not fit within its host wall and was omitted from schedules.`);return false;
    }
    return true;
  });
  return {list:list.sort((a,b)=>a.id.localeCompare(b.id)),warnings};
}
function createTags(openings:Opening[]):ScheduledOpeningV79[]{
  let door=0,win=0;
  return openings.map(o=>({
    tag:o.type==='door'?`D${++door}`:`W${++win}`,id:o.id,type:o.type,
    width:o.width,height:o.height,sillHeight:o.sillHeight,
    glazing:o.type==='window'?(o.glazing??'Not specified'):'—',
    trim:o.trimFinish??'Not specified',
  }));
}

/** Add a partial exterior dimension-chain for the two datum-facing extents.
 * It deliberately does not claim to provide all façade chains or exterior load-bearing classification.
 */
function drawDimensionOverlay(input:DrawingInputV78, denominator:number):{svg:string;warnings:string[]}{
  const bb=wallBounds(input.walls);
  if(!bb)return {svg:'',warnings:[]};
  const warnings:string[]=[];
  const {w,h}=paper(input.sheetSize);
  const margin=18,titleWidth=61,reservedBottom=34;
  const plotWidth=w-margin*2-titleWidth-11,plotHeight=h-margin*2-reservedBottom;
  const factor=1000/denominator;
  const xSpan=bb.maxX-bb.minX,ySpan=bb.maxY-bb.minY;
  const widthNeeded=xSpan+5,heightNeeded=ySpan+5;
  const originX=margin+23+Math.max(0,(plotWidth-widthNeeded*factor)/2);
  const originY=margin+17+Math.max(0,(plotHeight-heightNeeded*factor)/2);
  const X=(v:number)=>originX+(v-bb.minX)*factor;
  const Y=(v:number)=>originY+(v-bb.minY)*factor;
  const south:number[]=[];
  const west:number[]=[];
  const sideTolerance=0.025;
  for(const wall of input.walls){
    if(wall.curveControl)continue;
    const dx=wall.end.x-wall.start.x,dy=wall.end.y-wall.start.y;
    const len=Math.hypot(dx,dy);
    if(len<0.001)continue;
    if(Math.abs(wall.start.y-bb.maxY)<sideTolerance&&Math.abs(wall.end.y-bb.maxY)<sideTolerance){
      south.push(wall.start.x,wall.end.x);
      for(const o of input.openings.filter(o=>o.wallId===wall.id)){
        south.push(wall.start.x+dx*(o.offset-o.width/2)/len,wall.start.x+dx*(o.offset+o.width/2)/len);
      }
    }
    if(Math.abs(wall.start.x-bb.minX)<sideTolerance&&Math.abs(wall.end.x-bb.minX)<sideTolerance){
      west.push(wall.start.y,wall.end.y);
      for(const o of input.openings.filter(o=>o.wallId===wall.id)){
        west.push(wall.start.y+dy*(o.offset-o.width/2)/len,wall.start.y+dy*(o.offset+o.width/2)/len);
      }
    }
  }
  const parts:string[]=['<g data-techuvo-v79="partial-setout-dimensions" stroke="#272727" fill="none" stroke-width="0.13">'];
  let omitted=0;
  const chain=(values:number[],axis:'x'|'y')=>{
    const arr=unique(values);
    if(arr.length<2)return;
    const base=axis==='x'?Y(bb.maxY)+6.5:X(bb.minX)-6.5;
    const p0=axis==='x'?X(arr[0]):Y(arr[0]);
    const p1=axis==='x'?X(arr.at(-1)!):Y(arr.at(-1)!);
    if(axis==='x')parts.push(`<line x1="${fmt(p0)}" y1="${fmt(base)}" x2="${fmt(p1)}" y2="${fmt(base)}"/>`);
    else parts.push(`<line x1="${fmt(base)}" y1="${fmt(p0)}" x2="${fmt(base)}" y2="${fmt(p1)}"/>`);
    for(const v of arr){
      if(axis==='x')parts.push(`<line x1="${fmt(X(v))}" y1="${fmt(base-1.4)}" x2="${fmt(X(v))}" y2="${fmt(base+1.4)}"/>`);
      else parts.push(`<line x1="${fmt(base-1.4)}" y1="${fmt(Y(v))}" x2="${fmt(base+1.4)}" y2="${fmt(Y(v))}"/>`);
    }
    for(let i=1;i<arr.length;i++){
      const distance=arr[i]-arr[i-1];
      if(distance<0.001)continue;
      // Small spans cannot accommodate readable dimensions at real print scale.
      if(distance*factor<12){omitted++;continue;}
      const center=(arr[i]+arr[i-1])/2;
      if(axis==='x')parts.push(`<text x="${fmt(X(center))}" y="${fmt(base-1.3)}" text-anchor="middle" fill="#111" stroke="none" font-size="2.05">${m(distance)}</text>`);
      else parts.push(`<text x="${fmt(base-1.5)}" y="${fmt(Y(center))}" text-anchor="middle" fill="#111" stroke="none" font-size="2.05" transform="rotate(-90 ${fmt(base-1.5)} ${fmt(Y(center))})">${m(distance)}</text>`);
    }
  };
  chain(south,'x');chain(west,'y');
  parts.push('</g>');
  if(omitted)warnings.push(`${omitted} short exterior set-out labels suppressed to avoid overlapping dimensions. Confirm offsets using the model.`);
  if(south.length||west.length)warnings.push('Partial straight-façade set-out dimensions only; complex façades and complete three-tier chains require verification.');
  return {svg:parts.join(''),warnings};
}

function scheduleSheet(input:DrawingInputV78, rows:ScheduledOpeningV79[], index:number):DrawingScheduleV79{
  const {w,h}=paper(input.sheetSize);
  const sheetNumber=`A-${601+index}`;
  const title=(s:string)=>escapeXml(s.slice(0,85));
  const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(w)}mm" height="${fmt(h)}mm" viewBox="0 0 ${fmt(w)} ${fmt(h)}" role="img" aria-label="${title(input.projectName)} opening schedule">`];
  parts.push(`<rect width="${fmt(w)}" height="${fmt(h)}" fill="white"/>`);
  parts.push(`<g font-family="Arial,Helvetica,sans-serif" fill="#111">`);
  parts.push(`<rect x="9" y="9" width="${fmt(w-18)}" height="${fmt(h-18)}" fill="none" stroke="#222" stroke-width=".35"/>`);
  parts.push(`<text x="19" y="26" font-size="7.5" font-weight="bold">DOOR &amp; WINDOW SCHEDULE</text>`);
  parts.push(`<text x="19" y="35" font-size="3.5">${title(input.projectName)} · ${title(input.levelName)} · Preliminary dimensions</text>`);
  parts.push(`<text x="${fmt(w-19)}" y="26" text-anchor="end" font-size="6" font-weight="bold">${sheetNumber}</text>`);
  const left=19,top=47,tableW=w-38;
  const widths=[.09,.29,.13,.13,.13,.23];
  const x=[left];for(const n of widths)x.push(x.at(-1)!+n*tableW);
  const labels=['TAG','TYPE','WIDTH','HEIGHT','SILL','FINISH / GLAZING'];
  const rowH=input.sheetSize==='arch-d'?8:6.5;
  parts.push(`<rect x="${fmt(left)}" y="${fmt(top-7)}" width="${fmt(tableW)}" height="7" fill="#e9ecee" stroke="#333" stroke-width=".35"/>`);
  for(let i=0;i<labels.length;i++)parts.push(`<text x="${fmt(x[i]+2)}" y="${fmt(top-2)}" font-size="2.75" font-weight="bold">${labels[i]}</text>`);
  for(let i=0;i<rows.length;i++){
    const r=rows[i],y=top+i*rowH;
    if(i%2===1)parts.push(`<rect x="${fmt(left)}" y="${fmt(y)}" width="${fmt(tableW)}" height="${fmt(rowH)}" fill="#f3f5f6"/>`);
    parts.push(`<line x1="${fmt(left)}" y1="${fmt(y+rowH)}" x2="${fmt(left+tableW)}" y2="${fmt(y+rowH)}" stroke="#bbb" stroke-width=".15"/>`);
    const values=[r.tag,r.type==='door'?'Door':'Window',m(r.width),m(r.height),m(r.sillHeight),r.type==='window'?`${r.glazing} · ${r.trim}`:r.trim];
    values.forEach((v,j)=>parts.push(`<text x="${fmt(x[j]+2)}" y="${fmt(y+rowH-2)}" font-size="2.6">${title(v)}</text>`));
  }
  for(const vx of x.slice(1,-1))parts.push(`<line x1="${fmt(vx)}" y1="${fmt(top-7)}" x2="${fmt(vx)}" y2="${fmt(top+rows.length*rowH)}" stroke="#bbb" stroke-width=".15"/>`);
  parts.push(`<rect x="${fmt(left)}" y="${fmt(top)}" width="${fmt(tableW)}" height="${fmt(rows.length*rowH)}" fill="none" stroke="#333" stroke-width=".25"/>`);
  parts.push(`<text x="19" y="${fmt(h-38)}" font-size="3.1" font-weight="bold">DRAWING NOTES</text>`);
  parts.push(`<text x="19" y="${fmt(h-31)}" font-size="2.65">All dimensions derive from saved openings, in meters. Door handing, hardware, egress and code compliance NOT verified.</text>`);
  parts.push(`<text x="19" y="${fmt(h-24)}" font-size="2.65">Tags reference saved opening objects. Verify tags if openings are added, removed or reordered.</text>`);
  parts.push(`<text x="19" y="${fmt(h-17)}" font-size="2.85" font-weight="bold">PRELIMINARY CONCEPT · NOT FOR CONSTRUCTION OR PERMIT · Print at 100% / Actual Size</text>`);
  parts.push('</g></svg>');
  return {svg:parts.join(''),sheetNumber,rows:rows.length,paperWidthMm:w,paperHeightMm:h};
}

export function buildDrawingPackageV79(input:DrawingInputV78):DrawingPackageV79{
  const {list,warnings:invalid}=validOpenings(input.walls,input.openings);
  const validated={...input,openings:list};
  const base=buildDrawingSheetV78(validated);
  const overlay=drawDimensionOverlay(validated,base.scaleDenominator);
  // Cut walls are drafted as dark poche; structural/load-bearing classification is unknown.
  const svg=base.svg.replaceAll('fill="#d2d2d2" stroke="#111" stroke-width="0.28"','fill="#666666" stroke="#111" stroke-width="0.42"')
    .replace('</g></svg>',`${overlay.svg}</g></svg>`);
  const plan={...base,svg,warnings:[...base.warnings,...invalid,...overlay.warnings,
    'Dark wall poche represents cut walls only; load-bearing classification is NOT established.']};
  const rows=createTags(list);
  const maxRows=input.sheetSize==='arch-d'?59:23;
  const schedules:DrawingScheduleV79[]=[];
  for(let i=0;i<rows.length;i+=maxRows)schedules.push(scheduleSheet(input,rows.slice(i,i+maxRows),schedules.length));
  return {plan,schedules,openings:rows};
}
