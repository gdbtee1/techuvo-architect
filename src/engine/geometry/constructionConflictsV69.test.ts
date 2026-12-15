import {describe,expect,it} from 'vitest';
import {auditConstructionConflictsV69,type AuditPlanV69,type AuditWallV69} from './constructionConflictsV69';
const wall=(id:string,x=0,y=0,endX=5,endY=0,height=2.8):AuditWallV69=>({
  id,start:{x,y},end:{x:endX,y:endY},height,thickness:.15,
});
const building=(levels:AuditPlanV69['levels']):AuditPlanV69=>({walls:[],levels});
const L=(id:string,elevation:number,walls:AuditWallV69[],height=2.8)=>({id,name:id,elevation,height,walls,spaces:[]});
describe('V69 universal construction ownership audit',()=>{
  it('reports actual cross-level coplanar wall faces and the overrun independently',()=>{
    const p=building([L('lower',3.9,[wall('a',0,0,5,0,3.5)],3.2),L('upper',7.1,[wall('b',0,0,5,0)],2.8)]);
    const r=auditConstructionConflictsV69(p);
    expect(r.issues.some(x=>x.type==='WALL_OVERRUN'&&Math.abs((x.metres??0)-.3)<1e-8)).toBe(true);
    expect(r.issues.some(x=>x.type==='COPLANAR_WALL_SOLIDS'&&Math.abs((x.metres??0)-.3)<1e-8)).toBe(true);
  });
  it('does not flag two aligned walls at exactly touching floor levels',()=>{
    const r=auditConstructionConflictsV69(building([L('first',0,[wall('a')]),L('second',2.8,[wall('b')])]));
    expect(r.issues).toHaveLength(0);
  });
  it('reports tall intentional walls as warnings without modifying geometry',()=>{
    const tall=wall('tall',0,0,5,0,5.6);
    const p=building([L('first',0,[tall]),L('second',2.8,[wall('different',50,50,55,50)])]);
    const old=JSON.stringify(p);
    const r=auditConstructionConflictsV69(p);
    expect(r.issues.map(x=>x.type)).toEqual(['WALL_OVERRUN']);
    expect(JSON.stringify(p)).toBe(old);
  });
  it('detects intersecting perpendicular wall volumes without claiming coplanar faces',()=>{
    const r=auditConstructionConflictsV69(building([L('one',0,[wall('a',0,0,4,0,3.4)]),
      L('two',3.0,[wall('b',2,-3,2,3,2.8)])]));
    expect(r.issues.some(x=>x.type==='INTERSECTING_WALL_SOLIDS')).toBe(true);
    expect(r.issues.some(x=>x.type==='COPLANAR_WALL_SOLIDS')).toBe(false);
  });
  it('reads live editor walls instead of a stale active level snapshot',()=>{
    const p:AuditPlanV69={activeLevelId:'top',walls:[wall('live')],
      levels:[L('ground',0,[]),L('top',2.8,[])]};
    const r=auditConstructionConflictsV69(p);
    expect(r.wallCount).toBe(1);
  });
  it('reports duplicate IDs and stale interior room elevations',()=>{
    const r=auditConstructionConflictsV69(building([
      {...L('one',0,[wall('same')]),spaces:[{id:'room',kind:'interior',visible:true,elevation:1}]},
      L('two',2.8,[wall('same',20,0,22,0)])]));
    expect(r.issues.some(x=>x.type==='REUSED_WALL_ID')).toBe(true);
    expect(r.issues.some(x=>x.type==='STALE_SPACE_DATUM')).toBe(true);
  });
  it('skips curve chord face comparisons instead of mislabeling curved walls',()=>{
    const curved={...wall('curved',0,0,5,0,3.5),curveControl:{x:2.5,y:2}};
    const r=auditConstructionConflictsV69(building([L('one',0,[curved]),L('two',3,[wall('other')])]));
    expect(r.issues.some(x=>x.type==='COPLANAR_WALL_SOLIDS')).toBe(false);
  });
  it.each(['residential','commercial','industrial','agricultural'])(
    'is template-independent for %s',category=>{
      const p=building([L(`${category}-1`,0,[wall(`${category}-a`)]),
        L(`${category}-2`,2.8,[wall(`${category}-b`)])]);
      expect(auditConstructionConflictsV69(p).issues).toHaveLength(0);
    });
});
