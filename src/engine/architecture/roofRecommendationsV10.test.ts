import {describe,expect,it} from "vitest";
import {suggestRoofFromTextV10,validateRoofProposalV10} from "./roofRecommendationsV10";
describe("roof suggestions require approval and known IDs",()=>{
  it("matches gable/pitch/finish",()=>{
    expect(suggestRoofFromTextV10("30 degree gable roof in black metal").changes).toMatchObject({style:"gable",pitch:30,finish:"metal-black"});
  });
  it("rejects fabricated roof identifiers",()=>{
    expect(()=>validateRoofProposalV10({changes:{style:"magic"}})).toThrow();
  });
  it("rejects arbitrary mesh mutations",()=>{
    expect(()=>validateRoofProposalV10({changes:{vertices:[1,2,3]}})).toThrow();
  });
});
