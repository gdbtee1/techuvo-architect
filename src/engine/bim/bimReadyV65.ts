import type {
  BimAssemblyV65, BimBuildingExtensionV65, BimPoint2D,
  BimHostAttachmentV65, BimSpaceClassificationV65,
} from "../../types/bimV65";

const finiteNonNegative = (n:number) => Number.isFinite(n) && n>=0;

export function sumAssemblyThicknessV65(assembly: BimAssemblyV65): number {
  return assembly.layers.reduce((total, layer)=>total+layer.thicknessM,0);
}
export function validateAssemblyV65(assembly: BimAssemblyV65): string[] {
  const issues:string[]=[];
  if (!assembly.id) issues.push("Assembly ID missing");
  if (!assembly.layers.length) issues.push("Assembly has no layers");
  const ids=new Set<string>();
  for (const layer of assembly.layers) {
    if (!layer.id || ids.has(layer.id)) issues.push(`Duplicate/empty layer ID: ${layer.id}`);
    ids.add(layer.id);
    if (!Number.isFinite(layer.thicknessM) || layer.thicknessM<=0)
      issues.push(`Invalid layer thickness: ${layer.id}`);
  }
  if (assembly.nominalThicknessM!==undefined && !finiteNonNegative(assembly.nominalThicknessM))
    issues.push("Invalid nominal thickness");
  // Do NOT change existing editor wall thickness or slab geometry to match these layers.
  return issues;
}

export function polygonAreaM2V65(points:readonly BimPoint2D[]):number {
  if(points.length<3) return 0;
  let twice=0;
  for(let i=0;i<points.length;i++) {
    const a=points[i],b=points[(i+1)%points.length];
    if(![a.x,a.y,b.x,b.y].every(Number.isFinite)) return NaN;
    twice+=a.x*b.y-b.x*a.y;
  }
  return Math.abs(twice)/2;
}

/** Read-time metrics, never saved as stale values on the Space record. */
export function deriveSpaceMetricsV65(
  boundary:readonly BimPoint2D[], clearHeightM:number,
  classification?: BimSpaceClassificationV65,
) {
  const areaM2=polygonAreaM2V65(boundary);
  if (!Number.isFinite(areaM2) || !finiteNonNegative(clearHeightM))
    throw new Error("Invalid space polygon or clear height");
  return { areaM2, volumeM3:areaM2*clearHeightM,
    occupancyType:classification?.occupancyType ?? "unclassified",
    conditioned:classification?.conditioned ?? null };
}

/** Legacy door/window offsets are measured from the first wall endpoint (metres). */
export function legacyOpeningHostV65(opening:{wallId:string;offset:number;sillHeight:number}): BimHostAttachmentV65 {
  return {hostKind:"wall",hostId:opening.wallId,offsetAlongHostM:opening.offset,
    heightAboveFinishedFloorM:opening.sillHeight};
}

export function validateBimRegistryV65(
  extension:BimBuildingExtensionV65,
  knownLevelIds: ReadonlySet<string>,
):string[] {
  const issues:string[]=[];
  if(extension.schemaVersion!==1) issues.push("Unsupported BIM schema version");
  const elementIds=new Set<string>();
  const remember=(id:string, kind:string)=>{
    if(!id || elementIds.has(id)) issues.push(`Duplicate/empty ${kind} ID: ${id}`);
    elementIds.add(id);
  };
  for(const shaft of extension.shafts??[]) {
    remember(shaft.id,"shaft");
    if(!knownLevelIds.has(shaft.fromLevelId)||!knownLevelIds.has(shaft.toLevelId))
      issues.push(`Unknown level in shaft ${shaft.id}`);
    if(!(polygonAreaM2V65(shaft.footprint)>0)) issues.push(`Invalid shaft polygon ${shaft.id}`);
  }
  for(const roof of extension.roofSections??[]) {
    remember(roof.id,"roof");
    if(!knownLevelIds.has(roof.ownerLevelId)) issues.push(`Unknown roof level ${roof.id}`);
    if(!(polygonAreaM2V65(roof.footprint)>0)) issues.push(`Invalid roof footprint ${roof.id}`);
  }
  for(const fixture of extension.hostedFixtures??[]) {
    remember(fixture.id,"fixture");
    if(!knownLevelIds.has(fixture.levelId)) issues.push(`Unknown fixture level ${fixture.id}`);
    if(!fixture.attachment.hostId) issues.push(`Missing fixture host ${fixture.id}`);
    if(fixture.attachment.offsetAlongHostM!==undefined && !finiteNonNegative(fixture.attachment.offsetAlongHostM))
      issues.push(`Invalid fixture offset ${fixture.id}`);
  }
  for(const system of extension.systems??[]) {
    remember(system.id,"system");
    const ports=new Set<string>();
    for(const port of system.ports??[]) {
      remember(port.id,"port"); ports.add(port.id);
      if(port.discipline!==system.discipline) issues.push(`Port discipline mismatch: ${port.id}`);
    }
    for(const edge of system.connections??[]) {
      remember(edge.id,"connection");
      if(!ports.has(edge.fromPortId)||!ports.has(edge.toPortId))
        issues.push(`Dangling MEP connection ${edge.id}`);
    }
  }
  return issues;
}
