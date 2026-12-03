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

function fixture(){
 const inspect=vi.fn(async()=>selection),preview=vi.fn();
 const adapter={...nativeAdapter,inspectOccurrenceStyledParagraph:inspect,listOccurrenceTextRuns:vi.fn(async()=>({runs:[run]})),previewStyledParagraphOccurrence:preview};
 const tab=createSession({id:"restored-source",name:"Quiz.pdf",pages:[{width:300,height:400}]},adapter,110);
 const page=tab.history.present.pages[0];
 const workspace=addSession(emptyWorkspace(),tab),positions=new Map();
 const editor=editStyledEditor(createStyledEditor(selection),{type:"replace",start:6,end:6,text:"internal "});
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

it("keeps legacy checkpoints draft-free and excludes style edits from the first draft format",()=>{
 const {workspace,positions,adapter,editor}=fixture();
 const snapshot=snapshotWorkspace(workspace,positions);
 expect(snapshot.paragraphDraft).toBeUndefined();
 expect(restoreWorkspace(snapshot,adapter).workspace.tabs[0].history.past).toEqual([]);
 const formatted=editStyledEditor(editor,{type:"format",patch:{color:"#123456"}});
 expect(captureParagraphDraft(formatted,true)).toBeNull();
});
