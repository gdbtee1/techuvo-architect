/** Unified roof assembly: pure building-to-roof conversion, independent of React. */
import type { FloorPlan } from '../../types/architecture';
import type { LRoof } from './detectLRoof';
import { solveRectangularRoofSections, type Section, type Result } from './roofSectionSolver';

export type RoofAssembly = { sections: Section[]; result: Result; warnings: string[]; eave: number; levelId: string };
const clamp = (value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
export function assembleRoof(plan:FloorPlan,shape:LRoof|null):RoofAssembly {
 const cfg=plan.roof;
 const style=cfg?.style??'gable';
 const pitch=style==='flat'?0:clamp(cfg?.pitch??29,1,65);
 const overhang=clamp(cfg?.overhang??0.42,0,1.5);
 const levels=plan.levels??[];
 const occupied=levels.filter(l=>l.walls.length>0);
 const roofTop=(level:typeof levels[number])=>level.elevation+Math.max(level.height,...level.walls.map(w=>w.height));
 const upper=occupied.length?occupied.reduce((a,b)=>roofTop(a)>=roofTop(b)?a:b):undefined;
 const walls=upper?.walls.length?upper.walls:plan.walls;
 const eave=upper?roofTop(upper):Math.max(2.7,...walls.map(w=>w.height));
 const levelId=upper?.id??'base';
 const warnings:string[]=[];
 if(!walls.length)return {sections:[],result:{triangles:[],ridgeSegments:[],warnings:[]},warnings:['No walls available for roof generation'],eave,levelId};
 const mk=(id:string,x0:number,x1:number,z0:number,z1:number):Section=>{
  const width=x1-x0,depth=z1-z0,sculpt=cfg?.sculptSections?.[id];
  const riseCandidate=sculpt?.targetRise??cfg?.targetRidgeRise;
  const rise=typeof riseCandidate==='number'&&Number.isFinite(riseCandidate)&&riseCandidate>=0.25&&riseCandidate<=10?riseCandidate:undefined;
  const sectionPitch=typeof sculpt?.pitch==='number'&&Number.isFinite(sculpt.pitch)&&sculpt.pitch>=1&&sculpt.pitch<=70?sculpt.pitch:pitch;
  const ridgeOffset=typeof sculpt?.ridgeOffset==='number'&&Number.isFinite(sculpt.ridgeOffset)&&Math.abs(sculpt.ridgeOffset)<=0.4?sculpt.ridgeOffset:0;
  const ridgeAxis=cfg?.ridgeDirection==='x'?'x':cfg?.ridgeDirection==='z'?'y':width>=depth?'x':'y';
  const run=(ridgeAxis==='x'?depth:width)/(style==='shed'?1:2);
  const derivedPitch=rise===undefined||style==='flat'?sectionPitch:Math.atan2(rise,run)*180/Math.PI;
  if(derivedPitch>70)warnings.push(`${id}: requested ridge rise exceeds 70° slope; capped`);
  return {id,levelId,rect:{x:x0,y:z0,width,depth},eave,pitchDeg:clamp(derivedPitch,0,70),kind:style,ridgeAxis,ridgeOffset,materialId:'roof'};
 };
 let sections:Section[];
 if(shape&&!cfg?.footprint){
  const {minX,maxX,minZ,maxZ,xCut,zCut,missingX,missingZ}=shape;
  const vx0=missingX==='max'?minX:xCut,vx1=missingX==='max'?xCut:maxX;
  const hz0=missingZ==='max'?minZ:zCut,hz1=missingZ==='max'?zCut:maxZ;
  sections=[mk('wing-vertical',vx0-overhang,vx1+overhang,minZ-overhang,maxZ+overhang),mk('wing-horizontal',minX-overhang,maxX+overhang,hz0-overhang,hz1+overhang)];
 }else{
  const pts=walls.flatMap(w=>[w.start,w.end]);
  const xs=pts.map(q=>q.x),zs=pts.map(q=>q.y);
  sections=[mk('main',Math.min(...xs)-overhang,Math.max(...xs)+overhang,Math.min(...zs)-overhang,Math.max(...zs)+overhang)];
  if(cfg?.footprint?.length)warnings.push('Custom footprint not yet supported by pitched experimental solver; using upper-level envelope');
 }
 if(sections.some(s=>s.rect.width<=0.05||s.rect.depth<=0.05))return {sections:[],result:{triangles:[],ridgeSegments:[],warnings:[]},warnings:[...warnings,'Degenerate roof footprint'],eave,levelId};
 try {const result=solveRectangularRoofSections(sections);return {sections,result,warnings:[...warnings,...result.warnings],eave,levelId};}
 catch(error){return {sections:[],result:{triangles:[],ridgeSegments:[],warnings:[]},warnings:[...warnings,`Roof solver rejected geometry: ${String(error)}`],eave,levelId};}
}
