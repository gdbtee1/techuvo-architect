import {describe,it,expect} from "vitest";
import {benchmarkV19,tierLinesV19,orderQuantityV19} from "./tierPricingV8019";
import {calculateTotalV17,defaultPriceV17,type EstimateLineV17} from "./constructionEstimateV8017";
const line:EstimateLineV17={key:"floor:oak-natural",category:"floor",name:"Natural oak",quantity:100,unit:"ft²",rate:8};
describe("V80.19 finish tiers",()=>{
  it("uses supplied benchmarks and distinguishes dark oak from walnut",()=>{
    expect(benchmarkV19("marble-white","floor","luxury")?.rate).toBe(35);
    expect(benchmarkV19("oak-dark","floor","premium")?.rate).toBe(11.5);
    expect(benchmarkV19("library:dark_walnut","floor","premium")?.rate).toBe(15);
  });
  it("resolves generic tile and limestone",()=>{
    expect(benchmarkV19("library:Tiles001","floor","premium")?.rate).toBe(13.5);
    expect(benchmarkV19("limestone","wall","luxury")?.rate).toBe(41.5);
    expect(benchmarkV19("library:unknown","wall","premium")?.origin).toBe("surface");
  });
  it("updates unedited lines, preserves manual overrides",()=>{
    const a=tierLinesV19([line],"standard"),b=tierLinesV19([line],"luxury");
    expect(calculateTotalV17(a,{}).total).toBe(800);
    expect(calculateTotalV17(b,{}).total).toBe(1600);
    const custom={[line.key]:{...defaultPriceV17(line),installed:"6"}};
    expect(calculateTotalV17(b,custom).total).toBe(600);
    const wasteOnly={[line.key]:{...defaultPriceV17(line),automaticRateV19:true,waste:"15"}};
    expect(calculateTotalV17(b,wasteOnly).total).toBe(1600);
  });
  it("keeps order waste separate from combined installed labor",()=>{
    expect(orderQuantityV19(100,"15")).toBeCloseTo(115);
    const lines=tierLinesV19([line],"premium","15");
    expect(calculateTotalV17(lines,{}).total).toBe(1150);
  });
  it("has different driveway and walkway rates",()=>{
    expect(benchmarkV19("exterior:driveway-concrete","exterior","standard")?.rate).not.toBe(benchmarkV19("exterior:walkway-concrete","exterior","standard")?.rate);
  });
});
