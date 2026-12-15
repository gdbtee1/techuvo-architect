/**
 * Techuvo V78.1 preliminary vector drawing sheet.
 * Geometry is derived from the SAME stored wall/opening/room objects as 2D/3D.
 * No raster screenshot; no changes to authored geometry.
 * Does not claim code-complete, approved, engineered, or permit-ready drawings.
 */
import type { ArchitecturalSpace, Opening, Point2D, Wall } from '../../types/architecture';
import type { PlanarRoom } from '../geometry/planarRooms';
import { wallArcSegments } from '../geometry/curvedWall';

export type SheetSizeV78 = 'tabloid' | 'arch-d';
export type SheetScaleV78 = 'auto' | '1:48' | '1:50' | '1:96' | '1:100' | '1:200';
export interface DrawingInputV78 {
  projectName: string;
  levelName: string;
  sheetNumber: string;
  walls: Wall[];
  openings: Opening[];
  spaces?: ArchitecturalSpace[];
  rooms: PlanarRoom[];
  sheetSize: SheetSizeV78;
  scale: SheetScaleV78;
  issuedOn?: string;
}
export interface DrawingResultV78 {
  svg: string;
  paperWidthMm: number;
  paperHeightMm: number;
  scaleLabel: string;
  scaleDenominator: number;
  warnings: string[];
  printable: boolean;
  roomsDrawn: number;
  openingsDrawn: number;
}

const PAPER = {
  tabloid: {width: 431.8, height: 279.4}, // 17 x 11 inches
  'arch-d': {width: 914.4, height: 609.6}, // 36 x 24 inches
} as const;
const escapeXml = (value: string): string => String(value)
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const fmt = (n:number):string => (Number.isFinite(n) ? n : 0).toFixed(3);
const hyp = (a: Point2D,b:Point2D) => Math.hypot(a.x-b.x,a.y-b.y);
const safe = (s:string) => escapeXml(s.trim().slice(0,96));
const pointInPolygon = (p:Point2D, polygon:Point2D[]):boolean => {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if ((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
  }
  return inside;
};
const polygonCentroid=(points:Point2D[]):Point2D=>{
  if(!points.length)return {x:0,y:0};
  let twice=0,x=0,y=0;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    const cross=a.x*b.y-b.x*a.y;
    twice+=cross;x+=(a.x+b.x)*cross;y+=(a.y+b.y)*cross;
  }
  if(Math.abs(twice)<1e-6)return {x:points.reduce((v,p)=>v+p.x,0)/points.length,y:points.reduce((v,p)=>v+p.y,0)/points.length};
  return {x:x/(3*twice),y:y/(3*twice)};
};
const bounds=(walls:Wall[])=>{
  const pts=walls.flatMap(w=>[w.start,w.end,...(w.curveControl?[w.curveControl]:[])]);
  if(!pts.length)return null;
  return {minX:Math.min(...pts.map(p=>p.x)),maxX:Math.max(...pts.map(p=>p.x)),minY:Math.min(...pts.map(p=>p.y)),maxY:Math.max(...pts.map(p=>p.y))};
};
const dimensionText=(meters:number)=>`${meters.toFixed(2)} m`;
const scaleText=(n:number)=>n===48?'1/4" = 1\'-0"':n===96?'1/8" = 1\'-0"':`1:${n}`;
const vec=(x:number,y:number)=>`${fmt(x)},${fmt(y)}`;

export function buildDrawingSheetV78(input:DrawingInputV78):DrawingResultV78 {
  const paper=PAPER[input.sheetSize];
  const width=paper.width,height=paper.height;
  const warnings:string[]=[];
  const bb=bounds(input.walls);
  const margin=18, titleWidth=61, reservedBottom=34;
  const plotWidth=width-margin*2-titleWidth-11;
  const plotHeight=height-margin*2-reservedBottom;
  const xSpan=(bb?.maxX??0)-(bb?.minX??0);
  const ySpan=(bb?.maxY??0)-(bb?.minY??0);
  const widthNeeded=xSpan+5, heightNeeded=ySpan+5; // reserve dim-chain spacing
  const options=[48,50,96,100,200];
  const denominator=input.scale==='auto'
    ? (options.find(d => widthNeeded*1000/d<=plotWidth && heightNeeded*1000/d<=plotHeight)??200)
    : Number(input.scale.split(':')[1]);
  const factor=1000/denominator;
  const fits=widthNeeded*factor<=plotWidth+0.001 && heightNeeded*factor<=plotHeight+0.001;
  if(!bb)warnings.push('No walls on this level: cannot generate a plan sheet.');
  if(bb && !fits) warnings.push(`Selected scale ${scaleText(denominator)} does not fit this ${input.sheetSize==='arch-d'?'ARCH D':'Tabloid'} sheet. Choose a smaller scale or larger paper. Nothing has been silently rescaled.`);
  if(input.rooms.length===0 && input.walls.length>0)warnings.push('No enclosed rooms were detected. Check wall joins and geometry before relying on calculated areas.');
  if(input.openings.some(o=>!input.walls.some(w=>w.id===o.wallId)))warnings.push('Some openings reference missing walls and cannot be drawn.');
  if(input.openings.some(o=>o.type==='door'))warnings.push('Door swing/handing is not yet authored; illustrated swings are schematic and must be verified.');
  if(input.walls.some(w=>Boolean(w.sculptCutsV73Q7?.length)))warnings.push('Custom wall sculpture/cutouts are not fully represented on this preliminary plan.');
  const originX=margin+23+(bb?Math.max(0,(plotWidth-widthNeeded*factor)/2):0);
  const originY=margin+17+(bb?Math.max(0,(plotHeight-heightNeeded*factor)/2):0);
  const X=(m:number)=>originX+(m-(bb?.minX??0))*factor;
  const Y=(m:number)=>originY+(m-(bb?.minY??0))*factor;
  const pieces:string[]=[];
  const push=(s:string)=>pieces.push(s);
  push(`<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(width)}mm" height="${fmt(height)}mm" viewBox="0 0 ${fmt(width)} ${fmt(height)}" role="img" aria-label="${safe(input.projectName)} ${safe(input.levelName)} preliminary floor plan">`);
  push(`<rect x="0" y="0" width="${fmt(width)}" height="${fmt(height)}" fill="#fff"/>`);
  push(`<g font-family="Arial,Helvetica,sans-serif" fill="#111">`);
  push(`<rect x="${margin/2}" y="${margin/2}" width="${fmt(width-margin)}" height="${fmt(height-margin)}" stroke="#111" stroke-width="0.35" fill="none"/>`);
  const tX=width-margin-titleWidth;
  push(`<line x1="${fmt(tX)}" y1="${margin/2}" x2="${fmt(tX)}" y2="${fmt(height-margin/2)}" stroke="#222" stroke-width="0.5"/>`);
  push(`<text x="${fmt(tX+5)}" y="${fmt(margin+5)}" font-size="4.5" font-weight="bold">TECHUVO ARCHITECT</text>`);
  push(`<text x="${fmt(tX+5)}" y="${fmt(margin+15)}" font-size="3">PROJECT</text>`);
  push(`<text x="${fmt(tX+5)}" y="${fmt(margin+21)}" font-size="3.4" font-weight="bold">${safe(input.projectName).slice(0,60)}</text>`);
  push(`<text x="${fmt(tX+5)}" y="${fmt(margin+31)}" font-size="3">DRAWING</text>`);
  push(`<text x="${fmt(tX+5)}" y="${fmt(margin+37)}" font-size="3.5">${safe(input.levelName)} — Floor Plan</text>`);
  push(`<text x="${fmt(tX+5)}" y="${fmt(margin+47)}" font-size="3">SCALE (WHEN PRINTED AT 100%)</text>`);
  push(`<text x="${fmt(tX+5)}" y="${fmt(margin+53)}" font-size="3.8" font-weight="bold">${safe(scaleText(denominator))}</text>`);
  push(`<text x="${fmt(tX+5)}" y="${fmt(margin+65)}" font-size="3">ISSUED</text>`);
  push(`<text x="${fmt(tX+5)}" y="${fmt(margin+71)}" font-size="3.2">${safe(input.issuedOn??new Date().toISOString().slice(0,10))}</text>`);
  push(`<line x1="${fmt(tX)}" y1="${fmt(height-48)}" x2="${fmt(width-margin/2)}" y2="${fmt(height-48)}" stroke="#222" stroke-width="0.5"/>`);
  push(`<text x="${fmt(tX+4)}" y="${fmt(height-40)}" font-size="2.8" font-weight="bold">PRELIMINARY CONCEPT</text>`);
  push(`<text x="${fmt(tX+4)}" y="${fmt(height-34)}" font-size="2.5">NOT FOR CONSTRUCTION OR PERMIT</text>`);
  push(`<text x="${fmt(tX+4)}" y="${fmt(height-28)}" font-size="2.3">Local professional review required.</text>`);
  push(`<text x="${fmt(tX+4)}" y="${fmt(height-14)}" font-size="6" font-weight="bold">${safe(input.sheetNumber)}</text>`);
  push(`<text x="${fmt(margin)}" y="${fmt(height-margin/2-3)}" font-size="2.6">Units: m  |  Vector geometry from architectural model  |  Print at 100% / Actual size</text>`);

  if(bb){
    // Wall geometry is cut around hosted door/window openings using true arc-distance offsets.
    for(const wall of input.walls){
      const segments=wallArcSegments(wall);
      const len=segments.length?segments[segments.length-1].to:0;
      const openings=input.openings.filter(o=>o.wallId===wall.id&&o.width>0&&o.offset-o.width/2>=-0.001&&o.offset+o.width/2<=len+0.001);
      const splits=[0,len,...openings.flatMap(o=>[o.offset-o.width/2,o.offset+o.width/2])].filter(v=>Number.isFinite(v)).sort((a,b)=>a-b);
      for(const seg of segments){
        for(let i=1;i<splits.length;i++){
          const a=Math.max(seg.from,splits[i-1]),b=Math.min(seg.to,splits[i]);
          if(b-a<0.001)continue;
          const mid=(a+b)/2;
          if(openings.some(o=>Math.abs(o.offset-mid)<o.width/2-0.0001))continue;
          const interpolate=(distance:number):Point2D=>{
            const t=(distance-seg.from)/seg.length;
            return {x:seg.start.x+(seg.end.x-seg.start.x)*t,y:seg.start.y+(seg.end.y-seg.start.y)*t};
          };
          const p=interpolate(a),q=interpolate(b);
          const vx=(q.x-p.x)/Math.max(hyp(p,q),1e-8),vy=(q.y-p.y)/Math.max(hyp(p,q),1e-8);
          const nx=-vy*wall.thickness/2,ny=vx*wall.thickness/2;
          push(`<polygon points="${vec(X(p.x+nx),Y(p.y+ny))} ${vec(X(q.x+nx),Y(q.y+ny))} ${vec(X(q.x-nx),Y(q.y-ny))} ${vec(X(p.x-nx),Y(p.y-ny))}" fill="#d2d2d2" stroke="#111" stroke-width="0.28"/>`);
        }
      }
      if(len<0.001)warnings.push(`Zero-length wall: ${wall.id}`);
    }
    let windowCount=0, doorCount=0;
    for(const opening of input.openings){
      const wall=input.walls.find(w=>w.id===opening.wallId);
      if(!wall)continue;
      const segments=wallArcSegments(wall);
      const length=segments.length?segments[segments.length-1].to:0;
      if(opening.offset<0||opening.offset>length||opening.width<=0){warnings.push(`Opening ${opening.id} lies outside its host wall.`);continue;}
      const seg=segments.find(s=>opening.offset<=s.to)??segments[segments.length-1];
      if(!seg)continue;
      const t=(opening.offset-seg.from)/seg.length;
      const cx=seg.start.x+(seg.end.x-seg.start.x)*t,cy=seg.start.y+(seg.end.y-seg.start.y)*t;
      const dx=(seg.end.x-seg.start.x)/seg.length,dy=(seg.end.y-seg.start.y)/seg.length;
      const half=opening.width/2;
      const p={x:cx-dx*half,y:cy-dy*half},q={x:cx+dx*half,y:cy+dy*half};
      const n={x:-dy,y:dx};
      if(opening.type==='window'){
        windowCount++;
        for(const z of [-0.2,0,0.2])push(`<line x1="${fmt(X(p.x+n.x*wall.thickness*z))}" y1="${fmt(Y(p.y+n.y*wall.thickness*z))}" x2="${fmt(X(q.x+n.x*wall.thickness*z))}" y2="${fmt(Y(q.y+n.y*wall.thickness*z))}" stroke="#111" stroke-width="0.18"/>`);
        push(`<text x="${fmt(X(cx+n.x*.7))}" y="${fmt(Y(cy+n.y*.7))}" font-size="2.4" text-anchor="middle" fill="#111">W${windowCount}</text>`);
      }else{
        doorCount++;
        // Indicative only: the current schema does not record door handing/swing direction.
        const hinge=p,leaf={x:hinge.x+n.x*opening.width,y:hinge.y+n.y*opening.width};
        push(`<line x1="${fmt(X(hinge.x))}" y1="${fmt(Y(hinge.y))}" x2="${fmt(X(leaf.x))}" y2="${fmt(Y(leaf.y))}" stroke="#111" stroke-width="0.26"/>`);
        const radius=opening.width*factor;
        const a1=Math.atan2(Y(q.y)-Y(hinge.y),X(q.x)-X(hinge.x));
        const a2=Math.atan2(Y(leaf.y)-Y(hinge.y),X(leaf.x)-X(hinge.x));
        const sweep=(a2-a1+Math.PI*2)%(Math.PI*2);
        const flag=sweep<=Math.PI?1:0;
        push(`<path d="M ${fmt(X(q.x))} ${fmt(Y(q.y))} A ${fmt(radius)} ${fmt(radius)} 0 0 ${flag} ${fmt(X(leaf.x))} ${fmt(Y(leaf.y))}" fill="none" stroke="#555" stroke-width="0.13" stroke-dasharray="1.2 0.75"/>`);
        push(`<text x="${fmt(X(cx+n.x*.6))}" y="${fmt(Y(cy+n.y*.6))}" font-size="2.2" text-anchor="middle">D${doorCount}</text>`);
      }
    }
    // Room labels are driven by canonical detected regions; space names use the stored geometry.
    for(const room of input.rooms){
      const c=polygonCentroid(room.points);
      const position=pointInPolygon(c,room.points)?c:room.points.reduce((v,p)=>({x:v.x+p.x/room.points.length,y:v.y+p.y/room.points.length}),{x:0,y:0});
      const name=input.spaces?.find(space=>space.kind==='interior'&&space.boundary.length>2&&pointInPolygon(position,space.boundary))?.name;
      if(room.area<2)continue;
      const label=safe(name&&name!=='Room floor'?name:`Room ${room.id.replace(/^room-/, '')}`).slice(0,45);
      const x=X(position.x),y=Y(position.y);
      push(`<text x="${fmt(x)}" y="${fmt(y)}" text-anchor="middle" font-size="2.7" font-weight="bold">${label}</text>`);
      push(`<text x="${fmt(x)}" y="${fmt(y+3.3)}" text-anchor="middle" font-size="2.3">${room.area.toFixed(1)} m²</text>`);
    }
    // Overall building extents; intermediate and opening dimension chains are deferred.
    const dY=Y(bb.maxY)+13, dX=X(bb.minX)-13;
    const x1=X(bb.minX),x2=X(bb.maxX),y1=Y(bb.minY),y2=Y(bb.maxY);
    push(`<g stroke="#444" fill="none" stroke-width="0.15">`);
    push(`<line x1="${fmt(x1)}" y1="${fmt(dY)}" x2="${fmt(x2)}" y2="${fmt(dY)}"/><line x1="${fmt(x1)}" y1="${fmt(y2+2)}" x2="${fmt(x1)}" y2="${fmt(dY+3)}"/><line x1="${fmt(x2)}" y1="${fmt(y2+2)}" x2="${fmt(x2)}" y2="${fmt(dY+3)}"/>`);
    push(`<line x1="${fmt(dX)}" y1="${fmt(y1)}" x2="${fmt(dX)}" y2="${fmt(y2)}"/><line x1="${fmt(x1-3)}" y1="${fmt(y1)}" x2="${fmt(dX-3)}" y2="${fmt(y1)}"/><line x1="${fmt(x1-3)}" y1="${fmt(y2)}" x2="${fmt(dX-3)}" y2="${fmt(y2)}"/>`);
    for(const [x,y] of [[x1,dY],[x2,dY],[dX,y1],[dX,y2]])push(`<path d="M ${fmt(x-1)} ${fmt(y+1)} l 2 -2"/>`);
    push(`</g>`);
    push(`<text x="${fmt((x1+x2)/2)}" y="${fmt(dY-2)}" text-anchor="middle" font-size="3">${dimensionText(xSpan)}</text>`);
    push(`<text x="${fmt(dX-2)}" y="${fmt((y1+y2)/2)}" text-anchor="middle" font-size="3" transform="rotate(-90 ${fmt(dX-2)} ${fmt((y1+y2)/2)})">${dimensionText(ySpan)}</text>`);
    push(`<g transform="translate(${fmt(tX+5)} ${fmt(height-76)})"><text font-size="3" font-weight="bold">SUMMARY</text><text y="6" font-size="2.8">Walls: ${input.walls.length}</text><text y="11" font-size="2.8">Doors: ${doorCount} / Windows: ${windowCount}</text><text y="16" font-size="2.8">Enclosed regions: ${input.rooms.length}</text></g>`);
  }
  push('</g></svg>');
  return {svg:pieces.join(''),paperWidthMm:width,paperHeightMm:height,scaleDenominator:denominator,scaleLabel:scaleText(denominator),warnings,printable:Boolean(bb&&fits),roomsDrawn:input.rooms.length,openingsDrawn:input.openings.filter(o=>input.walls.some(w=>w.id===o.wallId)).length};
}
