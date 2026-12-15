/** V79.10: Source-to-vector drawing parity for preliminary concept packages.
 * NO geometry modification or construction/code certification.
 * Per-floor sheet geometry and schedules are checked against the exact saved
 * wall/opening lists used by the editor; no Three.js screenshots involved.
 */
import type { FloorPlan, Wall, Opening } from '../../types/architecture';
import { detectPlanarRooms } from '../geometry/planarRooms';
import { buildDrawingPackageV79, type DrawingPackageV79 } from '../drawings/drawingPackageV79';
import type { SheetSizeV78, SheetScaleV78 } from '../drawings/drawingSheetV78';

export type ParitySeverityV7910='error'|'review';
export type ParityFindingV7910={severity:ParitySeverityV7910;code:string;levelId:string;message:string};
export type FloorParityV7910={levelId:string;levelName:string;walls:number;rooms:number;openings:number;scale:string;paperWidthMm:number;paperHeightMm:number;printable:boolean;errors:number;reviewItems:number;findings:ParityFindingV7910[]};
export type DrawingConsistencyReportV7910={version:'79.10';units:'meters';levelsChecked:number;errors:number;reviewItems:number;constructionApproved:false;codeApproved:false;threeDMeshVerified:false;status:'mismatch'|'review'|'limited-parity';floors:FloorParityV7910[];findings:ParityFindingV7910[]};
export type ParityOptionsV7910={sheetSize:SheetSizeV78;scale:SheetScaleV78;selectedLevelId?:string;selectedDrawing?:DrawingPackageV79};

const close=(a:number,b:number,tolerance=0.005)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tolerance;
const viewBox=(svg:string)=>/\bviewBox="0 0 ([0-9.]+) ([0-9.]+)"/.exec(svg);
const sheetDimension=(svg:string,attribute:'width'|'height')=>{
  const match=new RegExp('\\b'+attribute+'="([0-9.]+)mm"').exec(svg);
  return match?Number(match[1]):NaN;
};
const bounds=(walls:Wall[])=>{
  const pts=walls.flatMap(w=>[w.start,w.end,...w.curveControl?[w.curveControl]:[]]);
  if(!pts.length)return null;
  if(pts.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
  return {width:Math.max(...pts.map(p=>p.x))-Math.min(...pts.map(p=>p.x)),depth:Math.max(...pts.map(p=>p.y))-Math.min(...pts.map(p=>p.y))};
};
const resolveLevels=(plan:FloorPlan)=>plan.levels?.length
  ?plan.levels.map(l=>({id:l.id,name:l.name,walls:plan.activeLevelId===l.id?plan.walls:l.walls,openings:plan.activeLevelId===l.id?plan.openings:l.openings,spaces:plan.activeLevelId===l.id?plan.spaces:l.spaces}))
  :[{id:'current',name:'Floor Plan',walls:plan.walls,openings:plan.openings,spaces:plan.spaces}];
const isMatch=(source:Opening,target:{id:string;type:string;width:number;height:number;sillHeight:number})=>source.id===target.id&&source.type===target.type&&close(source.width,target.width,0.0001)&&close(source.height,target.height,0.0001)&&close(source.sillHeight,target.sillHeight,0.0001);

export function auditDrawingConsistencyV7910(plan:FloorPlan,opts:ParityOptionsV7910):DrawingConsistencyReportV7910{
  const floors:FloorParityV7910[]=[];
  const all:ParityFindingV7910[]=[];
  for(const [index,level] of resolveLevels(plan).entries()){
    const issue=(severity:ParitySeverityV7910,code:string,message:string)=>{
      const f={severity,code,levelId:level.id,message};findings.push(f);all.push(f);
    };
    const findings:ParityFindingV7910[]=[];
    const rooms=detectPlanarRooms(level.walls);
    const built=opts.selectedLevelId===level.id&&opts.selectedDrawing?opts.selectedDrawing:buildDrawingPackageV79({
      projectName:plan.name,levelName:level.name,sheetNumber:`A-${101+index}`,walls:level.walls,
      openings:level.openings,spaces:level.spaces,rooms,sheetSize:opts.sheetSize,scale:opts.scale,
      issuedOn:'2000-01-01',
    });
    const sheet=built.plan;
    const expected=opts.sheetSize==='arch-d'?{w:914.4,h:609.6}:{w:431.8,h:279.4};
    if(!close(sheet.paperWidthMm,expected.w,0.001)||!close(sheet.paperHeightMm,expected.h,0.001))
      issue('error','PAPER_SIZE_MISMATCH',`Sheet metadata is not the selected ${opts.sheetSize} paper size.`);
    const vb=viewBox(sheet.svg);
    if(!close(sheetDimension(sheet.svg,'width'),expected.w,0.001)||!close(sheetDimension(sheet.svg,'height'),expected.h,0.001)||!vb||!close(Number(vb[1]),expected.w,0.001)||!close(Number(vb[2]),expected.h,0.001))
      issue('error','SVG_PHYSICAL_SIZE_MISMATCH','Vector sheet physical dimensions/viewBox disagree with the selected paper.');
    if(!sheet.svg.includes('NOT FOR CONSTRUCTION OR PERMIT'))issue('error','DISCLAIMER_MISSING','The preliminary concept disclaimer is missing from the floor-plan sheet.');
    if(!Number.isFinite(sheet.scaleDenominator)||sheet.scaleDenominator<=0)issue('error','DRAWING_SCALE_INVALID','Drawing scale denominator is missing or invalid.');
    if(opts.scale!=='auto'&&!close(Number(opts.scale.slice(2)),sheet.scaleDenominator,0))
      issue('error','DRAWING_SCALE_MISMATCH','Selected scale does not match the exported plan scale.');
    const bb=bounds(level.walls);
    if(bb){
      // The two global dimensions use 3mm type, in X-then-Y order.
      // Don't accept another matching dimension somewhere else on the sheet.
      const labels=Array.from(sheet.svg.matchAll(/<text[^>]*font-size="3"[^>]*>([0-9]+\.[0-9]{2}) m<\/text>/g),m=>Number(m[1]));
      if(labels.length!==2||!close(labels[0],Number(bb.width.toFixed(2)),0.001)||!close(labels[1],Number(bb.depth.toFixed(2)),0.001))
        issue('error','OVERALL_DIMENSIONS_MISMATCH','Overall X/Y dimension labels disagree with the saved wall extents.');
      if(bb.width<=0.001||bb.depth<=0.001)issue('review','PLAN_EXTENTS_DEGENERATE','Building footprint is not two-dimensional.');
    }else if(level.walls.length)issue('error','WALL_BOUNDS_INVALID','Saved walls contain invalid/non-finite coordinates.');
    if(sheet.roomsDrawn!==rooms.length)issue('error','ROOM_COUNT_MISMATCH',`Detected ${rooms.length} enclosed regions but drawing reports ${sheet.roomsDrawn}.`);
    if(level.walls.some(w=>w.curveControl))issue('review','CURVED_WALL_EXTENT_REVIEW','Curved walls require an independent continuous-arc geometry/annotation review.');
    if(level.walls.some(w=>w.sculptCutsV73Q7?.length))issue('review','SCULPTED_WALL_REVIEW','Sculpted wall cutouts are not fully dimensioned in vector plans.');
    const byId=new Map(level.openings.map(o=>[o.id,o]));
    if(built.openings.length!==sheet.openingsDrawn)
      issue('error','OPENING_COUNT_MISMATCH',`The plan reports ${sheet.openingsDrawn} openings but schedules contain ${built.openings.length}.`);
    if(built.schedules.reduce((sum,s)=>sum+s.rows,0)!==built.openings.length)
      issue('error','SCHEDULE_ROW_MISMATCH','Opening schedule pages omit or duplicate rows.');
    const tags=new Set<string>();const ids=new Set<string>();
    for(const item of built.openings){
      if(tags.has(item.tag)||ids.has(item.id))issue('error','DUPLICATE_SCHEDULE_ENTRY',`Duplicate tag or source opening ID in schedule: ${item.tag}.`);
      tags.add(item.tag);ids.add(item.id);
      const original=byId.get(item.id);
      if(!original||!isMatch(original,item))issue('error','OPENING_DIMENSION_MISMATCH',`Schedule ${item.tag} does not match canonical opening dimensions.`);
      if(!sheet.svg.includes(`>${item.tag}</text>`))issue('error','PLAN_TAG_MISMATCH',`Opening ${item.tag} is in the schedule but its plan tag is missing.`);
    }
    if(level.openings.length!==built.openings.length)
      issue('error','UNSCHEDULED_OPENINGS',`${level.openings.length-built.openings.length} saved openings are missing from the schedule; inspect hosts/dimensions.`);
    for(const schedule of built.schedules){
      if(!close(sheetDimension(schedule.svg,'width'),expected.w,0.001)||!close(sheetDimension(schedule.svg,'height'),expected.h,0.001))
        issue('error','SCHEDULE_PAPER_MISMATCH','Opening schedule sheet does not match the floor-plan paper size.');
      if(!schedule.svg.includes('NOT FOR CONSTRUCTION OR PERMIT'))issue('error','SCHEDULE_DISCLAIMER_MISSING','Schedule disclaimer is missing.');
    }
    if(!sheet.printable)issue('review','SHEET_NOT_PRINTABLE','Selected paper/scale cannot fit this floor; select a larger sheet or smaller scale.');
    // These architectural details are not yet independently verified; never certify them based on this audit.
    if(level.openings.some(o=>o.type==='door'))issue('review','DOOR_HANDING_REVIEW','Door handing/swing is schematic and must be authored and verified.');
    if(sheet.warnings.some(w=>w.includes('suppressed')))issue('review','DIMENSIONS_SUPPRESSED','Some small dimensions are omitted to prevent label collisions.');
    if(level.walls.length)issue('review','FULL_CONSTRUCTION_REVIEW','Continuous 3D mesh, structure, roof supports, stair code compliance and complete dimension chains are not certified.');
    const errors=findings.filter(f=>f.severity==='error').length;
    floors.push({levelId:level.id,levelName:level.name,walls:level.walls.length,rooms:rooms.length,openings:level.openings.length,scale:sheet.scaleLabel,paperWidthMm:sheet.paperWidthMm,paperHeightMm:sheet.paperHeightMm,printable:sheet.printable,errors,reviewItems:findings.length-errors,findings});
  }
  const errors=all.filter(f=>f.severity==='error').length;
  const reviewItems=all.length-errors;
  return {version:'79.10',units:'meters',levelsChecked:floors.length,errors,reviewItems,constructionApproved:false,codeApproved:false,threeDMeshVerified:false,status:errors?'mismatch':reviewItems?'review':'limited-parity',floors,findings:all};
}
