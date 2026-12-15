import type { ArchitecturalSpace, BuildingLevel, FloorPlan, Opening, Wall } from "../../types/architecture";

type Category = "residential" | "luxury" | "agricultural";
type Cell = { name: string; x: number; y: number; w: number; d: number; access?: string; glazing?: boolean };
type LevelSpec = { name: string; height: number; cells: Cell[]; entrances?: Array<[string,string]> };
const uid = () => crypto.randomUUID();
const eq = (a: number,b: number) => Math.abs(a-b)<0.001;
const round = (n:number) => Math.round(n*1000)/1000;
const key = (a:number,b:number,c:number,d:number) => `${round(a)},${round(b)}|${round(c)},${round(d)}`;

function constructLevel(spec:LevelSpec,index:number,elevation:number):BuildingLevel {
  const walls:Wall[]=[]; const openings:Opening[]=[]; const edgeMap=new Map<string,Wall>();
  const spaces:ArchitecturalSpace[]=[];
  const xs=[...new Set(spec.cells.flatMap(c=>[c.x,c.x+c.w]))].sort((a,b)=>a-b);
  const ys=[...new Set(spec.cells.flatMap(c=>[c.y,c.y+c.d]))].sort((a,b)=>a-b);
  const edges = (c:Cell): Array<[number,number,number,number]> => {
    const segments:Array<[number,number,number,number]>=[];
    for(const [a,b,d,e] of [[c.x,c.y,c.x+c.w,c.y],[c.x+c.w,c.y,c.x+c.w,c.y+c.d],[c.x+c.w,c.y+c.d,c.x,c.y+c.d],[c.x,c.y+c.d,c.x,c.y]]){
      const vertical=eq(a,d);
      const coords=(vertical?ys:xs).filter(v=>v>=Math.min(vertical?b:a,vertical?e:d)-0.001&&v<=Math.max(vertical?b:a,vertical?e:d)+0.001);
      for(let i=0;i<coords.length-1;i++){
        segments.push(vertical?[a,coords[i],a,coords[i+1]]:[coords[i],b,coords[i+1],b]);
      }
    }
    return segments;
  };
  // Shared edges are represented by one wall, never two coincident walls.
  for(const c of spec.cells){
    spaces.push({id:uid(),name:c.name,kind:"interior",boundary:[
      {x:c.x,y:c.y},{x:c.x+c.w,y:c.y},{x:c.x+c.w,y:c.y+c.d},{x:c.x,y:c.y+c.d}
    ],floor:{materialId:"concrete-polished",rotation:0,scale:1},elevation,visible:true,source:"manual"});
    for(const [x1,y1,x2,y2] of edges(c)){
      const k=[key(x1,y1,x2,y2),key(x2,y2,x1,y1)].sort()[0];
      if(!edgeMap.has(k)){
        const wall:Wall={id:uid(),start:{x:x1,y:y1},end:{x:x2,y:y2},height:spec.height,thickness:0.16};
        edgeMap.set(k,wall);walls.push(wall);
      }
    }
  }
  const findShared = (a:Cell,b:Cell):Wall|undefined => walls.find(w=>{
    const x1=w.start.x,y1=w.start.y,x2=w.end.x,y2=w.end.y;
    return edges(a).some(([ax,ay,bx,by])=> (eq(ax,x1)&&eq(ay,y1)&&eq(bx,x2)&&eq(by,y2))||(eq(ax,x2)&&eq(ay,y2)&&eq(bx,x1)&&eq(by,y1))) &&
      edges(b).some(([ax,ay,bx,by])=> (eq(ax,x1)&&eq(ay,y1)&&eq(bx,x2)&&eq(by,y2))||(eq(ax,x2)&&eq(ay,y2)&&eq(bx,x1)&&eq(by,y1)));
  });
  // Door openings are added only when two spaces share an entire wall.
  for(const c of spec.cells){
    if(!c.access) continue;
    const target=spec.cells.find(other=>other.name===c.access);
    if(!target) throw new Error(`Missing access target for ${c.name}`);
    const wall=findShared(c,target);
    if(!wall) throw new Error(`No shared wall between ${c.name} and ${target.name}`);
    if(openings.some(o=>o.wallId===wall.id&&o.type==="door"))continue;
    const len=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
    if(len<1.05) throw new Error(`Door wall too short: ${c.name}`);
    openings.push({id:uid(),wallId:wall.id,type:"door",offset:round(len/2),width:0.8,height:2.1,sillHeight:0});
  }
  // Windows only on edges not shared by two spaces; never inside a room partition.
  for(const c of spec.cells){
    if(!c.glazing)continue;
    for(const wall of walls){
      const matches=edges(c).some(([a,b,d,e])=> (eq(a,wall.start.x)&&eq(b,wall.start.y)&&eq(d,wall.end.x)&&eq(e,wall.end.y)) || (eq(a,wall.end.x)&&eq(b,wall.end.y)&&eq(d,wall.start.x)&&eq(e,wall.start.y)));
      if(!matches)continue;
      const count=spec.cells.filter(other=>edges(other).some(([a,b,d,e])=> (eq(a,wall.start.x)&&eq(b,wall.start.y)&&eq(d,wall.end.x)&&eq(e,wall.end.y)) || (eq(a,wall.end.x)&&eq(b,wall.end.y)&&eq(d,wall.start.x)&&eq(e,wall.start.y)))).length;
      const len=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
      if(count!==1||len<3.2||openings.some(o=>o.wallId===wall.id))continue;
      openings.push({id:uid(),wallId:wall.id,type:"window",offset:round(len/2),width:1.6,height:1.4,sillHeight:0.85});
    }
  }
  for(const [room,wallSide] of spec.entrances??[]){
    const c=spec.cells.find(c=>c.name===room);if(!c)throw new Error(`Unknown entrance ${room}`);
    const boundary=edges(c)[wallSide==="south"?0:wallSide==="east"?1:wallSide==="north"?2:3];
    const wall=walls.find(w=> (eq(w.start.x,boundary[0])&&eq(w.start.y,boundary[1])&&eq(w.end.x,boundary[2])&&eq(w.end.y,boundary[3])) || (eq(w.end.x,boundary[0])&&eq(w.end.y,boundary[1])&&eq(w.start.x,boundary[2])&&eq(w.start.y,boundary[3])));
    if(!wall)throw new Error(`Entrance wall missing for ${room}`);
    const len=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
    openings.push({id:uid(),wallId:wall.id,type:"door",offset:round(len/2),width:1.2,height:2.3,sillHeight:0});
  }
  return {id:uid(),name:spec.name,index,elevation,height:spec.height,walls,openings,sceneObjects:[],spaces};
}

const apartment:LevelSpec={name:"Apartment Level",height:3.25,cells:[
  {name:"West living / kitchen",x:0,y:0,w:10,d:6,access:"Stair core",glazing:true},
  {name:"West bedroom",x:0,y:6,w:6,d:5,access:"West living / kitchen",glazing:true},
  {name:"West bath",x:6,y:6,w:4,d:3,access:"West living / kitchen"},
  {name:"West laundry / storage",x:6,y:9,w:4,d:2,access:"West bath"},
  {name:"West balcony / study",x:0,y:11,w:10,d:3,access:"West bedroom",glazing:true},
  {name:"Stair core",x:10,y:0,w:4,d:6,glazing:false},
  {name:"Common landing",x:10,y:6,w:4,d:4,access:"Stair core"},
  {name:"Service shaft",x:10,y:10,w:4,d:4,access:"Common landing"},
  {name:"East living / kitchen",x:14,y:0,w:10,d:6,access:"Stair core",glazing:true},
  {name:"East bedroom",x:14,y:6,w:6,d:5,access:"East living / kitchen",glazing:true},
  {name:"East bath",x:20,y:6,w:4,d:3,access:"East living / kitchen"},
  {name:"East laundry / storage",x:20,y:9,w:4,d:2,access:"East bath"},
  {name:"East balcony / study",x:14,y:11,w:10,d:3,access:"East bedroom",glazing:true},
],entrances:[["Stair core","south"]]};

const luxuryGround:LevelSpec={name:"Ground Floor — Luxury Estate",height:3.8,cells:[
  {name:"Grand foyer / stair hall",x:8,y:0,w:8,d:8,glazing:true},
  {name:"Formal living",x:0,y:0,w:8,d:8,access:"Grand foyer / stair hall",glazing:true},
  {name:"Dining room",x:16,y:0,w:8,d:8,access:"Grand foyer / stair hall",glazing:true},
  {name:"Library",x:0,y:8,w:8,d:6,access:"Formal living",glazing:true},
  {name:"Grand stairwell",x:8,y:8,w:8,d:6,access:"Grand foyer / stair hall"},
  {name:"Chef kitchen",x:16,y:8,w:8,d:6,access:"Dining room",glazing:true},
  {name:"Guest suite",x:0,y:14,w:8,d:8,access:"Library",glazing:true},
  {name:"Gallery corridor",x:8,y:14,w:8,d:4,access:"Grand stairwell"},
  {name:"Pantry",x:16,y:14,w:8,d:4,access:"Chef kitchen"},
  {name:"Guest bathroom",x:8,y:18,w:4,d:4,access:"Gallery corridor"},
  {name:"Powder room",x:12,y:18,w:4,d:4,access:"Gallery corridor"},
  {name:"Breakfast room",x:16,y:18,w:8,d:4,access:"Pantry",glazing:true},
],entrances:[["Grand foyer / stair hall","south"]]};
const luxuryUpper:LevelSpec={name:"Second Floor — Private Suites",height:3.4,cells:[
  {name:"Primary bedroom",x:0,y:0,w:8,d:8,glazing:true},
  {name:"Upper gallery",x:8,y:0,w:8,d:8,access:"Primary bedroom",glazing:true},
  {name:"Bedroom 2",x:16,y:0,w:8,d:8,access:"Upper gallery",glazing:true},
  {name:"Primary dressing",x:0,y:8,w:8,d:6,access:"Primary bedroom"},
  {name:"Upper stair landing",x:8,y:8,w:8,d:6,access:"Upper gallery"},
  {name:"Bedroom 2 bath",x:16,y:8,w:8,d:6,access:"Bedroom 2"},
  {name:"Primary bathroom",x:0,y:14,w:8,d:8,access:"Primary dressing",glazing:true},
  {name:"Bedroom 3",x:8,y:14,w:8,d:8,access:"Upper stair landing",glazing:true},
  {name:"Bedroom 4",x:16,y:14,w:8,d:8,access:"Bedroom 2 bath",glazing:true},
]};
const agricultural:LevelSpec={name:"Agricultural Facility — Ground",height:5.5,cells:[
  {name:"Equipment receiving bay",x:0,y:0,w:10,d:10,glazing:false},
  {name:"Central equipment aisle",x:10,y:0,w:5,d:30,access:"Equipment receiving bay"},
  {name:"Grow house A",x:15,y:0,w:12,d:15,access:"Central equipment aisle",glazing:true},
  {name:"Grow house B",x:15,y:15,w:12,d:15,access:"Central equipment aisle",glazing:true},
  {name:"Wash / packing",x:0,y:10,w:10,d:10,access:"Central equipment aisle",glazing:true},
  {name:"Cold storage",x:0,y:20,w:10,d:10,access:"Wash / packing"},
],entrances:[["Equipment receiving bay","south"]]};

export function validateConstructedPlan(plan:FloorPlan):string[]{
  const issues:string[]=[];
  for(const level of plan.levels??[]){
    for(const opening of level.openings){
      const wall=level.walls.find(w=>w.id===opening.wallId);
      if(!wall){issues.push(`${level.name}: orphan opening`);continue;}
      const length=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
      if(opening.offset-opening.width/2<0||opening.offset+opening.width/2>length+0.001)issues.push(`${level.name}: opening outside wall`);
      if(opening.height+opening.sillHeight>wall.height+0.001)issues.push(`${level.name}: opening taller than wall`);
    }
  }
  return issues;
}
export function createConstructedTemplate(category:Category):FloorPlan{
  const specs=category==="residential"?[apartment,apartment,apartment]:category==="luxury"?[luxuryGround,luxuryUpper]:[agricultural];
  let elevation=0;
  const levels=specs.map((spec,i)=>{const level=constructLevel({...spec,name:category==="residential"?`Level ${i+1} — Two Apartments`:spec.name},i,elevation);elevation+=spec.height;return level;});
  const ground=levels[0];const now=new Date().toISOString();
  const plan:FloorPlan={id:uid(),name:category==="residential"?"Six-Unit Apartment Concept":category==="luxury"?"Two-Story Luxury Estate Concept":"Agricultural Growing & Packing Facility",units:"meters",walls:ground.walls,openings:ground.openings,spaces:ground.spaces,sceneObjects:[],levels,activeLevelId:ground.id,createdAt:now,updatedAt:now};
  const issues=validateConstructedPlan(plan);
  if(issues.length)throw new Error(issues.join("; "));
  return plan;
}
