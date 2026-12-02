import {describe,expect,it} from "vitest";
import unicode from "../src/shared/search-unicode.json";
import {normalizeSearchQuery,searchCharacterRanges} from "../src/editor/search-matching";

describe("pinned document-search case folding",()=>{
 it("finds every complete retained mapping and rejects partial generated expansions",()=>{
  for(const [cp,fold]of unicode.folds as [number,string][]){
   const source=String.fromCodePoint(cp);
   expect([...searchCharacterRanges([source],fold)].map(({start,end})=>[start,end]),`U+${cp.toString(16)}`).toEqual([[0,1]]);
   if(Array.from(fold).length>1)expect([...searchCharacterRanges([source],Array.from(fold)[0])],`Partial U+${cp.toString(16)}`).toEqual([]);
  }
 });
 it("validates the raw query budget before full folding expands it",()=>{
  expect(normalizeSearchQuery("İ".repeat(512))).toHaveLength(1024);
  expect(()=>normalizeSearchQuery("İ".repeat(513))).toThrow(/too long/i);
  expect(()=>normalizeSearchQuery("\ud800")).toThrow(/Unicode/i);
  expect([...searchCharacterRanges(["A"]," \ufeff\t\n")]).toEqual([]);
 });
 it("keeps ASCII match offsets and glyph ranges identical to the general matcher",()=>{
  function* glyphStream(parts: string[]){yield* parts;}
  const samples=[
   " \t alpha\v\f Beta\r\n alpha  \t", "x alpha y alpha's alpha'S", "a a aa\nB b\t B",
   "\u0000alpha\u007f beta", "\t\r\n ", "  A", "a     B  ", "alpha and ALPHA's alpha",
  ];
  for(const sample of samples){
   const glyphs=[...sample];
   for(const query of ["alpha","ALPHA","alpha beta","B","a B","aa","\t","alpha's","\u0000a","é","\u0301"]){
    for(const matchCase of [false,true])for(const wholeWords of [false,true]){
     const options={matchCase,wholeWords};
     expect([...searchCharacterRanges(glyphs,query,options)]).toEqual([...searchCharacterRanges(glyphStream(glyphs),query,options)]);
    }
   }
  }
  for(const glyphs of [["ff","i"],["e","\u0301","x"],["", "a"],["ß","A"]]){
   for(const query of ["f","ff","é","\u0301","a","ss"]){
    expect([...searchCharacterRanges(glyphs,query)]).toEqual([...searchCharacterRanges(glyphStream(glyphs),query)]);
   }
  }
 });
});
