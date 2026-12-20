import { describe, it, expect } from "vitest";

import {
  calculateLineV17,
  calculateTotalV17,
  measureCeilingZoneV17,
  defaultPriceV17,
  type EstimateLineV17
} from "./constructionEstimateV8017";

const line: EstimateLineV17 = {
  key:"floor:test",
  category:"floor",
  name:"Oak flooring",
  quantity:100,
  unit:"ft²",
  rate:8
};

describe("V80.17 integrated estimating",()=>{

  it("preserves combined installed pricing",()=>{
    const result = calculateLineV17(
      line,defaultPriceV17(line)
    );

    expect(result?.total).toBe(800);
  });

  it("adds waste only to material costs",()=>{
    const result = calculateLineV17(line,{
      mode:"separate",
      installed:"",
      material:"5",
      labor:"3",
      waste:"10"
    });

    expect(result?.material).toBeCloseTo(550);
    expect(result?.labor).toBe(300);
    expect(result?.total).toBeCloseTo(850);
  });

  it("excludes unknown prices instead of inventing them",()=>{
    const unknown = {...line,rate:null};

    const totals = calculateTotalV17([unknown],{});

    expect(totals.unpriced).toBe(1);
    expect(totals.total).toBe(0);
  });

  it("requires both rates in separate mode",()=>{
    expect(calculateLineV17(line,{
      mode:"separate",
      installed:"",
      material:"5",
      labor:"",
      waste:"0"
    })).toBeNull();
  });

  it("applies tax only to separate material costs",()=>{
    const result = calculateTotalV17([line],{
      [line.key]:{
        mode:"separate",
        installed:"",
        material:"5",
        labor:"3",
        waste:"0"
      }
    },6);

    expect(result.tax).toBe(30);
    expect(result.total).toBe(830);
  });

  it("does not silently estimate material tax on combined rates",()=>{
    const result = calculateTotalV17([line],{},6);

    expect(result.tax).toBe(0);
    expect(result.total).toBe(800);
  });

  it("calculates markup and contingency sequentially",()=>{
    const result = calculateTotalV17([line],{},0,10,10);

    expect(result.markup).toBe(80);
    expect(result.contingency).toBeCloseTo(88);
    expect(result.total).toBeCloseTo(968);
  });

  it("deducts ceiling holes from measured area",()=>{
    const area = measureCeilingZoneV17({
      outer:[
        {x:0,y:0},
        {x:10,y:0},
        {x:10,y:8},
        {x:0,y:8}
      ],
      holes:[[
        {x:2,y:2},
        {x:2,y:4},
        {x:4,y:4},
        {x:4,y:2}
      ]],
      areaM2:76
    },[]);

    expect(area).toBeCloseTo(76,5);
  });

  it("rejects mismatched ceiling coverage",()=>{
    expect(()=>measureCeilingZoneV17({
      outer:[
        {x:0,y:0},
        {x:10,y:0},
        {x:10,y:8},
        {x:0,y:8}
      ],
      holes:[],
      areaM2:35
    },[])).toThrow();
  });
});
