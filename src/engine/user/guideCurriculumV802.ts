/** V80.2. Tutorial-only content and safe local screenshot manifest validation.
 * No authoring/compliance logic; never mutates the architectural plan.
 */
import type { UserToolV80 } from './userToolsV80';

export type GuideStepV802 = {
  id:string;
  title:string;
  instruction:string;
  tip?:string;
  tool?:UserToolV80;
};
export type GuideTourV802 = {id:string;title:string;description:string;steps:readonly GuideStepV802[]};

export const GUIDE_TOURS_V802: readonly GuideTourV802[] = [
  {id:'getting-started',title:'Get started',description:'Open a concept and find your way around.',steps:[
    {id:'start-project',title:'Choose a project',instruction:'Select Create project at the top of the editor. Choose a new design or one of the available prebuilt concepts. The walkthrough begins once a plan is open.',tip:'Keep this guided panel open while you explore the controls.'},
    {id:'find-views',title:'Switch between 2D and 3D',instruction:'Use the 2D, 3D, and SPLIT buttons above the canvas to inspect the plan and the model together.',tool:'rooms'},
    {id:'save-work',title:'Save and review changes',instruction:'Use the existing save/export controls for your project, and Undo/Redo to check modifications before moving on.'},
  ]},
  {id:'rooms-walls',title:'Rooms & walls',description:'Change layout without leaving disconnected geometry.',steps:[
    {id:'select-wall',title:'Start with the Wall tool',instruction:'Select Walls. In the floor plan, click the starting point and then click the ending point of a straight wall.',tool:'walls',tip:'Green/blue construction guides help snap endpoints.'},
    {id:'connect-walls',title:'Connect the room boundary',instruction:'Create the other sides, snapping each endpoint to the neighboring wall. Close the perimeter so the room detector can recognize the space.',tool:'walls'},
    {id:'inspect-room',title:'Select and name the room',instruction:'Choose Rooms and select an enclosed room on the floor plan. Use the available inspector to review its name and measured area.',tool:'rooms'},
    {id:'check-layout',title:'Check your changes',instruction:'Review the 3D view and Building Integrity warnings. If an edit is rejected, correct the geometry rather than forcing the change.',tool:'rooms'},
  ]},
  {id:'doors-windows',title:'Doors & windows',description:'Add real hosted openings to a wall.',steps:[
    {id:'place-door',title:'Place a door',instruction:'Select Doors and click a wall segment in the floor plan. A door must fit within its host wall and satisfy the editor’s available constraints.',tool:'door'},
    {id:'adjust-opening',title:'Review door dimensions',instruction:'Select the placed door and inspect the available width, height, finish, and placement options. Door handing still needs review.',tool:'door'},
    {id:'place-window',title:'Place a window',instruction:'Select Windows and click a wall. Check the opening’s dimensions and sill settings in Object Properties.',tool:'window'},
  ]},
  {id:'stairs',title:'Stairs & upper floors',description:'Connect floors and review stair openings.',steps:[
    {id:'choose-levels',title:'Set up two levels',instruction:'Use Building Levels to add or switch between floors. Confirm the upper-floor elevation before inserting a staircase.'},
    {id:'place-stairs',title:'Place the staircase',instruction:'Select Stairs and follow the existing placement and preview controls. The stair should connect the correct floors.',tool:'stairs'},
    {id:'check-stairwell',title:'Inspect the slab opening',instruction:'Switch to the upper floor and check that the linked opening follows the staircase. Review any stair headroom warnings.',tool:'stairs',tip:'Preliminary checks do not certify code compliance.'},
  ]},
  {id:'roof',title:'Roof design',description:'Use the same roof engine as the advanced editor.',steps:[
    {id:'open-roof',title:'Open Roof Designer',instruction:'Select Roof to reveal the existing roof design tools. Choose a roof option supported by the current model.',tool:'roof'},
    {id:'review-overhang',title:'Adjust roof settings',instruction:'Check pitch, overhang and the roof preview. Inspect any junction or geometry warnings before committing changes.',tool:'roof'},
  ]},
  {id:'porch-site',title:'Porch & landscape',description:'Add exterior platforms and adjust your site.',steps:[
    {id:'open-porch',title:'Add a porch or patio',instruction:'Select Porch to open the exterior platform controls. Choose a platform type and review its dimensions before adding it.',tool:'porch'},
    {id:'check-platform',title:'Inspect the new platform',instruction:'Select your saved platform and adjust width, projection, finish and elevation using the available controls.',tool:'porch'},
    {id:'open-site',title:'Set acreage and environment',instruction:'Select Land to open Site settings. Choose a lot size and an environment preset, then review the ground and boundaries.',tool:'landscape'},
  ]},
  {id:'finishes',title:'Wall finishes',description:'Change interior materials from the model view.',steps:[
    {id:'enter-finishes',title:'Open the 3D material inspector',instruction:'Select Finishes, then click the wall surface you want to change in 3D.',tool:'materials'},
    {id:'apply-finish',title:'Choose a wall-side finish',instruction:'In Wall Properties, select the room-facing or exterior face and apply the intended finish. The available options depend on the selected object.',tool:'materials'},
    {id:'walk-check',title:'Review from the room',instruction:'Use Walk to inspect the finished surface from inside the house. Walk + Edit provides additional controls where supported.',tool:'materials'},
  ]},
  {id:'print',title:'Print floor plans',description:'Produce preliminary, measured vector plans.',steps:[
    {id:'open-print',title:'Open Print Plans',instruction:'Select Print to open Floor Plans & Printing. Choose the intended floor, paper size and architectural scale.',tool:'print'},
    {id:'check-warnings',title:'Review the integrity report',instruction:'Read all drawing and model warnings before exporting. Critical geometry inconsistencies can prevent dimensioned printing.',tool:'print'},
    {id:'print-to-scale',title:'Print at actual size',instruction:'Print the vector sheet or Save as PDF. For measured drawings, print at 100% / Actual Size on the selected paper format—not Fit to Page.',tool:'print',tip:'Drawings are preliminary concepts and require professional review.'},
  ]},
];

export type GuideImagesV802 = Record<string,string>;
const BASE='/assets/guides/v80/';
const SAFE_IMAGE=/^[a-z0-9][a-z0-9._-]*\.(?:png|jpg|jpeg|webp)$/i;
export function guideImagePathV802(key:string,value:unknown):string|null {
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(key))return null;
  if(typeof value!=='string'||!SAFE_IMAGE.test(value)||value.includes('..'))return null;
  return BASE+value;
}
export function parseGuideImagesV802(data:unknown):GuideImagesV802 {
  if(!data||typeof data!=='object'||Array.isArray(data))return {};
  const source=(data as {screenshots?:unknown}).screenshots;
  if(!source||typeof source!=='object'||Array.isArray(source))return {};
  const output:GuideImagesV802={};
  for(const [key,value] of Object.entries(source)){
    const path=guideImagePathV802(key,value);
    if(path)output[key]=path;
  }
  return output;
}
export function guideStepKeyV802(tourId:string,stepId:string):string {return `${tourId}.${stepId}`;}
