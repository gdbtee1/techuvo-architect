// TECHUVO V80.12 — verified roof-level ownership of emitted triangle ranges.
// Geometry is allowed to retain a single material. Ranges are in non-indexed
// vertex offsets, NOT triangle offsets, and belong to the sorted building levels.
export type RoofLevelRangeV8012 = { levelId:string; startVertex:number; vertexCount:number };
export function validateRoofLevelRangesV8012(
  value:unknown, totalVertices:number, expectedLevelIds:readonly string[]
):RoofLevelRangeV8012[]|null {
  if(!Array.isArray(value)||!value.length||!Number.isSafeInteger(totalVertices)||totalVertices<=0||
     totalVertices%3!==0||expectedLevelIds.length>32)return null;
  const available=new Set(expectedLevelIds),seen=new Set<string>();
  let cursor=0;
  const ranges:RoofLevelRangeV8012[]=[];
  for(const item of value){
    if(!item||typeof item!=='object')return null;
    const r=item as Partial<RoofLevelRangeV8012>;
    if(typeof r.levelId!=='string'||!available.has(r.levelId)||seen.has(r.levelId)||
      !Number.isSafeInteger(r.startVertex)||!Number.isSafeInteger(r.vertexCount)||
      r.startVertex!==cursor||r.vertexCount!<3||r.vertexCount!%3!==0||
      cursor+r.vertexCount!>totalVertices)return null;
    seen.add(r.levelId);
    ranges.push({levelId:r.levelId,startVertex:cursor,vertexCount:r.vertexCount!});
    cursor+=r.vertexCount!;
  }
  return cursor===totalVertices?ranges:null;
}
