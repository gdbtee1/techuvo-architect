// TECHUVO V39: building-local coordinate frame for robust Boolean roof topology.
// The original user plan is never modified. Numerical operations on a rotated
// footprint use a stable local frame; generated geometry is transformed back.
import type {FloorPlan,Wall,Point2D} from '../../types/architecture';

export type ConditionedV39={plan:FloorPlan;cos:number;sin:number;maxMovementMeters:number;conditionedPoints:number};
export function conditionRoofInputV39(input:FloorPlan):ConditionedV39{
  const SNAP=0.00008; // 0.08 mm, 1/12 of a millimetre
  let maxMovementMeters=0,conditionedPoints=0;
  const source=input.walls.filter(w=>w?.start&&w.end&&!w.curveControl&&
    [w.start.x,w.start.y,w.end.x,w.end.y].every(Number.isFinite));
  // Major cardinal building orientation is a robust CONSENSUS of wall edges.
  // The longest individual segment can be a 2° angled porch edge; using it
  // would rotate every orthogonal wall and reintroduce non-manifold slivers.
  const wallAxes=source.map(w=>{
    const dx=w.end.x-w.start.x,dy=w.end.y-w.start.y,l=Math.hypot(dx,dy);
    return{theta:Math.atan2(dy,dx),len:l};
  }).filter(e=>e.len>.05);
  let dominant={theta:0,weight:0};
  const axisDiff=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(4*(a-b)),Math.cos(4*(a-b)))/4);
  for(const item of wallAxes){
    const peers=wallAxes.filter(e=>axisDiff(e.theta,item.theta)<.0005);
    const weight=peers.reduce((s,e)=>s+e.len,0);
    if(weight>dominant.weight){
      const re=peers.reduce((s,e)=>s+e.len*Math.cos(4*e.theta),0);
      const im=peers.reduce((s,e)=>s+e.len*Math.sin(4*e.theta),0);
      dominant={theta:Math.atan2(im,re)/4,weight};
    }
  }
  const cos=Math.cos(dominant.theta),sin=Math.sin(dominant.theta);
  const local=(p:Point2D):Point2D=>({x:p.x*cos+p.y*sin,y:-p.x*sin+p.y*cos});
  const world=(p:Point2D):Point2D=>({x:p.x*cos-p.y*sin,y:p.x*sin+p.y*cos});
  const condition=(walls:Wall[]):Wall[]=>{
    if(walls.length>800)return walls;
    const valid=walls.filter(w=>w?.start&&w.end&&
      [w.start.x,w.start.y,w.end.x,w.end.y].every(Number.isFinite));
    const values=valid.flatMap(w=>[local(w.start),local(w.end)]);
    const cluster=(axis:'x'|'y')=>{
      const sorted=values.map(p=>p[axis]).sort((a,b)=>a-b),groups:number[][]=[];
      for(const v of sorted){const last=groups[groups.length-1];
        if(last&&v-last[0]<=SNAP)last.push(v);else groups.push([v]);}
      return groups.filter(g=>g.length>=2).map(g=>g.reduce((sum,x)=>sum+x,0)/g.length);
    };
    const xs=cluster('x'),ys=cluster('y');
    const snap=(v:number,values:number[])=>{
      let best=v,gap=SNAP;
      for(const p of values)if(Math.abs(v-p)<gap){gap=Math.abs(v-p);best=p;}
      return best;
    };
    const point=(p:Point2D):Point2D=>{
      const q=local(p),out={x:snap(q.x,xs),y:snap(q.y,ys)};
      const delta=Math.hypot(world(out).x-p.x,world(out).y-p.y);
      if(delta>1e-8){maxMovementMeters=Math.max(delta,maxMovementMeters);conditionedPoints++;}
      return out;
    };
    return walls.map(w=>({...w,start:point(w.start),end:point(w.end),
      ...(w.curveControl?{curveControl:local(w.curveControl)}:{})}));
  };
  if(!input.levels?.length)return{plan:{...input,walls:condition(input.walls)},cos,sin,maxMovementMeters,conditionedPoints};
  const active=input.activeLevelId??input.levels[0].id;
  const levels=input.levels.map(level=>({...level,walls:condition(level.id===active?input.walls:level.walls)}));
  const chosen=levels.find(l=>l.id===active)??levels[0];
  return{plan:{...input,levels,walls:chosen.walls},cos,sin,maxMovementMeters,conditionedPoints};
}
