/** Temporary, read-only floor rendering isolation. No plan or lighting changes. */
export type FloorColorAuditV8016B16 = 'normal'|'albedo'|'no-env'|'no-normal'|'neutral-tint'|'no-fog'|'no-tone'|'no-fog-tone';
export function floorColorAuditV8016B16(isFloor:boolean, search:string):FloorColorAuditV8016B16 {
 if(!isFloor)return 'normal';
 const mode=new URLSearchParams(search).get('floorColorAudit');
 return mode==='albedo'||mode==='no-env'||mode==='no-normal'||mode==='neutral-tint'||
    mode==='no-fog'||
    mode==='no-tone'||
    mode==='no-fog-tone'?mode:'normal';
}
export function floorSelectionVisibleV8016B16(selected:boolean,explore:boolean,selectionEnabled:boolean):boolean {
 return selected&&(!explore||selectionEnabled);
}
