import {describe,it,expect} from "vitest";
import {budgetSummaryV20,categoryTotalsV20,scenarioPlanV20} from "./budgetScenariosV8020";
import type {FloorPlan} from "../../types/architecture";
import type {EstimateLineV17} from "./constructionEstimateV8017";
describe("V80.20 budgets and scenarios",()=>{
  it("distinguishes over budget from priced remainder",()=>{
    expect(budgetSummaryV20("1000",800)?.remaining).toBe(200);
    expect(budgetSummaryV20("1000",1200)?.over).toBe(true);
    expect(budgetSummaryV20("",800)).toBeNull();
    expect(budgetSummaryV20("-1",800)).toBeNull();
  });
  it("groups priced and incomplete items without treating unknowns as free",()=>{
    const lines:EstimateLineV17[]=[
      {key:"floor:a",category:"floor",name:"A",quantity:10,unit:"ft²",rate:8},
      {key:"floor:b",category:"floor",name:"B",quantity:2,unit:"ft²",rate:null},
      {key:"wall:c",category:"wall",name:"C",quantity:5,unit:"ft²",rate:10}
    ];
    expect(categoryTotalsV20(lines,{})).toEqual([
      {category:"floor",subtotal:80,unpriced:1,count:2},{category:"wall",subtotal:50,unpriced:0,count:1}
    ]);
    expect(categoryTotalsV20(lines,{"floor:a":{mode:"installed",installed:"12",material:"",labor:"",waste:"0"}})[0].subtotal).toBe(120);
  });
  it("previews one floor without mutating the original",()=>{
    const plan={id:"p",activeLevelId:"l",walls:[],spaces:[{id:"a",floor:{materialId:"oak-natural",rotation:0,scale:1}}],levels:[{id:"l",spaces:[{id:"a",floor:{materialId:"oak-natural",rotation:0,scale:1}}]}]} as unknown as FloorPlan;
    const result=scenarioPlanV20(plan,{kind:"floor",id:"a",material:"marble-white",scope:"face",side:"positive"});
    expect(result?.spaces?.[0].floor.materialId).toBe("marble-white");
    expect(result?.levels?.[0].spaces?.[0].floor.materialId).toBe("marble-white");
    expect(plan.spaces?.[0].floor.materialId).toBe("oak-natural");
  });
});
