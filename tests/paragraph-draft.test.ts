import {expect,it,vi} from "vitest";
import {prepareParagraphPaste} from "../src/editor/paragraph-paste";
import {prepareParagraphDraft,prepareReplacementParagraph,transferStyledDraft,validateParagraphMapping,type ExistingTextDraft,type ParagraphDraftMapping} from "../src/editor/paragraph-draft";
import {createDemoAdapter,type FolioAdapter} from "../src/editor/adapter";
import {redoStyledEditor,styledEditorRequest,undoStyledEditor} from "../src/editor/styled-paragraph-editor";
import {styledEditorFixture} from "./fixtures/styled-editor-data";
const selected=()=>({...styledEditorFixture(),text:"one one",runs:[{text:"one ",styleId:0},{text:"one",styleId:1}]});
const mapping=(change:Partial<ParagraphDraftMapping>={}):ParagraphDraftMapping=>({sourceId:"source",pageIndex:0,objectIndices:[0,1],anchorIndex:1,paragraphText:"one one",sourceText:"one",sourceStart:0,sourceEnd:3,paragraphStart:4,paragraphEnd:7,...change});
const draft=(replacement:string,originalText="one"):ExistingTextDraft=>({originalText,replacement,selection:{start:replacement.length,end:replacement.length,direction:"forward"},font:null});
it("carries Preserve case into a checked document replacement that needs paragraph layout",async()=>{
 const text="Draft DRAFT";
 const fixture=styledEditorFixture();
 const checked={...fixture,text,objectIndices:[0],runs:[{text,styleId:0}],styles:[fixture.styles[0]]};
 const run={objectIndex:0,text,fontName:"Courier",fontSize:12,bounds:fixture.bounds,supported:true};
 const adapter:FolioAdapter={...createDemoAdapter(),listOccurrenceTextRuns:async()=>({runs:[run]}),
  suggestOccurrenceStyledParagraph:async()=>checked,inspectOccurrenceStyledParagraph:async()=>checked,
  previewStyledParagraphOccurrence:vi.fn(),mapParagraphDraft:async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>({
   sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,
   sourceStart:0,sourceEnd:text.length,paragraphStart:0,paragraphEnd:text.length,
  }),
 };
 const page={id:"p",sourceId:"source",pageIndex:0,width:400,height:500,rotation:0 as const,overlays:[]};
 const {draft:prepared}=await prepareReplacementParagraph(adapter,page,[[{objectIndex:0,start:0,end:5}],[{objectIndex:0,start:6,end:11}]],
  {query:"draft",replacement:"brief note",options:{matchCase:false,wholeWords:true},preserveCase:true},()=>true);
 expect(styledEditorRequest(prepared.editor)).toMatchObject({expectedText:text,runs:[{text:"Brief note BRIEF NOTE",styleId:0}]});
 expect(prepared.editor.past).toHaveLength(1);
 expect(adapter.previewStyledParagraphOccurrence).not.toHaveBeenCalled();
});
it.each([true,false])("handles removal of an entire mapped piece (retained paragraph text: %s)",async retainText=>{
 const fixture=selected();
 const text=retainText?"Keep obsolete":"obsolete";
 const ids=retainText?[0,1]:[0],index=retainText?1:0;
 const selection={...fixture,text,objectIndices:ids,runs:[{text,styleId:0}],
  styles:[{...fixture.styles[0],objectIndices:ids}]};
 const anchor={objectIndex:index,text:"obsolete",fontName:"Helvetica",fontSize:12,bounds:fixture.bounds,supported:true};
 const adapter:FolioAdapter={...createDemoAdapter(),
  listOccurrenceTextRuns:async()=>({runs:[anchor]}),
  suggestOccurrenceStyledParagraph:async()=>selection,inspectOccurrenceStyledParagraph:async()=>selection,
  previewStyledParagraphOccurrence:vi.fn(),
  mapParagraphDraft:async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>({
   sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,
   sourceStart:0,sourceEnd:8,paragraphStart:text.length-8,paragraphEnd:text.length,
  }),
 };
 const page={id:"p",sourceId:"source",pageIndex:0,width:400,height:500,rotation:0 as const,overlays:[]};
 const prepared=prepareReplacementParagraph(adapter,page,[[{objectIndex:index,start:0,end:8}]],
  {query:"obsolete",replacement:"",options:{matchCase:true,wholeWords:false}},()=>true);
 if(retainText){
  const {draft}=await prepared;
  expect(styledEditorRequest(draft.editor)).toMatchObject({objectIndices:[0,1],expectedText:"Keep obsolete",runs:[{text:"Keep ",styleId:0}]});
 }else await expect(prepared).rejects.toThrow("Use Remove text");
 expect(adapter.previewStyledParagraphOccurrence).not.toHaveBeenCalled();
});
it.each(["single","checked batch","refused","still too large"])("recovers an oversized Find and Replace paragraph with verified match coverage (%s)",async mode=>{
 const batch=mode!=="single";
 const pieces=["unselected ".repeat(90),"Old", " bridge ","Old"," tail".repeat(20)];
 const fixture=styledEditorFixture();
 const selection=(indices:number[])=>{
  const text=indices.map(index=>pieces[index]).join("").trim();
  return {...fixture,text,objectIndices:indices,runs:[{text,styleId:0}],styles:[{...fixture.styles[0],objectIndices:indices}]};
 };
 const broad=selection([0,1,2,3,4]);
 const exact=vi.fn().mockResolvedValue(selection(batch?[1,2,3]:[1]));
 if(mode==="refused")exact.mockRejectedValue(new Error("Unsafe exact selection."));
 const runs=pieces.map((text,objectIndex)=>({objectIndex,text,fontName:"Courier",fontSize:12,bounds:fixture.bounds,supported:true}));
 const map=vi.fn(async(sourceId:string,pageIndex:number,objectIndices:number[],paragraphText:string,anchorIndex:number,sourceText:string)=>{
  const paragraphStart=objectIndices.slice(0,objectIndices.indexOf(anchorIndex)).map(index=>pieces[index]).join("").length;
  return {sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:sourceText.length,paragraphStart,paragraphEnd:paragraphStart+sourceText.length};
 });
 const adapter={...createDemoAdapter(),listOccurrenceTextRuns:async()=>({runs}),suggestOccurrenceStyledParagraph:async()=>broad,
  inspectOccurrenceStyledParagraph:exact,previewStyledParagraphOccurrence:vi.fn(),mapParagraphDraft:map};
 const page={id:"page",sourceId:"source",pageIndex:0,width:400,height:500,rotation:0 as const,overlays:[]};
 const matches=(batch?[1,3]:[1]).map(objectIndex=>[{objectIndex,start:0,end:3}]);
 const replacement="é".repeat(mode==="still too large"?1024:batch?850:1800);
 const prepared=prepareReplacementParagraph(adapter,page,matches,{query:"Old",replacement,options:{matchCase:true,wholeWords:false}},()=>true);
 if(mode==="refused"||mode==="still too large")await expect(prepared).rejects.toThrow(/4096 UTF-8 bytes/);
 else{
  const {draft}=await prepared;
  expect(draft.selectionOnly).toBe("capacity");
  expect(styledEditorRequest(draft.editor).runs.map(run=>run.text).join("")).toBe(batch?replacement+pieces[2]+replacement:replacement);
  expect(draft.editor.past).toHaveLength(1);
 }
 expect(exact.mock.calls).toEqual([["source",0,batch?[1,2,3]:[1]]]);
 expect(adapter.previewStyledParagraphOccurrence).not.toHaveBeenCalled();
});
it.each(["fits","refuses","stale","full fits"])("keeps the entire checked match span during fitting recovery (%s)",async mode=>{
 const pieces=["Before ","Old"," bridge ","Old"," after"];
 const selection=(indices:number[])=>{
  const text=indices.map(index=>pieces[index]).join("").trim();
  const fixture=selected();
  return {...fixture,text,objectIndices:indices,runs:[{text,styleId:0}],
   styles:[{...fixture.styles[0],objectIndices:indices}]};
 };
 const matchIds=[1,2,3],fullIds=[0,1,2,3,4],fitted={x:18,y:32,width:155,height:38};
 const refusal="invalid request: No clear area inside the visible crop can fit the paragraph at its current font sizes.";
 let active=true;
 const inspect=vi.fn(async()=>{
  if(mode==="stale")active=false;
  return selection(matchIds);
 });
 const fit=vi.fn(async(_source,_index,request)=>{
  if(mode!=="full fits"&&(request.objectIndices.length===5||mode==="refuses"))throw refusal;
  return fitted;
 });
 const adapter:FolioAdapter={...createDemoAdapter(),
  listOccurrenceTextRuns:async()=>({runs:pieces.map((text,objectIndex)=>({
   objectIndex,text,fontName:"Courier",fontSize:12,bounds:selected().bounds,supported:true,
  }))}),
  suggestOccurrenceStyledParagraph:async()=>selection(fullIds),inspectOccurrenceStyledParagraph:inspect,
  fitOccurrenceStyledParagraph:fit,previewStyledParagraphOccurrence:vi.fn(),
  mapParagraphDraft:async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>{
   const paragraphStart=objectIndices.slice(0,objectIndices.indexOf(anchorIndex)).map(index=>pieces[index]).join("").length;
   return {sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:3,paragraphStart,paragraphEnd:paragraphStart+3};
  },
 };
 const page={id:"p",sourceId:"source",pageIndex:0,width:300,height:300,rotation:0 as const,overlays:[],
  crop:{x:10,y:20,width:250,height:240}};
 const promise=prepareReplacementParagraph(adapter,page,[
  [{objectIndex:1,start:0,end:3}],[{objectIndex:3,start:0,end:3}],
 ],{query:"Old",replacement:"Updated",options:{matchCase:true,wholeWords:false}},()=>active);
 if(mode==="stale")await expect(promise).rejects.toThrow("Your replacement is still available.");
 else{
  const {draft}=await promise;
  const request=styledEditorRequest(draft.editor);
  expect(request.objectIndices).toEqual(mode==="fits"?matchIds:fullIds);
  expect(request.runs.map(run=>run.text).join("")).toBe(mode==="fits"?"Updated bridge Updated":"Before Updated bridge Updated after");
  expect(draft.selectionOnly).toBe(mode==="fits"?"fit":undefined);
  if(mode==="refuses")expect(draft.fitFeedback?.message).toContain(refusal);
  else expect(request.bounds).toEqual(fitted);
 }
 if(mode==="full fits")expect(inspect).not.toHaveBeenCalled();
 else expect(inspect).toHaveBeenCalledWith("source",0,matchIds);
 expect(fit).toHaveBeenCalledTimes(mode==="stale"||mode==="full fits"?1:2);
 expect(adapter.previewStyledParagraphOccurrence).not.toHaveBeenCalled();
});
it.each(["verified","wrong membership","native refusal","canceled"])("verifies connected split matches in the chosen paragraph (%s)",async mode=>{
 const fragments=["Old ","1. Old ","1. Old ","1.","Old 1."];
 const bounds=selected().bounds;
 const runs=fragments.map((text,objectIndex)=>({objectIndex,text,fontName:"Helvetica",fontSize:12,bounds,supported:true}));
 const selection=(indices:number[],text:string)=>({...selected(),text,objectIndices:indices,
  runs:[{text,styleId:0}],styles:[{...selected().styles[0],objectIndices:indices}]});
 let active=true;
 const inspect=vi.fn().mockImplementation(async(_sourceId,_pageIndex,indices:number[])=>{
  if(indices.length===2)return selection(indices,"Old 1. Old");
  if(mode==="canceled")active=false;
  if(mode==="native refusal")throw new Error("The combined pieces could not be inspected.");
  return selection(mode==="wrong membership"?[0,1,2,4]:indices,fragments.slice(0,4).join(""));
 });
 const map=vi.fn(async(sourceId:string,pageIndex:number,objectIndices:number[],paragraphText:string,anchorIndex:number,sourceText:string)=>{
  const paragraphStart=fragments.slice(0,anchorIndex).join("").length;
  const sourceEnd=objectIndices.length===2&&anchorIndex===1?sourceText.trimEnd().length:sourceText.length;
  return {sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd,paragraphStart,paragraphEnd:paragraphStart+sourceEnd};
 });
 const adapter={...createDemoAdapter(),listOccurrenceTextRuns:async()=>({runs}),suggestOccurrenceStyledParagraph:async()=>selection([0],"Old"),
  inspectOccurrenceStyledParagraph:inspect,previewStyledParagraphOccurrence:vi.fn(),mapParagraphDraft:map};
 const target={id:"page",sourceId:"source",pageIndex:0,width:400,height:500,rotation:0 as const,overlays:[]};
 const spans=(first:number)=>[{objectIndex:first,start:first===0?0:3,end:fragments[first].length},{objectIndex:first+1,start:0,end:2}];
 const result=prepareReplacementParagraph(adapter,target,[spans(0),spans(2),[{objectIndex:4,start:0,end:6}],spans(1)],
  {query:"Old 1.",replacement:"New code",options:{matchCase:true,wholeWords:false}},()=>active,"anchor-paragraph");
 if(mode==="verified"){
  const {draft}=await result;
  expect(styledEditorRequest(draft.editor)).toMatchObject({objectIndices:[0,1,2,3],expectedText:"Old 1. Old 1. Old 1.",runs:[{text:"New code New code New code",styleId:0}]});
  expect(map.mock.calls.map(call=>call[4]).sort()).toEqual([0,1,2,3]);
 }else{
  await expect(result).rejects.toThrow(mode==="native refusal"?"combined pieces could not be inspected":"could not be mapped to one paragraph");
  expect(map).not.toHaveBeenCalled();
 }
 expect(inspect.mock.calls).toEqual([["source",0,[0,1,2,3]]]);
 expect(adapter.previewStyledParagraphOccurrence).not.toHaveBeenCalled();
});
it.each(["single","scoped","batch","wrong membership","without highlight","unsafe","stale","unrelated refusal"])(
 "checks the matching pieces after a highlight suggestion refusal (%s)",async mode=>{
 const pieces=["Old ","code","Old ","code"];
 const bounds=selected().bounds;
 const runs=pieces.map((text,objectIndex)=>({objectIndex,text,fontName:"Helvetica",fontSize:12,bounds,supported:true}));
 const refusal="invalid request: Select all text covered by the highlight.";
 const error=mode==="unrelated refusal"?"The selected text changed. Select it again.":refusal;
 let active=true;
 const inspect=vi.fn(async(_source:string,_page:number,indices:number[])=>{
  if(mode==="stale")active=false;
  if(mode==="unsafe")throw new Error("Not all highlighted pieces are included.");
  const joined=indices.map(index=>pieces[index]).join("").replace("codeOld","code Old");
  const ids=mode==="wrong membership"?[0,2]:indices;
  return {...selected(),text:joined,objectIndices:ids,runs:[{text:joined,styleId:0}],
   styles:[{...selected().styles[0],objectIndices:ids,backgroundColor:mode==="without highlight"?undefined:"#FFFF00"}]};
 });
 const positions=[0,4,9,13];
 const map=vi.fn(async(sourceId:string,pageIndex:number,objectIndices:number[],paragraphText:string,anchorIndex:number,sourceText:string)=>({
  sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,
  sourceEnd:sourceText.trimEnd().length,paragraphStart:positions[anchorIndex],paragraphEnd:positions[anchorIndex]+sourceText.trimEnd().length,
 }));
 const adapter={...createDemoAdapter(),listOccurrenceTextRuns:async()=>({runs}),suggestOccurrenceStyledParagraph:async()=>{throw error;},
  inspectOccurrenceStyledParagraph:inspect,previewStyledParagraphOccurrence:vi.fn(),mapParagraphDraft:map};
 const page={id:"p",sourceId:"source",pageIndex:0,width:400,height:500,rotation:0 as const,overlays:[]};
 const spans=(start:number)=>[{objectIndex:start,start:0,end:4},{objectIndex:start+1,start:0,end:4}];
 const matches=mode==="scoped"||mode==="batch"?[spans(0),spans(2)]:[spans(0)];
 const prepared=prepareReplacementParagraph(adapter,page,matches,{query:"Old code",replacement:"New entry",options:{matchCase:true,wholeWords:false}},
  ()=>active,mode==="scoped"?"anchor-paragraph":undefined);
 if(mode==="single"||mode==="scoped"||mode==="batch"){
  const result=await prepared;
  const request=styledEditorRequest(result.draft.editor);
  const batch=mode==="batch";
  expect(request.objectIndices).toEqual(batch?[0,1,2,3]:[0,1]);
  expect(request.runs.map(run=>run.text).join("")).toBe(batch?"New entry New entry":"New entry");
  expect(result.draft.selectionOnly).toBe(batch?"matched-batch":"matched-pieces");
  expect(result.draft.editor.original.styles[0].backgroundColor).toBe("#FFFF00");
 }else{
  await expect(prepared).rejects.toThrow(error);
  expect(map).not.toHaveBeenCalled();
 }
 expect(inspect.mock.calls).toEqual(mode==="unrelated refusal"?[]:[["source",0,mode==="batch"?[0,1,2,3]:[0,1]]]);
 expect(adapter.previewStyledParagraphOccurrence).not.toHaveBeenCalled();
});
it("changes only the selected repeated piece, preserving its neighbor and one Undo item",()=>{
 const selection=selected(),editor=transferStyledDraft(selection,mapping(),draft("one this"));
 expect(styledEditorRequest(editor)).toMatchObject({expectedText:"one one",runs:[{text:"one ",styleId:0},{text:"one this",styleId:1}]});
 expect(editor.past).toHaveLength(1);expect(styledEditorRequest(undoStyledEditor(editor)).runs).toEqual(selection.runs);
 expect(styledEditorRequest(redoStyledEditor(undoStyledEditor(editor)))).toEqual(styledEditorRequest(editor));
});
it("compares only the changed tail when transferring a small insertion into a long draft",()=>{
 const prefix="a".repeat(3900)+" one ",sourceText=prefix+"end",replacement=prefix+"this end";
 const selection={...selected(),text:"one "+sourceText,runs:[{text:"one ",styleId:0},{text:sourceText,styleId:1}]};
 const map=mapping({paragraphText:selection.text,sourceText,sourceEnd:sourceText.length,paragraphEnd:selection.text.length});
 const original=globalThis.Uint16Array,allocationSizes:number[]=[];
 vi.stubGlobal("Uint16Array",new Proxy(original,{construct(target,args){
  if(typeof args[0]==="number")allocationSizes.push(args[0]);
  return Reflect.construct(target,args);
 }}));
 try{
  const editor=transferStyledDraft(selection,map,draft(replacement,sourceText));
  expect(styledEditorRequest(editor).runs).toEqual([{text:"one ",styleId:0},{text:replacement,styleId:1}]);
  expect(styledEditorRequest(undoStyledEditor(editor)).runs).toEqual(selection.runs);
  expect(Math.max(0,...allocationSizes)).toBeLessThan(100);
 }finally{vi.unstubAllGlobals();}
});
it("does not duplicate unchanged trimmed padding, but retains newly inserted edge spaces",()=>{
 const selection=selected(),map=mapping({sourceText:" one ",sourceStart:1,sourceEnd:4});
 const request=styledEditorRequest(transferStyledDraft(selection,map,draft(" one this  "," one ")));
 expect(request.runs.map(r=>r.text).join("")).toBe("one one this ");
});
it("preserves unchanged highlight/style spans inside the selected source piece",()=>{
 const selection={...selected(),text:"one one",runs:[{text:"one o",styleId:0},{text:"ne",styleId:1}]};
 const request=styledEditorRequest(transferStyledDraft(selection,mapping(),draft("XoneY")));
 expect(request.runs).toEqual([{text:"one Xo",styleId:0},{text:"neY",styleId:1}]);
});
it("uses the selected piece's style at its leading insertion boundary",()=>{
 expect(styledEditorRequest(transferStyledDraft(selected(),mapping(),draft("Xone"))).runs).toEqual([{text:"one ",styleId:0},{text:"Xone",styleId:1}]);
});
it("transfers explicit font only to its selected piece and retains it through Undo/Redo",()=>{
 const font={id:"a".repeat(64),name:"Chosen",weight:400,italic:false,coverage:[],shapedCoverage:[]};
 const editor=transferStyledDraft(selected(),mapping(),{...draft("one"),font} as ExistingTextDraft);
 const request=styledEditorRequest(editor);
 expect(request.styleChanges).toEqual(expect.arrayContaining([expect.objectContaining({sourceStyleId:1,fontId:font.id})]));
 expect(request.runs[0]).toEqual({text:"one ",styleId:0});expect(editor.past).toHaveLength(1);
 expect(styledEditorRequest(undoStyledEditor(editor)).styleChanges).toBeUndefined();
});
it.each([{sourceId:"other"},{pageIndex:1},{anchorIndex:0},{objectIndices:[1,0]},{paragraphText:"wrong"},{sourceStart:-1},{sourceEnd:4},{paragraphEnd:6}])("rejects malformed or stale mapping %j",change=>{
 expect(()=>validateParagraphMapping(mapping(change),{sourceId:"source",pageIndex:0,objectIndices:[0,1],anchorIndex:1,paragraphText:"one one",sourceText:"one"})).toThrow();
});
it("keeps Unicode graphemes together and refuses a range that splits them",()=>{
 const selection={...selected(),text:"one e\u0301😀",runs:[{text:"one ",styleId:0},{text:"e\u0301😀",styleId:1}]};
 const map=mapping({paragraphText:selection.text,sourceText:"e\u0301😀",sourceEnd:4,paragraphEnd:8});
 expect(styledEditorRequest(transferStyledDraft(selection,map,draft("e\u0301😀 this","e\u0301😀"))).runs.at(-1)?.text).toBe("e\u0301😀 this");
 expect(()=>transferStyledDraft(selection,{...map,sourceStart:1,paragraphStart:5},draft("e\u0301😀 this","e\u0301😀"))).toThrow();
});
it("copies the first provider's selection before awaiting native mapping",async()=>{
 const selection=selected();let resolve!:(value:ParagraphDraftMapping)=>void;
 const adapter={...createDemoAdapter(),listTextRuns:async()=>({runs:[]}),inspectStyledParagraph:async()=>selection,suggestStyledParagraph:async()=>selection,previewStyledParagraph:async()=>({id:"new",name:"new",pages:[]}),mapParagraphDraft:()=>new Promise<ParagraphDraftMapping>(done=>{resolve=done;})};
 const anchor={objectIndex:1,text:"one",fontName:"Helvetica",fontSize:20,bounds:selection.bounds,supported:true};
 const pending=prepareParagraphDraft(adapter,"source",0,anchor,draft("one this"));
 await Promise.resolve();selection.runs[0].text="MUTATED ";selection.styles[0].color="#ffffff";
 resolve(mapping());const prepared=await pending;expect(prepared.kind).toBe("styled");
 if(prepared.kind!=="styled")throw new Error("Wrong editor");expect(styledEditorRequest(prepared.editor).runs[0]).toEqual({text:"one ",styleId:0});expect(prepared.editor.original.styles[0].color).toBe("#000000");
});
it.each(["verified group","stale selection","canceled","wrong membership","without highlight","exact refusal"])(
 "checks a highlighted group's exact membership when its suggestion fails (%s)", async mode=>{
 const base=selected();
 const exact={...base,styles:base.styles.map(style=>({...style,backgroundColor:mode==="without highlight"?undefined:"#FFFF00"}))};
 const anchor={objectIndex:0,text:"one ",fontName:"Helvetica",fontSize:20,bounds:exact.bounds,supported:true};
 const group={objectIndices:[0,1],text:exact.text,fontName:"Helvetica",fontSize:20};
 const grouped={group,runs:[anchor,{...anchor,objectIndex:1,text:"one"}]};
 const refusal="invalid request: Select all text covered by the highlight.";
 const reason=mode==="stale selection"?"The selected text changed. Select it again.":refusal;
 let active=true;
 const inspect=vi.fn().mockResolvedValue(mode==="wrong membership"?{...exact,objectIndices:[0,2]}:exact);
 if(mode==="exact refusal")inspect.mockRejectedValue(new Error("Select all text covered by the highlight."));
 const map=vi.fn(async(sourceId:string,pageIndex:number,objectIndices:number[],paragraphText:string,anchorIndex:number,sourceText:string)=>({
  sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,
  sourceEnd:sourceText.trimEnd().length,paragraphStart:anchorIndex*4,paragraphEnd:anchorIndex*4+sourceText.trimEnd().length,
 }));
 const adapter={...createDemoAdapter(),listTextRuns:async()=>({runs:[]}),inspectStyledParagraph:inspect,
  suggestStyledParagraph:async()=>{if(mode==="canceled")active=false;throw new Error(reason);},
  previewStyledParagraph:vi.fn(),mapParagraphDraft:map};
 const result=prepareParagraphDraft(adapter,"source",0,anchor,draft("expanded words",group.text),
  {width:1000,height:1000,isCurrent:()=>active},grouped);
 if(mode==="verified group"){
  const prepared=await result;
  expect(prepared.selectionOnly).toBe("checked-group");
  expect(styledEditorRequest(prepared.editor)).toMatchObject({objectIndices:[0,1],expectedText:group.text});
  expect(styledEditorRequest(prepared.editor).runs.map(run=>run.text).join("")).toBe("expanded words");
  expect(map).toHaveBeenCalledTimes(2);
 }else{
  await expect(result).rejects.toThrow(reason);
  expect(map).not.toHaveBeenCalled();
 }
 if(mode==="stale selection"||mode==="canceled")expect(inspect).not.toHaveBeenCalled();
 else expect(inspect.mock.calls).toEqual([["source",0,[0,1]]]);
 expect(adapter.previewStyledParagraph).not.toHaveBeenCalled();
});
it("keeps changed leading and trailing whitespace without claiming generated separators",()=>{
 const map=mapping({sourceText:" one ",sourceStart:1,sourceEnd:4});
 expect(styledEditorRequest(transferStyledDraft(selected(),map,draft("  one  "," one "))).runs.map(r=>r.text).join("")).toBe("one  one ");
 expect(styledEditorRequest(transferStyledDraft(selected(),map,draft("one"," one "))).runs.map(r=>r.text).join("")).toBe("one one");
});
it("rejects draft growth beyond 4096 bytes before installing it",()=>{
 const selection={...selected(),text:"x".repeat(4092)+" one",runs:[{text:"x".repeat(4092)+" ",styleId:0},{text:"one",styleId:1}]};
 expect(()=>transferStyledDraft(selection,mapping({paragraphText:selection.text,paragraphStart:4093,paragraphEnd:4096}),draft("one this"))).toThrow("Shorten the replacement by at least 5 UTF-8 bytes");
});

it.each(["single","group","other membership","invalid styles","refused exact selection","canceled"])("retries an oversized paragraph with only the checked pieces (%s)",async mode=>{
 const broadText="x".repeat(4090)+" oner";
 const broad={...selected(),text:broadText,objectIndices:[0,1,2],runs:[{text:broadText,styleId:0}],
  styles:[{...selected().styles[0],objectIndices:[0,1,2]}]};
 const ids=mode==="group"?[1,2]:[1];
 const exactText=mode==="group"?"oner":"one";
 const exact={...broad,text:exactText,objectIndices:mode==="other membership"?[2]:ids,runs:[{text:exactText,styleId:0}],
  styles:mode==="invalid styles"?[]:[{...broad.styles[0],objectIndices:ids}]};
 const anchor={objectIndex:1,text:"one",fontName:"Helvetica",fontSize:20,bounds:broad.bounds,supported:true};
 const inspect=vi.fn().mockResolvedValue(exact);
 if(mode==="refused exact selection")inspect.mockRejectedValue(new Error("Unsafe exact selection"));
 let active=true;
 const map=vi.fn(async(sourceId:string,pageIndex:number,objectIndices:number[],paragraphText:string,anchorIndex:number,sourceText:string)=>{
  if(mode==="canceled")active=false;
  const paragraphStart=paragraphText===broadText?4091+3*(anchorIndex-1):3*(anchorIndex-1);
  return {sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:sourceText.length,paragraphStart,paragraphEnd:paragraphStart+sourceText.length};
 });
 const adapter={...createDemoAdapter(),listTextRuns:async()=>({runs:[]}),inspectStyledParagraph:inspect,
  suggestStyledParagraph:async()=>broad,previewStyledParagraph:vi.fn(),mapParagraphDraft:map};
 const grouped=mode==="group"?{group:{objectIndices:ids,text:exactText,fontName:"Helvetica",fontSize:20},
  runs:[anchor,{...anchor,objectIndex:2,text:"r"}]}:undefined;
 const promise=prepareParagraphDraft(adapter,"source",0,anchor,draft("one other words",exactText),
  {width:1000,height:1000,isCurrent:()=>active},grouped);
 if(mode==="other membership"||mode==="invalid styles"||mode==="refused exact selection"||mode==="canceled"){
  await expect(promise).rejects.toThrow(mode==="canceled"?"setup was canceled":"4,096-byte");
  expect(map).toHaveBeenCalledOnce();
  if(mode==="canceled")expect(inspect).not.toHaveBeenCalled();
  else expect(inspect).toHaveBeenCalledOnce();
 }else{
  const prepared=await promise;
  expect(prepared.selectionOnly).toBe("capacity");
  expect(styledEditorRequest(prepared.editor)).toMatchObject({objectIndices:ids,expectedText:exactText,runs:[{text:"one other words",styleId:0}]});
  expect(inspect).toHaveBeenCalledOnce();
  expect(inspect).toHaveBeenCalledWith("source",0,ids);
 }
 expect(adapter.previewStyledParagraph).not.toHaveBeenCalled();
});

it("transfers hard and blank lines while preserving siblings and one local Undo",()=>{
 const selection=selected(),replacement="one\n\nsecond",editor=transferStyledDraft(selection,mapping(),draft(replacement));
 const request=styledEditorRequest(editor);expect(request.expectedText).toBe("one one");expect(request.runs.map(r=>r.text).join("")).toBe("one one\n\nsecond");
 expect(request.runs[0]).toEqual(selection.runs[0]);expect(editor.present.selection).toEqual({start:replacement.length+4,end:replacement.length+4,direction:"forward"});
 expect(editor.past).toHaveLength(1);expect(styledEditorRequest(undoStyledEditor(editor)).runs).toEqual(selection.runs);
 expect(styledEditorRequest(redoStyledEditor(undoStyledEditor(editor)))).toEqual(request);
});
it("admits paragraph handoff above the ordinary single-line input limit",()=>{
 const replacement="a".repeat(1100)+"\nz",editor=transferStyledDraft(selected(),mapping(),draft(replacement));
 expect(styledEditorRequest(editor).runs.map(r=>r.text).join("")).toBe("one "+replacement);
});
it.each(["one\r\nsecond","one\tsecond","one\0second","\ud800\nsecond"])("refuses unnormalized or unsupported paragraph draft controls",replacement=>{
 expect(()=>transferStyledDraft(selected(),mapping(),draft(replacement))).toThrow();
});

it("does not select a joined Unicode grapheme after clipboard handoff",()=>{
 const selection={...selected(),text:"one 💻tail",runs:[{text:"one ",styleId:0},{text:"💻tail",styleId:1}]};
 const paste=prepareParagraphPaste("💻tail",{start:0,end:0},"x\n👩\u200d");
 const editor=transferStyledDraft(selection,mapping({sourceText:"💻tail",sourceEnd:6,paragraphText:selection.text,paragraphEnd:10}),{originalText:"💻tail",...paste,font:null});
 expect(editor.present.selection).toEqual({start:11,end:11,direction:"forward"});
});

function onePiece(source:string){const base=styledEditorFixture();return {...base,objectIndices:[0],text:source,runs:[{text:source,styleId:0}],styles:[{...base.styles[0],objectIndices:[0]}]};}
function fullMap(source:string):ParagraphDraftMapping{return {sourceId:"source",pageIndex:0,objectIndices:[0],anchorIndex:0,paragraphText:source,sourceText:source,sourceStart:0,sourceEnd:source.length,paragraphStart:0,paragraphEnd:source.length};}
it.each([["AB","B"+"X".repeat(4094)+"\n"],["Aé","é"+"X".repeat(4093)+"\n"]])("accepts an exactly4096byte final replacement without intermediate overflow",(source,replacement)=>{
 expect(new TextEncoder().encode(replacement)).toHaveLength(4096);const selected=onePiece(source),editor=transferStyledDraft(selected,fullMap(source),draft(replacement,source));
 expect(styledEditorRequest(editor).runs.map(r=>r.text).join("")).toBe(replacement);expect(editor.past).toHaveLength(1);expect(styledEditorRequest(undoStyledEditor(editor)).runs).toEqual(selected.runs);expect(styledEditorRequest(redoStyledEditor(undoStyledEditor(editor))).runs).toEqual(styledEditorRequest(editor).runs);
});
it("keeps styled siblings at the exact final capacity while applying one atomic transfer",()=>{
 const chosen={...selected(),text:"LABR",runs:[{text:"L",styleId:0},{text:"AB",styleId:1},{text:"R",styleId:0}]},replacement="B"+"X".repeat(4092)+"\n";
 const editor=transferStyledDraft(chosen,mapping({paragraphText:chosen.text,sourceText:"AB",sourceEnd:2,paragraphStart:1,paragraphEnd:3}),draft(replacement,"AB"));
 expect(styledEditorRequest(editor).runs).toEqual([{text:"L",styleId:0},{text:replacement,styleId:1},{text:"R",styleId:0}]);expect(editor.past).toHaveLength(1);
});
it("still refuses a final paragraph exceeding capacity after unchanged siblings",()=>{
 const chosen={...selected(),text:"LABR",runs:[{text:"L",styleId:0},{text:"AB",styleId:1},{text:"R",styleId:0}]};
 expect(()=>transferStyledDraft(chosen,mapping({paragraphText:chosen.text,sourceText:"AB",sourceEnd:2,paragraphStart:1,paragraphEnd:3}),draft("B"+"X".repeat(4094)+"\n","AB"))).toThrow();expect(chosen.text).toBe("LABR");
});
it("keeps a collapsed caret when the final paragraph joins a grapheme outside the source piece",()=>{
 const chosen={...selected(),text:"A💻",runs:[{text:"A💻",styleId:0}]},map=mapping({anchorIndex:0,sourceText:"A",sourceEnd:1,paragraphText:chosen.text,paragraphStart:0,paragraphEnd:1});
 const editor=transferStyledDraft(chosen,map,draft("x\n👩\u200d","A"));expect(editor.present.selection).toEqual({start:7,end:7,direction:"forward"});
});

it("drops inactive source styles after atomic handoff with a caret at zero",()=>{
 const base=styledEditorFixture(),chosen={...base,objectIndices:[0],text:"AB",runs:[{text:"A",styleId:0},{text:"B",styleId:1}],styles:base.styles.map(style=>({...style,objectIndices:[0]}))};
 const editor=transferStyledDraft(chosen,fullMap("AB"),{...draft("B","AB"),selection:{start:0,end:0,direction:"forward"}});
 expect(editor.present.styles.map(style=>style.id)).toEqual([1]);expect(editor.present.draft.styleIds).toEqual([1]);expect(styledEditorRequest(undoStyledEditor(editor)).runs).toEqual(chosen.runs);
});
