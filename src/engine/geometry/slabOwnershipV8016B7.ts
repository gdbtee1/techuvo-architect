import type {ArchitecturalSpace} from '../../types/architecture';
export type SlabOwnershipV8016B7 = 'wall-room'|'open-platform'|'manual-slab'|'exterior-platform'|'unclassified';
/** Intent is distinct from geometry validity and structural support. Legacy names and roles are not proof of intent. */
export function slabOwnershipV8016B7(s:ArchitecturalSpace):SlabOwnershipV8016B7 {
 if(s.kind==='patio'||s.kind==='terrace'||s.kind==='balcony')return 'exterior-platform';
 if(s.kind!=='interior'&&s.kind!=='garage')return 'unclassified';
 if(s.source==='manual'&&s.id.startsWith('manual-slab-'))return 'manual-slab';
 const intent=s.floorOwnershipV8016B7;
 if(intent==='open-platform'||intent==='manual-slab'||intent==='wall-room')return intent;
 return 'unclassified';
}
export function isWallDerivedSlabV8016B7(s:ArchitecturalSpace):boolean {
 const intent=slabOwnershipV8016B7(s);
 return (s.kind==='interior'||s.kind==='garage')&&(intent==='wall-room'||intent==='unclassified');
}
