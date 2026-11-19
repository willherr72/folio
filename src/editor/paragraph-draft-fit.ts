/** Native-measured geometry for a transferred, still-uncommitted draft. */
import type {FolioAdapter} from "./adapter";
import type {AnnotationRect} from "./types";
import {validParagraphBounds} from "./paragraph-preview";
import {editStyledEditor,styledEditorRequest,type StyledEditorSnapshot,type StyledEditorState} from "./styled-paragraph-editor";

export interface ParagraphDraftFitContext {
 readonly width:number;readonly height:number;readonly crop?:Readonly<AnnotationRect>;
 readonly isCurrent?:()=>boolean;
}
export interface ParagraphDraftFitFeedback {
 readonly kind:"fitted"|"unchanged"|"unavailable";readonly message:string;
}
export interface FittedParagraphDraft {readonly editor:StyledEditorState;readonly fitFeedback?:ParagraphDraftFitFeedback}

export function ownParagraphFitContext(context:ParagraphDraftFitContext):ParagraphDraftFitContext {
 return Object.freeze({...context,...(context.crop?{crop:Object.freeze({...context.crop})}:{})});
}
export function checkedParagraphFitBounds(result:AnnotationRect,context:ParagraphDraftFitContext):AnnotationRect {
 const bounds={x:result?.x,y:result?.y,width:result?.width,height:result?.height};
 const crop=context.crop;
 if(!validParagraphBounds(bounds,context.width,context.height)
  ||(crop&&(!validParagraphBounds(crop,context.width,context.height)||bounds.x<crop.x||bounds.y<crop.y
   ||bounds.x+bounds.width>crop.x+crop.width||bounds.y+bounds.height>crop.y+crop.height))){
  throw new Error("The fitted area would extend outside the visible page.");
 }
 return bounds;
}
/** A native proposal is part of the current edit, not an extra history step. */
export function applyAutomaticParagraphFit(editor:StyledEditorState,bounds:AnnotationRect):StyledEditorState {
 const fitted=editStyledEditor(editor,{type:"area",bounds,intent:"fit"});
 const geometryChanged=fitted!==editor;
 const settle=(entry:StyledEditorSnapshot)=>geometryChanged||entry.needsFit
  ?Object.freeze({...entry,bounds:geometryChanged?fitted.present.bounds:entry.bounds,needsFit:false})
  :entry;
 // Caret-only formatting creates a history step without changing the PDF
 // request. Keep fitted geometry and fit status on both sides of that step.
 const request=JSON.stringify(styledEditorRequest(editor));
 const sameRequest=(present:StyledEditorSnapshot)=>JSON.stringify(styledEditorRequest({...editor,present}))===request;
 let start=editor.past.length,end=0;
 while(start>0&&sameRequest(editor.past[start-1]))start--;
 while(end<editor.future.length&&sameRequest(editor.future[end]))end++;
 const past=start<editor.past.length?editor.past.map((entry,index)=>index>=start?settle(entry):entry):editor.past;
 const future=end>0?editor.future.map((entry,index)=>index<end?settle(entry):entry):editor.future;
 const present=settle(editor.present);
 if(present===editor.present&&past.every((entry,index)=>entry===editor.past[index])
  &&future.every((entry,index)=>entry===editor.future[index]))return editor;
 return Object.freeze({...editor,present,past:Object.freeze(past),future:Object.freeze(future)});
}
export function fitTransferredParagraphDraft(adapter:FolioAdapter,sourceId:string,pageIndex:number,editor:StyledEditorState,context:ParagraphDraftFitContext):Promise<FittedParagraphDraft> {
 return fitAutomaticParagraphDraft(adapter,sourceId,pageIndex,editor,context,"transferred");
}
export function fitEditedParagraphDraft(adapter:FolioAdapter,sourceId:string,pageIndex:number,editor:StyledEditorState,context:ParagraphDraftFitContext):Promise<FittedParagraphDraft> {
 return fitAutomaticParagraphDraft(adapter,sourceId,pageIndex,editor,context,"edited");
}
async function fitAutomaticParagraphDraft(adapter:FolioAdapter,sourceId:string,pageIndex:number,editor:StyledEditorState,context:ParagraphDraftFitContext,kind:"transferred"|"edited"):Promise<FittedParagraphDraft> {
 const fit=adapter.fitOccurrenceStyledParagraph??adapter.fitStyledParagraph;
 if(!fit||!editor.past.length||context.isCurrent?.()===false)return Object.freeze({editor});
 const owned=ownParagraphFitContext(context);
 try{
  if(![owned.width,owned.height].every(value=>Number.isFinite(value)&&value>0)
   ||(owned.crop&&!validParagraphBounds(owned.crop,owned.width,owned.height)))throw new Error("The visible page geometry could not be verified.");
  const request=styledEditorRequest(editor);
  const result=await (owned.crop?fit(sourceId,pageIndex,request,owned.crop):fit(sourceId,pageIndex,request));
  if(owned.isCurrent?.()===false)return Object.freeze({editor});
  const bounds=checkedParagraphFitBounds(result,owned);
  const next=applyAutomaticParagraphFit(editor,bounds);
  const changed=next.present.bounds!==editor.present.bounds;
  return Object.freeze({editor:next,fitFeedback:Object.freeze({kind:changed?"fitted":"unchanged",
   message:kind==="transferred"?(changed?"Area fitted to the transferred text. Preview before applying.":"The existing area fits the transferred text. Preview before applying.")
    :(changed?"Area fitted to the edited text. Preview the paragraph before applying.":"The current area fits the edited text.")})});
 }catch(error){
  if(owned.isCurrent?.()===false)return Object.freeze({editor});
  const detail=error instanceof Error?error.message:typeof error==="string"?error:"Automatic paragraph fitting is unavailable.";
  return Object.freeze({editor,fitFeedback:Object.freeze({kind:"unavailable",message:`${detail} Your ${kind} text is preserved; adjust the text, font, or area, then use Fit area to text.`})});
 }
}
