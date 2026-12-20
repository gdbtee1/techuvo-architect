import { describe, it, expect } from "vitest";

import {
  emptyEstimateV18,
  normalizeEstimateV18,
  estimateStorageKeyV18
} from "./estimatePersistenceV8018";

describe("V80.18 persistent estimating",()=>{

  it("isolates estimates by project",()=>{
    expect(
      estimateStorageKeyV18("villa")
    ).not.toBe(
      estimateStorageKeyV18("barndominium")
    );
  });

  it("restores valid custom pricing",()=>{
    const saved = emptyEstimateV18();

    saved.prices["floor:oak-natural"] = {
      mode:"separate",
      installed:"",
      material:"5.50",
      labor:"3.00",
      waste:"10"
    };

    const restored = normalizeEstimateV18(
      JSON.parse(JSON.stringify(saved))
    );

    expect(restored.prices).toEqual(saved.prices);
  });

  it("preserves project adjustments",()=>{
    const saved = {
      ...emptyEstimateV18(),
      tax:"6",
      markup:"15",
      contingency:"10"
    };

    expect(normalizeEstimateV18(saved)).toEqual(saved);
  });

  it("rejects unsupported settings formats",()=>{
    expect(
      normalizeEstimateV18({version:99})
    ).toEqual(emptyEstimateV18());
  });

  it("rejects negative pricing",()=>{
    const saved = {
      ...emptyEstimateV18(),
      prices:{
        test:{
          mode:"installed",
          installed:"-100"
        }
      }
    };

    expect(
      normalizeEstimateV18(saved).prices.test.installed
    ).toBe("");
  });

  it("rejects malformed construction items",()=>{
    const saved = {
      ...emptyEstimateV18(),
      manualLines:[
        {
          key:"manual:invalid",
          name:"Foundation",
          quantity:-50,
          unit:"lot"
        }
      ]
    };

    expect(
      normalizeEstimateV18(saved).manualLines
    ).toHaveLength(0);
  });

});
