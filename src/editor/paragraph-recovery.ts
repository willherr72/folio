import type {PreparedParagraphDraft} from "./paragraph-draft";
import {isBoundedParagraphText} from "./paragraph-draft";
import {paragraphReadAdapter, supportsOccurrenceParagraph} from "./paragraph-transaction";
import {MAX_PARAGRAPH_PIECES, validParagraphBounds} from "./paragraph-preview";
import {pageAllows} from "./protection";
import {createStyledEditor, editStyledEditor, restoreSourceStyledRuns, type StyledEditorState} from "./styled-paragraph-editor";
import {MAX_PARAGRAPH_TEXT_BYTES, styledText, type StyledRun} from "./styled-paragraph";
import type {AnnotationRect, ParagraphAlignment, StyledParagraphSelection} from "./types";
import type {Workspace} from "./workspace";

export interface ParagraphDraftContent {
 objectIndices:number[];
 checkedSelection:string;
 text:string;
 mixedRuns?:StyledRun[];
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

function hasTwoProvenSourceStyles(selection:Readonly<StyledParagraphSelection>):boolean {
 const {styles,runs,objectIndices}=selection;
 if(styles.length!==2||styles.some((style,id)=>style.styleId!==id||style.backgroundColor!=null
  ||!style.objectIndices.length||!runs.some(run=>run.styleId===id&&run.text)))return false;
 const owned=styles.flatMap(style=>style.objectIndices);
 return owned.length===objectIndices.length&&new Set(owned).size===owned.length
  &&objectIndices.every(index=>owned.includes(index));
}

function validMixedRuns(value:unknown,text:string):value is StyledRun[] {
 if(!Array.isArray(value)||value.length<2||value.length>MAX_PARAGRAPH_TEXT_BYTES)return false;
 let offset=0;
 for(const [index,run] of value.entries()){
  if(!run||Object.keys(run).length!==2||!Object.hasOwn(run,"text")||!Object.hasOwn(run,"styleId")
   ||typeof run.text!=="string"||!run.text.length
   ||(run.styleId!==0&&run.styleId!==1)||run.styleId===value[index-1]?.styleId
   ||!text.startsWith(run.text,offset))return false;
  offset+=run.text.length;
 }
 return offset===text.length;
}

export function captureParagraphDraft(editor:StyledEditorState,automaticFit:boolean):ParagraphDraftContent|null {
 const {original,present}=editor;
 const text=styledText(present.draft);
 const mixed=original.styles.length!==1;
 const sourceIds=new Map(present.styles.map(style=>[style.id,style.sourceStyleId]));
 if(original.objectIndices.length>MAX_PARAGRAPH_PIECES
  ||(mixed&&!hasTwoProvenSourceStyles(original))
  ||present.styles.length!==original.styles.length
  ||present.styles.some(style=>!original.styles[style.sourceStyleId]||Object.keys(style).length!==2)
  ||JSON.stringify(point(present.baselineAnchor))!==JSON.stringify(point(original.baselineAnchor))
  ||!isBoundedParagraphText(text)||text===original.text)return null;
 const checked=checkedSelection(original);
 if(utf8.encode(checked).length>16*1024)return null;
 const mixedRuns=mixed?present.draft.runs.map(run=>({text:run.text,styleId:sourceIds.get(run.styleId)!})):undefined;
 if(mixedRuns&&!validMixedRuns(mixedRuns,text))return null;
 return {
  objectIndices:[...original.objectIndices],checkedSelection:checked,text,bounds:{...present.bounds},
  ...(mixedRuns?{mixedRuns}:{}),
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
  ||!["left","center","right","justify"].includes(draft.alignment)
  ||!Number.isFinite(draft.lineSpacing)||draft.lineSpacing<0.6||draft.lineSpacing>3
  ||!isBoundedParagraphText(draft.text)||typeof draft.automaticFit!=="boolean"||typeof draft.needsFit!=="boolean")throw refused();
 const adapter=paragraphReadAdapter(tab.adapter,{document,page,isSourceRetained:id=>tab.sourceIds.includes(id)},"styled");
 const [checked,listed]=await Promise.all([
  adapter.inspectStyledParagraph!(page.sourceId,page.pageIndex,[...draft.objectIndices]),
  adapter.listTextRuns!(page.sourceId,page.pageIndex),
 ]);
 const anchor=listed.runs.find(run=>run.objectIndex===draft.objectIndices[0]&&!run.objectPath);
 if(!anchor||checked.text===draft.text
  ||JSON.stringify(checked.objectIndices)!==JSON.stringify(draft.objectIndices)
  ||checkedSelection(checked)!==draft.checkedSelection)throw refused();
 let editor:StyledEditorState;
 try{
  editor=createStyledEditor(checked);
  if(draft.mixedRuns===undefined){
   if(checked.styles.length!==1)throw refused();
   editor=editStyledEditor(editor,{type:"replace",start:0,end:checked.text.length,text:draft.text});
  }else{
   if(!hasTwoProvenSourceStyles(checked)||!validMixedRuns(draft.mixedRuns,draft.text))throw refused();
   editor=restoreSourceStyledRuns(editor,draft.mixedRuns);
  }
  if(styledText(editor.present.draft)!==draft.text)throw refused();
  editor=editStyledEditor(editor,{type:"area",bounds:draft.bounds,intent:"resize"});
  editor=editStyledEditor(editor,{type:"paragraph",alignment:draft.alignment,lineSpacing:draft.lineSpacing});
 }catch{throw refused();}
 editor=Object.freeze({...editor,present:Object.freeze({...editor.present,needsFit:draft.needsFit}),past:[],future:[]});
 const initialDraft:PreparedParagraphDraft={kind:"styled",editor,font:null,automaticFit:draft.automaticFit};
 return {tabId:tab.id,document,page,run:anchor,adapter:tab.adapter,initialDraft};
}
