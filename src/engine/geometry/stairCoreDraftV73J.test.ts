import {describe,it,expect} from 'vitest';
import type {FloorPlan} from '../../types/architecture';
import type {CoreSpecV73D} from './stairCorePlannerV73D';
import {upsertStairCoreDraftV73J,removeStairCoreDraftV73J,validSavedStairCoreDraftV73J} from './stairCoreDraftV73J';

const time='2026-11-15T22:20:00.000Z';
const plan=():FloorPlan=>({
  id:'property',name:'Test House',units:'meters',createdAt:time,updatedAt:time,
  walls:[],openings:[],sceneObjects:[],activeLevelId:'first',
  levels:[
    {id:'first',index:0,name:'Ground',elevation:0,height:3.2,walls:[],openings:[],sceneObjects:[]},
    {id:'second',index:1,name:'Second',elevation:3.5,height:3.2,walls:[],openings:[],sceneObjects:[]},
    {id:'third',index:2,name:'Third',elevation:7,height:3.2,walls:[],openings:[],sceneObjects:[]},
  ],
});
const spec=():CoreSpecV73D=>({id:'core-a',levelIds:['first','second'],origin:{x:4,y:8},
  rotationDegrees:90,flightWidth:1.1,flightGap:.3,runLength:5.5,
  turnLandingDepth:1.3,frontLandingDepth:1.3,
});

describe('V73J non-structural saved stair-core drafts',()=>{
  it('persists a draft in project JSON while leaving walls, levels, and cutouts unmodified',()=>{
    const before=plan(),saved=upsertStairCoreDraftV73J(before,spec(),time);
    expect(saved.stairCoreDraftsV73J).toHaveLength(1);
    expect(saved.stairCoreDraftsV73J?.[0].constructionStatus).toBe('draft-only');
    expect(saved.levels).toBe(before.levels);
    expect(saved.walls).toBe(before.walls);
    expect(before.stairCoreDraftsV73J).toBeUndefined();
    expect(JSON.parse(JSON.stringify(saved)).stairCoreDraftsV73J[0].spec.levelIds).toEqual(['first','second']);
  });
  it('allows multiple independently positioned drafts and updates one by stable ID',()=>{
    const first=upsertStairCoreDraftV73J(plan(),spec(),time);
    const second=upsertStairCoreDraftV73J(first,{...spec(),id:'core-b',origin:{x:50,y:21}},time);
    const changed=upsertStairCoreDraftV73J(second,{...spec(),origin:{x:9,y:1}},time);
    expect(changed.stairCoreDraftsV73J).toHaveLength(2);
    expect(changed.stairCoreDraftsV73J?.find(s=>s.id==='core-a')?.spec.origin.x).toBe(9);
    expect(changed.stairCoreDraftsV73J?.find(s=>s.id==='core-b')?.spec.origin.x).toBe(50);
  });
  it('preserves exactly the selected multi-level range, not always all stories',()=>{
    const saved=upsertStairCoreDraftV73J(plan(),{...spec(),levelIds:['second','third']},time);
    expect(saved.stairCoreDraftsV73J?.[0].spec.levelIds).toEqual(['second','third']);
    expect(validSavedStairCoreDraftV73J(saved,saved.stairCoreDraftsV73J![0])).toBe(true);
  });
  it('deletion is reversible with the old plan snapshot and leaves structure untouched',()=>{
    const first=upsertStairCoreDraftV73J(plan(),spec(),time);
    const deleted=removeStairCoreDraftV73J(first,'core-a',time);
    expect(deleted.stairCoreDraftsV73J).toHaveLength(0);
    expect(first.stairCoreDraftsV73J).toHaveLength(1);
    expect(deleted.levels).toBe(first.levels);
    expect(removeStairCoreDraftV73J(deleted,'missing',time)).toBe(deleted);
  });
  it('rejects stale or malformed saved drafts rather than hydrating broken geometry',()=>{
    const old=upsertStairCoreDraftV73J(plan(),spec(),time);
    const stale={...old,levels:[old.levels![0]]};
    expect(validSavedStairCoreDraftV73J(stale,old.stairCoreDraftsV73J![0])).toBe(false);
    expect(()=>upsertStairCoreDraftV73J(plan(),{...spec(),runLength:Infinity},time)).toThrow();
    expect(()=>upsertStairCoreDraftV73J(plan(),{...spec(),levelIds:['first','first']},time)).toThrow();
  });
  it('defensively copies nested authored spec data',()=>{
    const before=plan(),input=spec(),saved=upsertStairCoreDraftV73J(before,input,time);
    input.origin.x=999;input.levelIds.push('third');
    expect(saved.stairCoreDraftsV73J?.[0].spec.origin.x).toBe(4);
    expect(saved.stairCoreDraftsV73J?.[0].spec.levelIds).toEqual(['first','second']);
  });
});
