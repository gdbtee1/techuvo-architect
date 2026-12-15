import {describe,it,expect} from "vitest";
import {
 deriveSpaceMetricsV65, legacyOpeningHostV65, sumAssemblyThicknessV65,
 validateAssemblyV65, validateBimRegistryV65,
} from "./bimReadyV65";
import type { BimAssemblyV65, BimBuildingExtensionV65 } from "../../types/bimV65";

describe("V65 MEP-ready schema (inert until future MEP phase)",()=>{
  it("derives volume from actual geometry, not stale persisted values",()=>{
    const result=deriveSpaceMetricsV65([{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}],2.7,{occupancyType:"grow-room",conditioned:true});
    expect(result.areaM2).toBe(12);
    expect(result.volumeM3).toBeCloseTo(32.4);
    expect(result.occupancyType).toBe("grow-room");
    expect(result.conditioned).toBe(true);
  });
  it("models layers without altering legacy wall thickness",()=>{
    const assembly:BimAssemblyV65={id:"a",layers:[
      {id:"a1",name:"board",role:"finish",thicknessM:0.012},
      {id:"a2",name:"service",role:"service-cavity",thicknessM:0.090,reservableForServices:true},
    ]};
    expect(validateAssemblyV65(assembly)).toEqual([]);
    expect(sumAssemblyThicknessV65(assembly)).toBeCloseTo(.102);
  });
  it("converts existing door/window placement to a host without data migration",()=>{
    expect(legacyOpeningHostV65({wallId:"w1",offset:2,sillHeight:.8})).toEqual({
      hostKind:"wall",hostId:"w1",offsetAlongHostM:2,heightAboveFinishedFloorM:.8,
    });
  });
  it("validates level-bound shafts and future networks",()=>{
    const ext:BimBuildingExtensionV65={schemaVersion:1,
      shafts:[{id:"s1",purpose:"mep",fromLevelId:"l1",toLevelId:"l2",mepChase:true,
        requestedSlabVoid:true,footprint:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}]}],
      systems:[{id:"e1",name:"Power",discipline:"electrical",
        ports:[{id:"p1",ownerId:"panel",discipline:"electrical"},{id:"p2",ownerId:"outlet",discipline:"electrical"}],
        connections:[{id:"c1",fromPortId:"p1",toPortId:"p2"}]}]};
    expect(validateBimRegistryV65(ext,new Set(["l1","l2"]))).toEqual([]);
    expect(validateBimRegistryV65(ext,new Set(["l1"]))).toContain("Unknown level in shaft s1");
  });
  it("rejects invalid assembly thickness and dangling links",()=>{
    expect(validateAssemblyV65({id:"a",layers:[{id:"bad",name:"x",role:"other",thicknessM:-.1}]})).toContain("Invalid layer thickness: bad");
    expect(validateBimRegistryV65({schemaVersion:1,systems:[{id:"s",name:"N",discipline:"plumbing",connections:[{id:"x",fromPortId:"missing",toPortId:"missing2"}]}]},new Set())).toContain("Dangling MEP connection x");
  });
});
