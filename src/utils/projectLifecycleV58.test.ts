import { describe, expect, it } from 'vitest';
import {
  ACTIVE_CATEGORY_V58, ARCHIVE_V58, HANDOFF_V58, PROJECTS_V58,
  createBlankProjectV58, listSavedProjectsV58, saveAndHandoffProjectV58,
  type StorageV58,
} from './projectLifecycleV58';
import type { FloorPlan } from '../types/architecture';

function storage(failKey?: string): StorageV58 {
  const values = new Map<string, string>();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => {
      if (key === failKey) throw new Error('storage full');
      values.set(key, value);
    },
    removeItem: key => { values.delete(key); },
  };
}
function plan(name: string): FloorPlan {
  const p = createBlankProjectV58();
  return { ...p, id: name, name, walls: [{ id: 'wall-'+name, start: {x:0,y:0}, end: {x:4,y:0}, thickness:.15, height:2.8 }] as FloorPlan['walls'] };
}

describe('V58 customer project creation and recovery', () => {
  it('opens a true zero-wall property with a single ground level and unique IDs', () => {
    const a = createBlankProjectV58(), b = createBlankProjectV58();
    expect(a.id).not.toBe(b.id);
    expect(a.levels).toHaveLength(1);
    expect(a.activeLevelId).toBe(a.levels![0].id);
    expect(a.levels![0]).toMatchObject({index:0,elevation:0,name:'Ground Floor'});
    expect(a.walls).toHaveLength(0);
    expect(a.openings).toHaveLength(0);
    expect(a.sceneObjects).toHaveLength(0);
    expect(a.spaces).toHaveLength(0);
    expect(a.levels![0].walls).toBe(a.walls);
    expect(a.levels![0].openings).toBe(a.openings);
    expect(a.blueprintOptOutV58).toBe(true);
  });
  it('archives the latest active plan and creates the session handoff before the studio mounts', () => {
    const local = storage(), session = storage();
    const estate = plan('Modern Luxury Estate'), fresh = createBlankProjectV58();
    local.setItem(ACTIVE_CATEGORY_V58, 'residential');
    local.setItem(PROJECTS_V58, JSON.stringify({residential: estate}));
    saveAndHandoffProjectV58({local,session,currentPlan:estate,nextPlan:fresh,category:'residential'});
    expect(session.getItem(HANDOFF_V58)).toBe(fresh.id);
    expect(JSON.parse(local.getItem(PROJECTS_V58)!).residential.id).toBe(fresh.id);
    expect(listSavedProjectsV58(local).some(p => p.id === estate.id)).toBe(true);
    expect(estate.walls).toHaveLength(1);
  });
  it('preserves another target category before creating a residential project', () => {
    const local=storage(),session=storage(),luxury=plan('estate'),residential=plan('residence');
    local.setItem(ACTIVE_CATEGORY_V58,'luxury');
    local.setItem(PROJECTS_V58,JSON.stringify({luxury,residential}));
    saveAndHandoffProjectV58({local,session,currentPlan:luxury,nextPlan:createBlankProjectV58(),category:'residential'});
    const ids=listSavedProjectsV58(local).map(p=>p.id);
    expect(ids).toContain('estate');
    expect(ids).toContain('residence');
    expect(JSON.parse(local.getItem(PROJECTS_V58)!).luxury.id).toBe('estate');
  });
  it('restores previously archived designs using the same safe transition', () => {
    const local=storage(),session=storage(),estate=plan('estate'),empty=createBlankProjectV58();
    local.setItem(ACTIVE_CATEGORY_V58,'residential');
    local.setItem(PROJECTS_V58,JSON.stringify({residential:estate}));
    saveAndHandoffProjectV58({local,session,currentPlan:estate,nextPlan:empty,category:'residential'});
    const previous=listSavedProjectsV58(local).find(p=>p.id==='estate')!;
    saveAndHandoffProjectV58({local,session,currentPlan:empty,nextPlan:previous.plan,category:previous.category});
    expect(JSON.parse(local.getItem(PROJECTS_V58)!).residential.id).toBe('estate');
    expect(listSavedProjectsV58(local).some(p=>p.id===empty.id)).toBe(true);
  });
  it('rejects corrupt project library rather than destroying historic projects', () => {
    const local=storage(),session=storage(),before=plan('old'),after=createBlankProjectV58();
    local.setItem(ARCHIVE_V58,'not-json');
    const snapshot=local.getItem(ARCHIVE_V58);
    expect(()=>saveAndHandoffProjectV58({local,session,currentPlan:before,nextPlan:after,category:'luxury'})).toThrow();
    expect(local.getItem(ARCHIVE_V58)).toBe(snapshot);
    expect(session.getItem(HANDOFF_V58)).toBeNull();
  });
  for (const failed of [ARCHIVE_V58,PROJECTS_V58,ACTIVE_CATEGORY_V58,HANDOFF_V58]) {
    it(`rolls back a failed write to ${failed}`, () => {
      const local=storage(failed===HANDOFF_V58?undefined:failed),session=storage(failed===HANDOFF_V58?failed:undefined);
      const original=plan('original'),next=createBlankProjectV58();
      expect(()=>saveAndHandoffProjectV58({local,session,currentPlan:original,nextPlan:next,category:'residential'})).toThrow();
      expect(local.getItem(PROJECTS_V58)).toBeNull();
      expect(local.getItem(ACTIVE_CATEGORY_V58)).toBeNull();
      expect(local.getItem(ARCHIVE_V58)).toBeNull();
      expect(session.getItem(HANDOFF_V58)).toBeNull();
    });
  }
  it('does not mutate input plans or saved category records', () => {
    const local=storage(),session=storage(),original=plan('original'),next=createBlankProjectV58();
    local.setItem(PROJECTS_V58,JSON.stringify({agricultural:plan('farm')}));
    const originalBytes=JSON.stringify(original);
    saveAndHandoffProjectV58({local,session,currentPlan:original,nextPlan:next,category:'residential'});
    expect(JSON.stringify(original)).toBe(originalBytes);
    expect(JSON.parse(local.getItem(PROJECTS_V58)!).agricultural.id).toBe('farm');
  });
});
