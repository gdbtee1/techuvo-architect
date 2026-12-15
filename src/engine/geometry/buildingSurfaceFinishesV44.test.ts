import { describe, expect, it } from 'vitest';
import { CEILING_FINISHES_V44, SLAB_FINISHES_V44, isBuildingSurfaceFinishV44, surfaceAppearanceV44 } from './buildingSurfaceFinishesV44';

describe('V44 selectable finished ceilings and structural slabs', () => {
  it('defaults to painted drywall, not an exterior roof texture', () => {
    expect(surfaceAppearanceV44('ceiling')).toEqual(CEILING_FINISHES_V44[0]);
    expect(surfaceAppearanceV44('ceiling').label).toContain('drywall');
  });
  it('keeps structural slab material separate from room floors and ceilings', () => {
    expect(surfaceAppearanceV44('slab')).toEqual(SLAB_FINISHES_V44[0]);
    expect(surfaceAppearanceV44('slab').id).toBe('unfinished-concrete');
    expect(isBuildingSurfaceFinishV44('slab','paint-white')).toBe(false);
    expect(isBuildingSurfaceFinishV44('ceiling','polished-concrete')).toBe(false);
  });
  it('recognizes each editable finish without accepting arbitrary saved strings', () => {
    for(const finish of CEILING_FINISHES_V44){
      expect(isBuildingSurfaceFinishV44('ceiling',finish.id)).toBe(true);
      expect(surfaceAppearanceV44('ceiling',finish.id)).toEqual(finish);
    }
    for(const finish of SLAB_FINISHES_V44){
      expect(isBuildingSurfaceFinishV44('slab',finish.id)).toBe(true);
      expect(surfaceAppearanceV44('slab',finish.id)).toEqual(finish);
    }
    expect(isBuildingSurfaceFinishV44('ceiling','broken-texture')).toBe(false);
    expect(isBuildingSurfaceFinishV44('slab','window')).toBe(false);
  });
  it('falls back on old projects with missing or unknown finish values', () => {
    expect(surfaceAppearanceV44('ceiling','deleted-library-asset')).toEqual(CEILING_FINISHES_V44[0]);
    expect(surfaceAppearanceV44('slab','deleted-library-asset')).toEqual(SLAB_FINISHES_V44[0]);
  });
});
