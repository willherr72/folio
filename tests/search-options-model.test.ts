import {describe,expect,it} from "vitest";
import {findPageMatches,selectedPdfSearchQuery} from "../src/editor/search";
import cases from "./fixtures/search/matching.json";
import type {PagePlan,PageText} from "../src/editor/types";

const page:PagePlan={id:"find-options",sourceId:"find-options-source",pageIndex:0,width:600,height:800,rotation:0,overlays:[]};

function withSelectedGlyphs(parts: string[], check: (selection: Selection, end: HTMLElement) => void) {
 const viewport=document.createElement("main");
 viewport.className="document-viewport";
 const slot=document.createElement("div");
 slot.className="document-page";
 slot.dataset.pageId=page.id;
 const layer=document.createElement("div");
 layer.className="pdf-text-layer";
 layer.dataset.selectable="true";
 const host=document.createElement("div");
 host.className="pdf-glyph-host";
 const spans=parts.map((text,index)=>{
  const span=document.createElement("span");
  span.dataset.pdfCharacter=String(index);
  span.textContent=text;
  return span;
 });
 host.append(...spans);
 layer.append(host);
 slot.append(layer);
 viewport.append(slot);
 document.body.append(viewport);
 const selection=window.getSelection()!;
 const range=document.createRange();
 const end=spans[spans.length-1];
 range.setStart(spans[0].firstChild!,0);
 range.setEnd(end.firstChild!,end.textContent!.length);
 selection.removeAllRanges();
 selection.addRange(range);
 try {check(selection,end);} finally {selection.removeAllRanges();viewport.remove();}
}

it("makes a single-page selection with line breaks searchable as a phrase",()=>{
 withSelectedGlyphs([" Résumé","\r\n","section "],selection=>{
  expect(selectedPdfSearchQuery(selection,[page])).toBe("Résumé section");
 });
});

it("only uses visible selectable glyphs from the active, copy-permitted document",()=>{
 withSelectedGlyphs(["Old ","text"],(selection,end)=>{
  expect(selectedPdfSearchQuery(selection,[])).toBeUndefined();
  const protection={documentId:"restricted",revision:1,owner:false,permissions:{
   copyContent:false,editContent:false,print:true,printHighQuality:true,annotate:true,fillForms:true,assemble:false,
  }};
  expect(selectedPdfSearchQuery(selection,[{...page,protection}])).toBeUndefined();
  end.hidden=true;
  expect(selectedPdfSearchQuery(selection,[page])).toBeUndefined();
 });
});

it("does not truncate a selection that exceeds the Find byte limit",()=>{
 withSelectedGlyphs(["é".repeat(513)],selection=>{
  expect(selectedPdfSearchQuery(selection,[page])).toBeUndefined();
 });
});

it("leaves cross-page selections out of the Find field",()=>{
 withSelectedGlyphs(["first page","second page"],(selection,end)=>{
  const first=selection.getRangeAt(0).startContainer;
  const slot=end.closest(".document-page")!;
  const second=slot.cloneNode(true) as HTMLElement;
  second.dataset.pageId="next";
  slot.after(second);
  const endOnSecond=second.querySelector("[data-pdf-character]:last-child")!.firstChild!;
  selection.setBaseAndExtent(first,0,endOnSecond,endOnSecond.textContent!.length);
  expect(selectedPdfSearchQuery(selection,[page,{...page,id:"next",pageIndex:1}])).toBeUndefined();
 });
});

describe("document Find Unicode and word options",()=>{
 for(const fixture of cases)it(fixture.name,()=>{
  const parts=fixture.parts??Array.from(fixture.text!);
  const text:PageText={characters:parts.map((text,index)=>({text,x:index*6,y:20,width:6,height:6}))};
  const matches=findPageMatches(page,text,fixture.query,fixture.options??{matchCase:false,wholeWords:false});
  // Fixed one-box-per-part geometry makes the original glyph range observable.
  const actual=matches.map(match=>[Math.min(...match.rects.map(r=>r.x))/6,Math.max(...match.rects.map(r=>r.x+r.width))/6]);
  expect(actual).toEqual(fixture.expected);
 });
});
