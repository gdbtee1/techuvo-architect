/** Techuvo Architect — standalone Phase A precision geometry. Units are caller-defined and consistent. */
export interface Vector2D { readonly x: number; readonly y: number }
export interface ArcLengthSample { readonly t: number; readonly arcLength: number; readonly point: Vector2D }
export type CurvePrimitive =
  | { readonly type: 'Line'; readonly start: Vector2D; readonly end: Vector2D }
  | { readonly type: 'Arc'; readonly center: Vector2D; readonly radius: number; readonly startAngle: number; readonly endAngle: number }
  | { readonly type: 'Bezier'; readonly p0: Vector2D; readonly p1: Vector2D; readonly p2: Vector2D; readonly p3: Vector2D };
export interface SamplerToleranceConfig { readonly chordalTolerance: number; readonly arcLengthTolerance: number; readonly maxDepth: number }
const dist = (a: Vector2D,b: Vector2D) => Math.hypot(a.x-b.x,a.y-b.y);
const cross = (a: Vector2D,b: Vector2D) => a.x*b.y-a.y*b.x;
const sub = (a: Vector2D,b: Vector2D): Vector2D => ({x:a.x-b.x,y:a.y-b.y});
const lerp = (a: Vector2D,b: Vector2D,t:number):Vector2D => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const finitePoint = (p: Vector2D) => Number.isFinite(p.x) && Number.isFinite(p.y);
const requireValid = (ok:boolean, code:string) => { if (!ok) throw new Error(code); };
type Cubic = readonly [Vector2D,Vector2D,Vector2D,Vector2D];
function split(c:Cubic): readonly [Cubic,Cubic] {
  const a=lerp(c[0],c[1],.5), b=lerp(c[1],c[2],.5), d=lerp(c[2],c[3],.5);
  const e=lerp(a,b,.5), f=lerp(b,d,.5), g=lerp(e,f,.5);
  return [[c[0],a,e,g],[g,f,d,c[3]]];
}
/** Split a cubic at any parameter, retaining its exact Bézier geometry. */
function splitAt(c:Cubic,t:number):readonly [Cubic,Cubic] {
  const a=lerp(c[0],c[1],t),b=lerp(c[1],c[2],t),d=lerp(c[2],c[3],t);
  const e=lerp(a,b,t),f=lerp(b,d,t),g=lerp(e,f,t);
  return [[c[0],a,e,g],[g,f,d,c[3]]];
}
/** Certified enclosing bounds on cubic length from chord and control polygon. */
function cubicLengthBounds(c:Cubic,budget:number,maxDepth:number):readonly [number,number] {
  const walk=(segment:Cubic,depth:number,localBudget:number):readonly [number,number]=>{
    const lower=dist(segment[0],segment[3]);
    const upper=dist(segment[0],segment[1])+dist(segment[1],segment[2])+dist(segment[2],segment[3]);
    if(upper-lower<=localBudget)return [lower,upper];
    if(depth>=maxDepth)throw new Error('INVERSE_CONVERGENCE_FAILURE');
    const [a,b]=split(segment),la=walk(a,depth+1,localBudget/2),lb=walk(b,depth+1,localBudget/2);
    return [la[0]+lb[0],la[1]+lb[1]];
  };
  return walk(c,0,budget);
}
function deviation(p:Vector2D,a:Vector2D,b:Vector2D):number {
  const v=sub(b,a), w=sub(p,a), l=Math.hypot(v.x,v.y);
  return l===0?dist(p,a):Math.abs(cross(v,w))/l;
}
export class PrecisionCurveEvaluator {
  static evaluate(c:CurvePrimitive,t:number):Vector2D {
    requireValid(Number.isFinite(t),'INVALID_PARAMETER');
    t=Math.max(0,Math.min(1,t));
    if(c.type==='Line') return lerp(c.start,c.end,t);
    if(c.type==='Arc') { const a=c.startAngle+t*(c.endAngle-c.startAngle); return {x:c.center.x+c.radius*Math.cos(a),y:c.center.y+c.radius*Math.sin(a)}; }
    const q=1-t; return {x:q*q*q*c.p0.x+3*q*q*t*c.p1.x+3*q*t*t*c.p2.x+t*t*t*c.p3.x,
      y:q*q*q*c.p0.y+3*q*q*t*c.p1.y+3*q*t*t*c.p2.y+t*t*t*c.p3.y};
  }
}
export class ProductionArcLengthSampler {
  private readonly _samples: readonly ArcLengthSample[];
  readonly totalLength:number;
  readonly curve: CurvePrimitive;
  readonly config: SamplerToleranceConfig;

  constructor(curve: CurvePrimitive, config: SamplerToleranceConfig) {
    this.curve = curve;
    this.config = config;
    requireValid(Number.isFinite(config.chordalTolerance)&&config.chordalTolerance>0&&Number.isFinite(config.arcLengthTolerance)&&config.arcLengthTolerance>0&&Number.isInteger(config.maxDepth)&&config.maxDepth>=0&&config.maxDepth<=30,'INVALID_TOLERANCE_CONFIG');
    const pts:Vector2D[] = curve.type==='Line'?[curve.start,curve.end]:curve.type==='Arc'?[curve.center]:[curve.p0,curve.p1,curve.p2,curve.p3];
    requireValid(pts.every(finitePoint),'INVALID_CURVE_COORDINATES');
    if(curve.type==='Arc') requireValid(Number.isFinite(curve.radius)&&curve.radius>0&&Number.isFinite(curve.startAngle)&&Number.isFinite(curve.endAngle),'INVALID_ARC');
    const records:{t:number;length:number}[]=[{t:0,length:0}];
    const add=(t:number,length:number)=>records.push({t,length});
    if(curve.type==='Line') {
      const length=dist(curve.start,curve.end); requireValid(length>0,'ZERO_LENGTH_CURVE'); add(1,length);
    } else if(curve.type==='Arc') {
      const sweep=Math.abs(curve.endAngle-curve.startAngle), r=curve.radius;
      requireValid(Number.isFinite(sweep)&&sweep>0,'ZERO_LENGTH_CURVE');
      // Exact length and exact t -> arc length mapping, including multi-revolution arcs.
      const maxAngle=2*Math.acos(Math.max(-1,Math.min(1,1-config.chordalTolerance/r)));
      requireValid(maxAngle>0,'SAMPLER_CONVERGENCE_FAILURE');
      const n=Math.max(1,Math.ceil(sweep/maxAngle));
      requireValid(n<=2**config.maxDepth,'SAMPLER_CONVERGENCE_FAILURE');
      for(let i=1;i<=n;i++) add(i/n,r*sweep*i/n);
    } else {
      const c:Cubic=[curve.p0,curve.p1,curve.p2,curve.p3];
      const recurse=(segment:Cubic,t0:number,t1:number,depth:number,budget:number):void=>{
        const chord=dist(segment[0],segment[3]);
        const poly=dist(segment[0],segment[1])+dist(segment[1],segment[2])+dist(segment[2],segment[3]);
        const hull=Math.max(deviation(segment[1],segment[0],segment[3]),deviation(segment[2],segment[0],segment[3]));
        // True Bézier length is bounded below by chord and above by control polygon.
        // The midpoint estimate has certified absolute error <= (poly-chord)/2.
        if(hull<=config.chordalTolerance && (poly-chord)/2<=budget) { add(t1,(poly+chord)/2); return; }
        if(depth>=config.maxDepth || (t0+t1)/2===t0 || (t0+t1)/2===t1) throw new Error('SAMPLER_CONVERGENCE_FAILURE');
        const [left,right]=split(segment), mid=(t0+t1)/2;
        recurse(left,t0,mid,depth+1,budget/2);
        recurse(right,mid,t1,depth+1,budget/2);
      };
      recurse(c,0,1,0,config.arcLengthTolerance);
      // Records hold local length estimates; prefix sum below.
      let sum=0; for(let i=1;i<records.length;i++){sum+=records[i].length;records[i].length=sum;}
      requireValid(sum>0,'ZERO_LENGTH_CURVE');
    }
    this._samples=Object.freeze(records.map(v=>Object.freeze({t:v.t,arcLength:v.length,point:Object.freeze(PrecisionCurveEvaluator.evaluate(curve,v.t))})));
    this.totalLength=this._samples[this._samples.length-1].arcLength;
  }
  get samples():readonly ArcLengthSample[]{return this._samples;}
  getParamAtLength(s:number):number {
    requireValid(Number.isFinite(s),'INVALID_ARC_LENGTH');
    if(s<=0)return 0; if(s>=this.totalLength)return 1;
    if(this.curve.type==='Line'||this.curve.type==='Arc') return s/this.totalLength;
    // Certified inversion: bound the true Bézier prefix length, not a
    // linear interpolation of a polygonal lookup table. The requested
    // distance is measured against the constructor's bounded total length.
    const c=this.curve;
    if(c.type!=='Bezier')throw new Error('UNSUPPORTED_CURVE');
    const cubic:Cubic=[c.p0,c.p1,c.p2,c.p3];
    const tolerance=this.config.arcLengthTolerance;
    // The total-length approximation is within tolerance/2 of true length.
    // Resolve the inverse to a further tolerance/2 in distance.
    let lo=0,hi=1;
    const prefixBudget=tolerance/128;
    const maxSpeed=3*Math.max(dist(c.p0,c.p1),dist(c.p1,c.p2),dist(c.p2,c.p3));
    for(let iteration=0;iteration<90;iteration++){
      if((hi-lo)*maxSpeed<=tolerance/4)return (lo+hi)/2;
      const mid=(lo+hi)/2;
      if(mid===lo||mid===hi)throw new Error('INVERSE_CONVERGENCE_FAILURE');
      const [left]=splitAt(cubic,mid);
      const [minLength,maxLength]=cubicLengthBounds(left,prefixBudget,this.config.maxDepth);
      // Each prefix estimate is certified within half its bound width.
      // Binary-search this estimate; final distance error is bounded by
      // prefix error + maximum speed times the remaining parameter width.
      requireValid(maxLength-minLength<=tolerance/4,'INVERSE_CONVERGENCE_FAILURE');
      if((minLength+maxLength)/2<s)lo=mid;else hi=mid;
    }
    throw new Error('INVERSE_CONVERGENCE_FAILURE');
  }
}
export type IntersectionResult = {readonly type:'CROSSING';readonly point:Vector2D}|{readonly type:'DEGENERATE_OVERLAP';readonly point:Vector2D};
export class BoundaryIntersectionSolver {
  static findUniqueCrossing(origin:Vector2D,direction:Vector2D,boundary:readonly Vector2D[],epsilon=1e-8):IntersectionResult {
    requireValid(finitePoint(origin)&&finitePoint(direction)&&boundary.every(finitePoint)&&boundary.length>=2&&Number.isFinite(epsilon)&&epsilon>0,'INVALID_INTERSECTION_INPUT');
    const mag=Math.hypot(direction.x,direction.y);requireValid(mag>0,'ZERO_RAY_DIRECTION');
    const d={x:direction.x/mag,y:direction.y/mag}, hits:Vector2D[]=[];
    for(let i=0;i<boundary.length-1;i++){
      const p=boundary[i],s=sub(boundary[i+1],p),q=sub(p,origin);
      if(Math.hypot(s.x,s.y)<=epsilon)continue;
      const denom=cross(d,s);
      if(Math.abs(denom)<=epsilon){
        if(Math.abs(cross(q,d))<=epsilon){
          const a=q.x*d.x+q.y*d.y,b=a+s.x*d.x+s.y*d.y;
          if(Math.max(a,b)>=-epsilon && Math.max(a,b)-Math.max(0,Math.min(a,b))>epsilon)
            return {type:'DEGENERATE_OVERLAP',point:origin};
        }
        continue;
      }
      const t=cross(q,s)/denom,u=cross(q,d)/denom;
      if(t>=-epsilon&&u>=-epsilon&&u<=1+epsilon)hits.push(lerp(p,boundary[i+1],Math.max(0,Math.min(1,u))));
    }
    const unique:Vector2D[]=[];
    for(const p of hits)if(!unique.some(q=>dist(p,q)<=epsilon))unique.push(p);
    if(!unique.length)throw new Error('GEOMETRIC_FATAL');
    if(unique.length>1)throw new Error('GEOMETRIC_AMBIGUITY');
    return {type:'CROSSING',point:unique[0]};
  }
}
export type DeepReadonly<T> = T extends (...args:any[])=>any ? T : T extends readonly (infer U)[] ? readonly DeepReadonly<U>[] : T extends object ? {readonly [K in keyof T]:DeepReadonly<T[K]>}:T;
export class ImmutabilityGuard {
  static secureFreeze<T extends object>(root:T):DeepReadonly<T> {
    const visited=new WeakSet<object>();
    const visit=(v:unknown):void=>{
      if(!v||typeof v!=='object'||visited.has(v))return;
      visited.add(v);
      if(v instanceof Map||v instanceof Set)throw new Error('MUTATION_SECURITY_VIOLATION');
      for(const k of Reflect.ownKeys(v))visit((v as any)[k]);
      Object.freeze(v);
    };
    visit(root);return root as DeepReadonly<T>;
  }
}
