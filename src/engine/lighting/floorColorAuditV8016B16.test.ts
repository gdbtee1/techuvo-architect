import {describe,it,expect} from 'vitest';
import {floorColorAuditV8016B16 as mode,floorSelectionVisibleV8016B16 as visible} from './floorColorAuditV8016B16';
describe('floor color isolation',()=>{
 it('leaves non-floor materials unchanged',()=>expect(mode(false,'?floorColorAudit=albedo')).toBe('normal'));
 it('defaults safely',()=>{expect(mode(true,'')).toBe('normal');expect(mode(true,'?floorColorAudit=unknown')).toBe('normal');});
 it('accepts each explicit isolation mode',()=>{for(const m of ['albedo','no-env','no-normal','neutral-tint'])expect(mode(true,'?floorColorAudit='+m)).toBe(m);});
 it('hides the selection overlay in walk-only mode',()=>expect(visible(true,true,false)).toBe(false));
 it('preserves selection feedback while editing',()=>{expect(visible(true,true,true)).toBe(true);expect(visible(true,false,false)).toBe(true);expect(visible(false,true,true)).toBe(false);});
});
