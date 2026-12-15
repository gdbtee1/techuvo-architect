import {describe,it,expect} from "vitest";
import {createRoofTextureV18} from "./roofFallbackFinishV18";
describe("V18 always-visible fallback roof finishes",()=>{
 it("provides colored procedural texture data for every existing roof finish",()=>{
  for(const f of ["shingle-charcoal","shingle-weathered","metal-black","metal-bronze","clay-terracotta","slate-gray"] as const){
   const t=createRoofTextureV18(f);
   const data=t.image.data as Uint8Array;
   expect(data.length).toBe(128*128*4);
   expect(Math.max(...data.slice(0,100))).toBeGreaterThan(0);
   expect(new Set([data[0],data[4],data[8],data[128*4+4]]).size).toBeGreaterThan(1);
   t.dispose();
  }
 });
});
