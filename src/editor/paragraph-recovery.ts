import type {PreparedParagraphDraft} from "./paragraph-draft";
import {isBoundedParagraphText} from "./paragraph-draft";
import {paragraphReadAdapter, supportsOccurrenceParagraph} from "./paragraph-transaction";
import {MAX_PARAGRAPH_PIECES, validParagraphBounds} from "./paragraph-preview";
import {pageAllows} from "./protection";
import {createStyledEditor, editStyledEditor, type StyledEditorState} from "./styled-paragraph-editor";
import {styledText} from "./styled-paragraph";
import type {AnnotationRect, ParagraphAlignment, StyledParagraphSelection} from "./types";
import type {Workspace} from "./workspace";

export interface ParagraphDraftContent {
 objectIndices:number[];
 checkedSelection:string;
 text:string;
 bounds:AnnotationRect;
 alignment:ParagraphAlignment;
 lineSpacing:number;
 automaticFit:boolean;
 needsFit:boolean;
}

export interface RecoveryParagraphDraft extends ParagraphDraftContent {
 tabId:string;
 pageId:string;
 sourceId:string;
 pageIndex:number;
}

const utf8=new TextEncoder();
const point=(value:{x:number;y:number}|null|undefined)=>value?[value.x,value.y]:null;
const rect=({x,y,width,height}:AnnotationRect)=>[x,y,width,height];

// Keep a deterministic comparison of the native inspection. Never use these
// recorded values to build an editor or authorize a preview.
function checkedSelection(value:Readonly<StyledParagraphSelection>):string {
 return JSON.stringify([
  value.objectIndices,value.text,value.runs.map(run=>[run.text,run.styleId]),
  value.styles.map(style=>[style.styleId,style.objectIndices,style.fontName,style.fontDisplayName,
   style.fontSize,style.color,style.isEmbedded,style.backgroundColor??null]),
  rect(value.bounds),point(value.baselineAnchor),value.alignment,value.lineSpacing,
 ]);
}

export function captureParagraphDraft(editor:StyledEditorState,automaticFit:boolean):ParagraphDraftContent|null {
 const {original,present}=editor;
 const text=styledText(present.draft);
 if(original.objectIndices.length>MAX_PARAGRAPH_PIECES||original.styles.length!==1
  ||present.styles.length!==1||present.styles[0].sourceStyleId!==0||Object.keys(present.styles[0]).length!==2
  ||JSON.stringify(point(present.baselineAnchor))!==JSON.stringify(point(original.baselineAnchor))
  ||!isBoundedParagraphText(text)||text===original.text)return null;
 const checked=checkedSelection(original);
 if(utf8.encode(checked).length>16*1024)return null;
 return {
  objectIndices:[...original.objectIndices],checkedSelection:checked,text,bounds:{...present.bounds},
  alignment:present.alignment,lineSpacing:present.lineSpacing,automaticFit,needsFit:present.needsFit,
 };
}

export function paragraphDraftOwner(workspace:Workspace,draft:RecoveryParagraphDraft) {
 const tab=workspace.tabs.find(tab=>tab.id===draft.tabId&&tab.adapter.kind==="native");
 const document=tab?.history.present;
 const page=document?.pages.find(page=>page.id===draft.pageId&&page.sourceId===draft.sourceId&&page.pageIndex===draft.pageIndex);
 return tab&&document&&page?{tab,document,page}:undefined;
}

const refused=()=>new Error("The recovered paragraph no longer matches an editable selection on its original page.");

export async function resumeParagraphDraft(workspace:Workspace,draft:RecoveryParagraphDraft) {
 const owner=paragraphDraftOwner(workspace,draft);
 if(!owner||workspace.activeId!==draft.tabId||!pageAllows(owner.page,"editContent")
  ||!supportsOccurrenceParagraph(owner.tab.adapter,"styled"))throw refused();
 const {tab,document,page}=owner;
 if(!Array.isArray(draft.objectIndices)||!draft.objectIndices.length||draft.objectIndices.length>MAX_PARAGRAPH_PIECES
  ||draft.objectIndices.some((index,i,indices)=>!Number.isSafeInteger(index)||index<0||(i>0&&index<=indices[i-1]))
  ||!draft.bounds||!validParagraphBounds(draft.bounds,page.width,page.height,page.crop)
  ||!isBoundedParagraphText(draft.text)||typeof draft.automaticFit!=="boolean"||typeof draft.needsFit!=="boolean")throw refused();
 const adapter=paragraphReadAdapter(tab.adapter,{document,page,isSourceRetained:id=>tab.sourceIds.includes(id)},"styled");
 const [checked,listed]=await Promise.all([
  adapter.inspectStyledParagraph!(page.sourceId,page.pageIndex,[...draft.objectIndices]),
  adapter.listTextRuns!(page.sourceId,page.pageIndex),
 ]);
 const anchor=listed.runs.find(run=>run.objectIndex===draft.objectIndices[0]&&!run.objectPath);
 if(!anchor||checked.styles.length!==1||checked.text===draft.text
  ||JSON.stringify(checked.objectIndices)!==JSON.stringify(draft.objectIndices)
  ||checkedSelection(checked)!==draft.checkedSelection)throw refused();
 let editor=createStyledEditor(checked);
 editor=editStyledEditor(editor,{type:"replace",start:0,end:checked.text.length,text:draft.text});
 if(styledText(editor.present.draft)!==draft.text)throw refused();
 editor=editStyledEditor(editor,{type:"area",bounds:draft.bounds,intent:"resize"});
 editor=editStyledEditor(editor,{type:"paragraph",alignment:draft.alignment,lineSpacing:draft.lineSpacing});
 editor=Object.freeze({...editor,present:Object.freeze({...editor.present,needsFit:draft.needsFit}),past:[],future:[]});
 const initialDraft:PreparedParagraphDraft={kind:"styled",editor,font:null,automaticFit:draft.automaticFit};
 return {tabId:tab.id,document,page,run:anchor,adapter:tab.adapter,initialDraft};
}
