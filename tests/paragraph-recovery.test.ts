import {expect,it,vi} from "vitest";
import {nativeAdapter} from "../src/editor/adapter";
import {captureParagraphDraft,resumeParagraphDraft} from "../src/editor/paragraph-recovery";
import {RecoveryQueue,restoreWorkspace,snapshotWorkspace} from "../src/editor/recovery";
import {createStyledEditor,editStyledEditor,styledEditorRequest} from "../src/editor/styled-paragraph-editor";
import type {EditableTextRun,StyledParagraphSelection} from "../src/editor/types";
import {addSession,createSession,emptyWorkspace} from "../src/editor/workspace";

const bounds={x:20,y:50,width:170,height:28};
const run:EditableTextRun={objectIndex:1,text:"Which layer?",fontName:"Helvetica",fontSize:14,bounds,supported:true,isEmbedded:false};
const selection:StyledParagraphSelection={
 objectIndices:[1],text:run.text,runs:[{text:run.text,styleId:0}],
 styles:[{styleId:0,objectIndices:[1],fontName:run.fontName,fontDisplayName:null,fontSize:run.fontSize,color:"#000000",isEmbedded:false}],
 bounds,baselineAnchor:{x:20,y:72},alignment:null,lineSpacing:null,
};
const mixedSelection:StyledParagraphSelection={
 ...selection,objectIndices:[1,2],text:run.text+" Look closer.",
 runs:[{text:run.text+" ",styleId:0},{text:"Look closer.",styleId:1}],
 styles:[selection.styles[0],{...selection.styles[0],styleId:1,objectIndices:[2],fontName:"Helvetica-Bold",color:"#003366"}],
};

function fixture(checked=selection){
 const inspect=vi.fn(async()=>checked),preview=vi.fn();
 const adapter={...nativeAdapter,inspectOccurrenceStyledParagraph:inspect,listOccurrenceTextRuns:vi.fn(async()=>({runs:[run]})),previewStyledParagraphOccurrence:preview};
 const tab=createSession({id:"restored-source",name:"Quiz.pdf",pages:[{width:300,height:400}]},adapter,110);
 const page=tab.history.present.pages[0];
 const workspace=addSession(emptyWorkspace(),tab),positions=new Map();
 const editor=editStyledEditor(createStyledEditor(checked),{type:"replace",start:6,end:6,text:"internal "});
 const draft={...captureParagraphDraft(editor,false)!,tabId:tab.id,pageId:page.id,sourceId:page.sourceId,pageIndex:page.pageIndex};
 return {workspace,positions,draft,inspect,preview,adapter,editor};
}

it("checkpoints draft-only changes and resumes through fresh native inspection without changing the PDF",async()=>{
 const {workspace,positions,draft,inspect,preview,adapter}=fixture();
 const save=vi.fn(async()=>{});
 const queue=new RecoveryQueue({save,clear:async()=>{}},()=>{});
 queue.scheduleWorkspace(workspace,positions,draft);
 expect(queue.sourceIds()).toEqual(new Set([draft.sourceId]));
 await queue.flush();
 const snapshot=snapshotWorkspace(workspace,positions,draft);
 expect(save).toHaveBeenCalledWith(snapshot);
 const restored=restoreWorkspace(snapshot,adapter).workspace;
 const request=await resumeParagraphDraft(restored,draft);
 expect(inspect).toHaveBeenCalledWith(draft.sourceId,0,[1]);
 expect(styledEditorRequest(request.initialDraft.editor).runs).toEqual([{text:"Which internal layer?",styleId:0}]);
 expect(request.initialDraft.editor.past).toEqual([]);
 expect(request.initialDraft.automaticFit).toBe(false);
 expect(preview).not.toHaveBeenCalled();
 expect(snapshot.tabs[0].dirty).toBe(false);
 queue.scheduleWorkspace(workspace,positions);
 await queue.flush();
 expect(save).toHaveBeenLastCalledWith(snapshotWorkspace(workspace,positions));
});

it("refuses a stale occurrence or altered checked selection while leaving the bound draft available",async()=>{
 const {workspace,positions,draft,inspect,preview}=fixture();
 const wrongSource={...draft,sourceId:"different-source"};
 await expect(resumeParagraphDraft(workspace,wrongSource)).rejects.toThrow(/original page/);
 expect(inspect).not.toHaveBeenCalled();
 expect(snapshotWorkspace(workspace,positions,wrongSource).paragraphDraft).toBeUndefined();
 for(const altered of [
  {...selection,text:"Another question?"},
  {...selection,bounds:{...bounds,x:40}},
  {...selection,styles:[{...selection.styles[0],fontName:"Times-Roman"}]},
 ]){
  inspect.mockResolvedValueOnce(altered);
  await expect(resumeParagraphDraft(workspace,draft)).rejects.toThrow(/original page/);
 }
 expect(snapshotWorkspace(workspace,positions,draft).paragraphDraft).toBe(draft);
 await expect(resumeParagraphDraft(workspace,{...draft,bounds:{...bounds,width:400}})).rejects.toThrow(/original page/);
 expect(inspect).toHaveBeenCalledTimes(3);
 expect(preview).not.toHaveBeenCalled();
});

it("keeps legacy checkpoints draft-free and excludes style overrides",()=>{
 const {workspace,positions,adapter,editor}=fixture();
 const snapshot=snapshotWorkspace(workspace,positions);
 expect(snapshot.paragraphDraft).toBeUndefined();
 expect(restoreWorkspace(snapshot,adapter).workspace.tabs[0].history.past).toEqual([]);
 const formatted=editStyledEditor(editor,{type:"format",patch:{color:"#123456"}});
 expect(captureParagraphDraft(formatted,true)).toBeNull();
});

it("restores edited runs against both freshly checked source styles for a new preview",async()=>{
 const {workspace,positions,adapter,draft,editor,inspect,preview}=fixture(mixedSelection);
 const edited=editStyledEditor(editor,{type:"replace",start:draft.text.length-1,end:draft.text.length-1,text:" again"});
 const saved={...draft,...captureParagraphDraft(edited,true)!};
 const snapshot=JSON.parse(JSON.stringify(snapshotWorkspace(workspace,positions,saved)));
 const restored=restoreWorkspace(snapshot,adapter);
 const request=await resumeParagraphDraft(restored.workspace,snapshot.paragraphDraft);
 const runs=[{text:"Which internal layer? ",styleId:0},{text:"Look closer again.",styleId:1}];
 expect(snapshot.paragraphDraft.mixedRuns).toEqual(runs);
 expect(inspect).toHaveBeenCalledWith(draft.sourceId,0,[1,2]);
 expect(styledEditorRequest(request.initialDraft.editor)).toEqual(styledEditorRequest(edited));
 expect(styledEditorRequest(request.initialDraft.editor)).not.toHaveProperty("styleChanges");
 expect(request.initialDraft.editor).toMatchObject({past:[],future:[],present:{typingStyleId:null}});
 expect(preview).not.toHaveBeenCalled();
});

it("refuses stale attribution and incomplete or malformed mixed run data",async()=>{
 const {workspace,draft,inspect,preview}=fixture(mixedSelection);
 const runs=draft.mixedRuns!;
 for(const mixedRuns of [
  undefined,[],[runs[0]],[{...runs[0],styleId:2},runs[1]],
  [runs[0],{...runs[1],text:"Different text"}],[{...runs[0],fontId:"a".repeat(64)},runs[1]],
  [{text:"Which internal layer? e",styleId:0},{text:"\u0301",styleId:1}],
 ]){
  const text=mixedRuns?.[1]?.text==="\u0301"?"Which internal layer? e\u0301":draft.text;
  await expect(resumeParagraphDraft(workspace,{...draft,text,mixedRuns})).rejects.toThrow(/original page/);
 }
 for(const checked of [
  {...mixedSelection,runs:mixedSelection.runs.map(run=>({...run,styleId:1-run.styleId}))},
  {...mixedSelection,styles:[mixedSelection.styles[0],{...mixedSelection.styles[1],objectIndices:[1]}]},
  {...mixedSelection,styles:[mixedSelection.styles[0],{...mixedSelection.styles[1],color:"#445566"}]},
 ]){
  inspect.mockResolvedValueOnce(checked);
  await expect(resumeParagraphDraft(workspace,draft)).rejects.toThrow(/original page/);
 }
 expect(preview).not.toHaveBeenCalled();
});

it("excludes mixed overrides, missing styles and ambiguous source ownership from checkpoints",()=>{
 const {editor,draft}=fixture(mixedSelection);
 const override=editStyledEditor(editor,{type:"format",patch:{fontId:"a".repeat(64)}});
 const singleStyle=editStyledEditor(editor,{type:"replace",start:0,end:draft.text.length,text:"One style"});
 const ambiguous=fixture({...mixedSelection,styles:[mixedSelection.styles[0],{...mixedSelection.styles[1],objectIndices:[1,2]}]}).editor;
 for(const refused of [override,singleStyle,ambiguous])expect(captureParagraphDraft(refused,true)).toBeNull();
});

it("recovers the exact substitute ranges from a verified font without preparing a preview",async()=>{
 const {workspace,draft,editor,inspect,preview}=fixture();
 const digest="a".repeat(64);
 const font={id:digest,name:"DejaVu Serif",weight:400,italic:false,coverage:[[32,255] as [number,number]]};
 const edited=editStyledEditor(editor,{type:"format",patch:{fontId:digest},ranges:[{start:0,end:2},{start:5,end:6}]});
 expect(captureParagraphDraft(edited,true)).toBeNull();
 const content=captureParagraphDraft(edited,true,new Map([[digest,font]]));
 expect(content?.substituteFont).toEqual({digest,ranges:[[0,2],[5,6]]});
 const saved={...draft,...content!};
 const resolve=vi.fn(async()=>font);
 const request=await resumeParagraphDraft(workspace,saved,resolve);
 expect(resolve).toHaveBeenCalledWith(digest);
 expect(request.initialDraft.font).toBe(font);
 expect(styledEditorRequest(request.initialDraft.editor)).toEqual(styledEditorRequest(edited));
 expect(request.initialDraft.editor.past).toEqual([]);
 expect(preview).not.toHaveBeenCalled();

 await expect(resumeParagraphDraft(workspace,saved,async()=>({...font,id:"b".repeat(64)}))).rejects.toThrow(/exact substitute font/);
 await expect(resumeParagraphDraft(workspace,saved)).rejects.toThrow(/exact substitute font/);
 resolve.mockClear();
 await expect(resumeParagraphDraft(workspace,{...saved,substituteFont:{digest,ranges:[[0,2],[1,6]]}},resolve)).rejects.toThrow(/original page/);
 inspect.mockResolvedValueOnce({...selection,bounds:{...bounds,x:40}});
 await expect(resumeParagraphDraft(workspace,saved,resolve)).rejects.toThrow(/original page/);
 expect(resolve).not.toHaveBeenCalled();
 expect(snapshotWorkspace(workspace,new Map(),saved).paragraphDraft?.text).toBe(draft.text);
});

it("keeps the original text copyable after a font-only edit with an unavailable substitute",async()=>{
 const {workspace,draft,preview}=fixture();
 const digest="c".repeat(64);
 const font={id:digest,name:"Imported font",weight:400,italic:false,coverage:[]};
 const edited=editStyledEditor(createStyledEditor(selection),{type:"format",patch:{fontId:digest},ranges:[{start:0,end:5}]});
 const content=captureParagraphDraft(edited,false,new Map([[digest,font]]));
 expect(content).toMatchObject({text:selection.text,substituteFont:{digest,ranges:[[0,5]]}});
 const saved={...draft,...content!};
 const resolve=vi.fn(async()=>{throw new Error("The exact substitute font is unavailable or has changed.");});
 await expect(resumeParagraphDraft(workspace,saved,resolve)).rejects.toThrow(/exact substitute font/);
 expect(resolve).toHaveBeenCalledWith(digest);
 expect(snapshotWorkspace(workspace,new Map(),saved).paragraphDraft).toBe(saved);
 expect(preview).not.toHaveBeenCalled();
});
