import {PreciseNumberInput} from "./PreciseNumberInput";
import {ParagraphWorkspace,useParagraphCanvasPreview} from "./ParagraphWorkspace";
import {usePreviewCommitShortcuts} from "./usePreviewCommitShortcuts";
import {paragraphRasterWidth,type ParagraphCanvasPresentation} from "../editor/paragraph-canvas";
import {paragraphReadAdapter,previewStyledParagraph,type ParagraphOccurrence,type ParagraphPreview} from "../editor/paragraph-transaction";
import {useEffect,useLayoutEffect,useMemo,useId,useRef,useState} from "react";
import type {FolioAdapter} from "../editor/adapter";
import {applyAutomaticParagraphFit,checkedParagraphFitBounds,fitEditedParagraphDraft} from "../editor/paragraph-draft-fit";
import {isParagraphFitUnavailable,isParagraphFrameRefusal,isTextEditFontRefusal,rebaseStyledParagraphDraft,textEditRefusedCharacter,type PreparedParagraphDraft} from "../editor/paragraph-draft";
import type {AnnotationRect,DocumentInfo,PageContentReplacement,EditableTextRun,Overlay,ParagraphAlignment,StyledParagraphSelection} from "../editor/types";
import {createStyledEditor,editStyledEditor,redoStyledEditor,styledEditorFontIds,styledEditorRequest,undoStyledEditor,type StyledEditorState,type StyledEditorTransaction} from "../editor/styled-paragraph-editor";
import {captureParagraphDraft,type ParagraphDraftContent} from "../editor/paragraph-recovery";
import {matchingStyledGraphemes,snapStyledCaret,styledRangeStyle,styledText} from "../editor/styled-paragraph";
import {customTextProblem,holdCustomFont,type FontInfo} from "../editor/custom-fonts";
import {MAX_PARAGRAPH_PIECES,NO_PARAGRAPH_OVERLAYS,paragraphFitSeed,renderParagraphPage,validParagraphBounds} from "../editor/paragraph-preview";
import {Modal} from "./Modal";
import {ParagraphPagePreview} from "./ParagraphPagePreview";
import {ParagraphTextEditor} from "./ParagraphTextEditor";
import {FontPicker} from "./FontPicker";
import "./existing-text.css";

interface Props {
 initialDraft?:PreparedParagraphDraft;
 previewOnOpen?:boolean;
 onRecoveryDraft?(draft:ParagraphDraftContent|null):void;
 canvas?:ParagraphCanvasPresentation;
 occurrence?:ParagraphOccurrence;
 adapter:FolioAdapter;sourceId:string;pageIndex:number;pageWidth:number;pageHeight:number;
 overlays?:Overlay[];crop?:AnnotationRect;anchor:EditableTextRun;
 /** True transfers ownership of the preview document to the workspace. */
 onApply(document:DocumentInfo,replacement?:PageContentReplacement,editedObjectIndices?:readonly number[]):boolean;onCancel():void;onBackToReplacement?():void;
 onApplyAndContinue?(document:DocumentInfo,replacement?:PageContentReplacement,editedObjectIndices?:readonly number[]):boolean;
 onReviewRemoval?(indices:readonly number[],runs:readonly EditableTextRun[]):void;
 onAppliedMove?(sourceId:string,bounds:AnnotationRect):void;
 removalOpen?:boolean;
}
type Candidate=ParagraphPreview&{url:string;objectIndices:readonly number[];bounds:AnnotationRect};
type PreviewFit={bounds:AnnotationRect;mode:"automatic"|"explicit";notice?:string};
const message=(error:unknown)=>error instanceof Error?error.message:String(error);
const revoke=(url:string)=>{if(url.startsWith("blob:"))URL.revokeObjectURL(url);};
const release=(value:Candidate|null)=>{if(value){revoke(value.url);void value.release();}};
const graphemes=new Intl.Segmenter(undefined,{granularity:"grapheme"});

/** Local numeric drafts allow clearing a field without committing NaN to history. */
function NumberField({label,value,min,max,onChange,onValidity,resetKey,resetSignal=0,disabled=false}: {
 label:string;value:number|null;min:number;max?:number;onChange(value:number):void;
 onValidity(valid:boolean):void;resetKey:unknown;resetSignal?:number;disabled?:boolean;
}) {
 const [draft,setDraft]=useState(value===null?"":String(value));
 const validity=useRef(onValidity);validity.current=onValidity;
 useEffect(()=>{setDraft(value===null?"":String(value));validity.current(true);},[value,resetKey,resetSignal]);
 return <label>{label}<PreciseNumberInput min={min} max={max} step="any" disabled={disabled} value={draft} placeholder={value===null?"Mixed":undefined} onChange={event=>{
  const text=event.target.value;setDraft(text);const next=Number(text),valid=text.trim()!==""&&Number.isFinite(next)&&next>=min&&(max===undefined||next<=max);
  onValidity(valid);if(valid)onChange(next);
 }}/></label>;
}

export function StyledParagraphDialog({adapter:baseAdapter,occurrence,canvas,sourceId,pageIndex,pageWidth,pageHeight,crop,overlays=NO_PARAGRAPH_OVERLAYS,anchor,initialDraft,previewOnOpen,onRecoveryDraft,onApply,onCancel,onBackToReplacement,onApplyAndContinue,onReviewRemoval,removalOpen,onAppliedMove}:Props) {
 const flight=useRef(false),[nativeBusy,setNativeBusy]=useState(false);
 const adapter=useMemo(()=>paragraphReadAdapter(baseAdapter,occurrence,"styled"),[baseAdapter,occurrence]);
 const fitHelpId=useId();
 const frameErrorId=useId();
 const fontRecoveryHintId=useId();
 const selectionDecisionId=useId();
 const [runs,setRuns]=useState<EditableTextRun[]>([]),[selected,setSelected]=useState([anchor.objectIndex]);
 const [editor,setEditor]=useState<StyledEditorState|null>(null),[loading,setLoading]=useState(true),[adjusting,setAdjusting]=useState(false);
 const [unreconciledSelection,setUnreconciledSelection]=useState<StyledEditorState|null>(null);
 const [operationWorking,setWorking]=useState(false),[dragging,setDragging]=useState(false),[error,setError]=useState<string|null>(null);
 const [suggestionFailed,setSuggestionFailed]=useState(false);
 const [piecesError,setPiecesError]=useState<string|null>(null),[findingPieces,setFindingPieces]=useState(false);
 const piecesRetry=useRef<object|null>(null);
 const [fitNotice,setFitNotice]=useState<string|null>(null);
 const [fitRecovery,setFitRecovery]=useState<string|null>(null);
 const [provisionalInput,setProvisionalInput]=useState(false);
 const [automaticFit,setAutomaticFit]=useState(true),automaticFitEnabled=useRef(true);
 const [preview,setPreview]=useState<Candidate|null>(null),[picker,setPicker]=useState<{token:number;state:StyledEditorState;previewAfterChoice:boolean;matchingGraphemes?:boolean;recoveryRanges?:readonly {start:number;end:number}[];previewSourceMatch?:boolean}|null>(null);
 const [invalid,setInvalid]=useState<ReadonlySet<string>>(new Set());
 const [positionReset,setPositionReset]=useState(0);
 const [areaReset,setAreaReset]=useState(0);
 const [fontSizeReset,setFontSizeReset]=useState(0);
 const current=useRef(editor),candidate=useRef<Candidate|null>(null),generation=useRef(0),alive=useRef(false),pending=useRef(false);
 const pendingFitPreview=useRef<{candidate:Candidate;fit:PreviewFit}|null>(null);
 const transferredFit=useRef<PreviewFit|null>(null);
 const leases=useRef(new Map<string,()=>Promise<void>>()),fonts=useRef(new Map<string,FontInfo>());
 const inputContainer=useRef<HTMLDivElement>(null),pieceGroup=useRef<HTMLFieldSetElement>(null),positionFields=useRef<HTMLDivElement>(null);
 const checkSelectionButton=useRef<HTMLButtonElement>(null),keepDraftButton=useRef<HTMLButtonElement>(null);
 const working=operationWorking||nativeBusy;
 const choosing=!editor||adjusting;
 useLayoutEffect(()=>{
  const button=keepDraftButton.current;
  if(!unreconciledSelection||!button)return;
  const {activeElement,body}=button.ownerDocument;
  // Checking temporarily disables its button. Move focus to the safe choice
  // if focus stayed there or fell back to the document during the check.
  if(activeElement===checkSelectionButton.current||activeElement===body)button.focus({preventScroll:true});
 },[unreconciledSelection]);
 const syncFonts=(next:StyledEditorState|null)=>{
  const needed=next?styledEditorFontIds(next):new Set<string>();
  for(const id of needed)if(!leases.current.has(id))leases.current.set(id,holdCustomFont(id));
  for(const [id,done] of leases.current)if(!needed.has(id)){leases.current.delete(id);void done();fonts.current.delete(id);}
 };
 const store=(next:StyledEditorState|null)=>{syncFonts(next);current.current=next;setEditor(next);};
 const stop=()=>{generation.current++;pending.current=false;setWorking(false);setError(null);setFitNotice(null);setFitRecovery(null);setUnreconciledSelection(null);};
 const invalidate=(keepTransferredFit=false)=>{
  stop();const owned=candidate.current;candidate.current=null;pendingFitPreview.current=null;
  if(!keepTransferredFit)transferredFit.current=null;
  setPreview(null);release(owned);
 };
 const change=(next:StyledEditorState,reason:"edit"|"other"="other")=>{
  const previous=current.current;if(next===previous)return;
  // Merely moving the selection changes controls, but not the PDF candidate.
  // Keyboard history comes through the text input too. Reused snapshots must
  // retain their recorded geometry, just like the explicit Undo/Redo buttons.
  const history=!!previous&&(previous.past.includes(next.present)||previous.future.includes(next.present));
  if(!previous||JSON.stringify(styledEditorRequest(next))!==JSON.stringify(styledEditorRequest(previous))){
   invalidate();canvasPreview.queueDraft();
   const needsFit=reason==="edit";
   if(!history&&next.present.needsFit!==needsFit)next=Object.freeze({...next,present:Object.freeze({...next.present,needsFit})});
  }else if(history){
   if(pendingFitPreview.current)invalidate();
   else if(pending.current)stop();
  }
  store(next);
 };
 const transact=(transaction:StyledEditorTransaction)=>{if(!current.current)return;try{change(editStyledEditor(current.current,transaction),transaction.type==="format"||transaction.type==="paragraph"?"edit":"other");}catch(error){setError(message(error));}};
 const installEditor=(next:StyledEditorState)=>{
  canvasPreview.consume();
  setProvisionalInput(false);invalidate();store(next);setSelected([...next.original.objectIndices]);setInvalid(new Set());setAdjusting(false);setPicker(null);setSuggestionFailed(false);
 };
 const install=(selection:StyledParagraphSelection)=>installEditor(createStyledEditor(selection));
 const notePendingInput=(active:boolean)=>{
  if(!alive.current)return;
  setProvisionalInput(active);
  // Cancel pending fit work before it can change the composing editor. An
  // already checked preview remains usable if the input leaves the draft intact.
  if(active&&(pending.current||pendingFitPreview.current))invalidate();
 };
 const focusText=()=>requestAnimationFrame(()=>inputContainer.current?.querySelector<HTMLElement>('[role="textbox"]')?.focus());
 const listPieces=async()=>adapter.listTextRuns!(sourceId,pageIndex);
 const suggestParagraph=async()=>adapter.suggestStyledParagraph!(sourceId,pageIndex,anchor.objectIndex,anchor.text);
 useEffect(()=>{
  alive.current=true;let active=true;const token=++generation.current;
  pending.current=false;setProvisionalInput(false);automaticFitEnabled.current=true;setAutomaticFit(true);setWorking(false);setLoading(true);setRuns([]);setSelected([anchor.objectIndex]);store(null);setAdjusting(false);setPreview(null);setError(null);setFitNotice(null);setFitRecovery(null);setPicker(null);setInvalid(new Set());
  setPiecesError(null);setFindingPieces(false);setSuggestionFailed(false);setUnreconciledSelection(null);
  const prepared=initialDraft?.kind==="styled"?initialDraft:null;
  void Promise.allSettled([listPieces(),prepared?Promise.resolve(prepared.editor.original as StyledParagraphSelection):suggestParagraph()]).then(([listed,suggested])=>{
   if(!active||token!==generation.current)return;
   if(listed.status==="fulfilled")setRuns(listed.value.runs);else setPiecesError(message(listed.reason));
   if(suggested.status==="fulfilled"){
    try{
     if(prepared){
      canvasPreview.consume();
      if(prepared.font)fonts.current.set(prepared.font.id,prepared.font);
      const beforeFit=previewOnOpen?prepared.beforeFit:undefined;
      if(beforeFit)transferredFit.current={bounds:prepared.editor.present.bounds,mode:"automatic",notice:"Area fitted to the transferred text."};
      if(prepared.automaticFit!==undefined){automaticFitEnabled.current=prepared.automaticFit;setAutomaticFit(prepared.automaticFit);}
      store(beforeFit??prepared.editor);setSelected([...prepared.editor.original.objectIndices]);
      if(!beforeFit&&prepared.fitFeedback)setFitNotice(prepared.fitFeedback.message);
      if(previewOnOpen)canvasPreview.queue();
     }else install(suggested.value);
    }catch(error){setError(message(error));}
   }else{setSuggestionFailed(true);setError(message(suggested.reason));}
   setLoading(false);
  });
  return ()=>{active=false;alive.current=false;generation.current++;pending.current=false;piecesRetry.current=null;const owned=candidate.current;candidate.current=null;pendingFitPreview.current=null;transferredFit.current=null;release(owned);syncFonts(null);current.current=null;};
 },[adapter,sourceId,pageIndex,pageWidth,pageHeight,anchor.objectIndex,anchor.text,initialDraft,previewOnOpen]);
 const retryPieces=async(button:HTMLButtonElement)=>{
  if(piecesRetry.current||working||dragging)return;
  const request={};piecesRetry.current=request;setFindingPieces(true);
  try{
   const result=await listPieces();
   if(piecesRetry.current!==request)return;
   if(document.activeElement===button){
    if(pieceGroup.current)pieceGroup.current.focus({preventScroll:true});
    else focusText();
   }
   setRuns(result.runs);setPiecesError(null);
  }catch(error){
   if(piecesRetry.current===request)setPiecesError(message(error));
  }finally{
   if(piecesRetry.current===request){piecesRetry.current=null;setFindingPieces(false);}
  }
 };
 // A new overlay list invalidates a comparison rendered with the old overlays.
 const previousOverlays=useRef(overlays);
 useEffect(()=>{if(previousOverlays.current!==overlays){previousOverlays.current=overlays;if(current.current)invalidate();}},[overlays]);
 const validity=(key:string,valid:boolean)=>setInvalid(old=>{if(old.has(key)===!valid)return old;const next=new Set(old);if(valid)next.delete(key);else next.add(key);return next;});
 const fieldValidity=(key:string,valid:boolean)=>{validity(key,valid);if(!valid)invalidate();};
 const beginAdjustment=()=>{if(!editor||pending.current||dragging)return;stop();setSelected([...editor.original.objectIndices]);setAdjusting(true);requestAnimationFrame(()=>pieceGroup.current?.focus());};
 const cancelAdjustment=()=>{if(!editor)return;stop();setSelected([...editor.original.objectIndices]);setAdjusting(false);focusText();};
 const toggle=(index:number)=>{if(!choosing||pending.current||dragging)return;if(selected.length>=MAX_PARAGRAPH_PIECES&&!selected.includes(index))return;stop();setSelected(old=>old.includes(index)?old.filter(id=>id!==index):[...old,index].sort((a,b)=>a-b));};
 const check=async(suggest=false)=>{
  if(pending.current||working||dragging||!choosing||(suggest?!!editor||!suggestionFailed:!selected.length))return;
  if(!suggest&&editor&&JSON.stringify(selected)===JSON.stringify(editor.original.objectIndices)){cancelAdjustment();return;}
  if(!suggest&&selected.length>MAX_PARAGRAPH_PIECES){setError(`Select at most ${MAX_PARAGRAPH_PIECES} pieces when changing the paragraph.`);return;}
  stop();const token=generation.current;pending.current=true;setWorking(true);
  const isCurrent=()=>alive.current&&token===generation.current;
  try{
   const result=await (suggest?suggestParagraph():adapter.inspectStyledParagraph!(sourceId,pageIndex,[...selected]));
   if(!isCurrent())return;
   const checked=createStyledEditor(result);
   if(!suggest&&(selected.length!==result.objectIndices.length||selected.some((index,i)=>index!==result.objectIndices[i])))throw new Error("The checked paragraph does not match the selected pieces.");
   const adjusted=editor
    ? !invalid.size&&!provisionalInput&&await rebaseStyledParagraphDraft(adapter,sourceId,pageIndex,runs,editor,checked,isCurrent).catch(()=>null)
    : checked;
   if(!isCurrent())return;
   if(!adjusted){
    setUnreconciledSelection(checked);
    return;
   }
   installEditor(adjusted);focusText();
  }
  catch(error){if(alive.current&&token===generation.current)setError(message(error));}
  finally{if(alive.current&&token===generation.current){pending.current=false;setWorking(false);}}
 };
 // During adjustment the editor still holds the last checked draft.
 useEffect(()=>{
  if(!loading&&onRecoveryDraft)onRecoveryDraft(editor?captureParagraphDraft(editor,automaticFit,fonts.current):null);
 },[editor,automaticFit,loading,onRecoveryDraft]);
 const snapshot=editor?.present;
 const text=snapshot?styledText(snapshot.draft):"";
 const range=snapshot?.selection;
 const activeIds=new Set<number>();
 if(snapshot&&range){
  if(range.start===range.end)activeIds.add(snapshot.typingStyleId??styledRangeStyle(snapshot.draft,range.start,range.end)!);
  else {let offset=0;for(const run of snapshot.draft.runs){if(offset<range.end&&offset+run.text.length>range.start)activeIds.add(run.styleId);offset+=run.text.length;}}
 }
 const activeStyles=snapshot?.styles.filter(style=>activeIds.has(style.id))??[];
 const sizes=activeStyles.map(style=>style.fontSize??editor!.original.styles[style.sourceStyleId].fontSize);
 const colors=activeStyles.map(style=>style.color??editor!.original.styles[style.sourceStyleId].color);
 const names=activeStyles.map(style=>style.fontId?fonts.current.get(style.fontId)?.name??"Substitute font":editor!.original.styles[style.sourceStyleId].fontDisplayName??editor!.original.styles[style.sourceStyleId].fontName);
 const common=<T,>(values:T[]):T|null=>values.length&&values.every(value=>value===values[0])?values[0]:null;
 let fontError:string|null=null;
 let unsupportedCharacter:{start:number;end:number}|null=null;
 let offset=0;
 if(snapshot)for(const run of snapshot.draft.runs){
  const style=snapshot.styles.find(s=>s.id===run.styleId)!;
  if(style.fontId){
   const info=fonts.current.get(style.fontId);
   if(!info){fontError="The substitute font is unavailable. Choose the font again.";break;}
   const problem=customTextProblem(info,run.text);
   if(problem){fontError=problem.message;unsupportedCharacter={start:offset+problem.start,end:offset+problem.end};break;}
  }
  offset+=run.text.length;
 }
 const dimensionsValid=!!snapshot&&validParagraphBounds(snapshot.bounds,pageWidth,pageHeight);
 const areaVisible=!!snapshot&&validParagraphBounds(snapshot.bounds,pageWidth,pageHeight,crop);
 const canCheckDraft=!!editor&&!choosing&&!provisionalInput&&dimensionsValid&&!invalid.size&&!fontError&&!!text.trim();
 const canPreview=canCheckDraft&&areaVisible;
 const canOfferFit=!!adapter.fitStyledParagraph&&!!editor&&!choosing;
 const fitSeed=canOfferFit&&canCheckDraft&&snapshot?paragraphFitSeed(snapshot.bounds,pageWidth,pageHeight,crop):null;
 const selectionOnly=!choosing&&initialDraft&&editor?.original===initialDraft.editor.original?initialDraft.selectionOnly:undefined;
 const fieldError=!choosing&&editor?(invalid.size?"Complete the numeric fields with values in their allowed range.":!dimensionsValid?"Keep the entire paragraph area inside the page.":!areaVisible?"Keep the entire paragraph area inside the visible crop.":null):null;
 // A retained draft is hidden during selection adjustment. Report failures of
 // the active operation there; restore draft validation when editing resumes.
 const additionalGlyphs=/ \(Additional paragraph glyphs: ((?:[0-9]{1,4}\/U\+[0-9A-F]{4,6})(?:, [0-9]{1,4}\/U\+[0-9A-F]{4,6}){0,62})\.\)$/.exec(error??"");
 const primaryError=additionalGlyphs?error!.slice(0,additionalGlyphs.index):error;
 const feedbackError=primaryError||(!choosing?fontError:null)||fieldError;
 const fitAndPreview=!!fitSeed&&(!areaVisible||fitRecovery!==null&&fitRecovery===feedbackError);
 const draftPosition=snapshot&&(snapshot.baselineAnchor??snapshot.bounds);
 const originalPosition=editor&&(editor.original.baselineAnchor??editor.original.bounds);
 const moved=!!draftPosition&&!!originalPosition&&(draftPosition.x!==originalPosition.x||draftPosition.y!==originalPosition.y);
 const showFitAndPreview=fitAndPreview||!!fitSeed&&moved&&!preview;
 const canAdjustFitPosition=canOfferFit&&(isParagraphFitUnavailable(feedbackError)||isParagraphFitUnavailable(fitNotice));
 const position=/ \(Paragraph character ([0-9]{1,4}), U\+([0-9A-F]{4,6})\.\)$/.exec(primaryError??"");
 const fontRefusal=!choosing&&(!!position||isTextEditFontRefusal(error)||(!error&&!!fontError));
 const refusedCharacter=fontRefusal?textEditRefusedCharacter(error):null;
 if(!unsupportedCharacter&&fontRefusal){
  if(position){
   const index=Number(position[1])-1,characters=Array.from(text);
   const character=characters[index];
   if(character?.codePointAt(0)===Number.parseInt(position[2],16)){
    const start=characters.slice(0,index).join("").length;
    unsupportedCharacter={start,end:start+character.length};
   }
  }else if(refusedCharacter){
   const start=text.indexOf(refusedCharacter);
   if(start>=0&&start===text.lastIndexOf(refusedCharacter))unsupportedCharacter={start,end:start+refusedCharacter.length};
  }
 }
 const unsupportedRange=snapshot&&unsupportedCharacter?{
   start:snapStyledCaret(snapshot.draft,unsupportedCharacter.start,"backward"),
   end:snapStyledCaret(snapshot.draft,unsupportedCharacter.end),
 }:null;
 const locallyRefusedRanges=(()=>{
  if(!snapshot||!unsupportedRange||error||!fontError)return;
  const {start,end}=unsupportedRange;
  const style=styledRangeStyle(snapshot.draft,start,end);
  const id=snapshot.styles.find(candidate=>candidate.id===style)?.fontId;
  const info=id?fonts.current.get(id):undefined;
  if(!info)return;
  const ranges:{start:number;end:number}[]=[];
  let runOffset=0;
  for(const run of snapshot.draft.runs){
   if(run.styleId===style){
    for(const {segment,index} of graphemes.segment(run.text)){
     if(!customTextProblem(info,segment))continue;
     ranges.push({start:runOffset+index,end:runOffset+index+segment.length});
     if(ranges.length===64)return ranges;
    }
   }
   runOffset+=run.text.length;
  }
  return ranges.length?ranges:undefined;
 })();
 const recoveryRanges=(()=>{
  if(!snapshot||!unsupportedRange)return;
  const {start,end}=unsupportedRange;
  if(locallyRefusedRanges){
   const first=text.slice(start,end);
   return locallyRefusedRanges.some(range=>text.slice(range.start,range.end)!==first)?locallyRefusedRanges:undefined;
  }
  const style=styledRangeStyle(snapshot.draft,start,end);
  if(style===null)return;
  if(!position||!additionalGlyphs)return;
  const scalars=Array.from(text);
  const offsets=[0];
  for(const ch of scalars)offsets.push(offsets.at(-1)!+ch.length);
  const first=Number(position[1])-1;
  if(scalars[first]?.codePointAt(0)!==Number.parseInt(position[2],16)
    ||offsets[first]!==start||offsets[first+1]!==end)return;
  const ranges=[unsupportedRange];
  for(const entry of additionalGlyphs[1].split(", ")){
   const [index,code]=entry.split("/U+");
   const i=Number(index)-1;
   if(scalars[i]?.codePointAt(0)!==Number.parseInt(code,16))return;
   const from=offsets[i],to=offsets[i+1];
   if(from<ranges.at(-1)!.end||snapStyledCaret(snapshot.draft,from,"backward")!==from||snapStyledCaret(snapshot.draft,to)!==to
     ||styledRangeStyle(snapshot.draft,from,to)!==style)return;
   ranges.push({start:from,end:to});
  }
  return ranges;
 })();
 const matchingCharacterCount=snapshot&&unsupportedRange
  ?matchingStyledGraphemes(snapshot.draft,unsupportedRange.start,unsupportedRange.end).length:0;
 const hasMatchingCharacters=matchingCharacterCount>1;
 const reusableFonts=(()=>{
  if(!snapshot||!unsupportedRange)return [];
  const {start,end}=unsupportedRange;
  const currentStyle=styledRangeStyle(snapshot.draft,start,end);
  const currentFont=snapshot.styles.find(style=>style.id===currentStyle)?.fontId;
  const usedStyles=new Set(snapshot.draft.runs.map(run=>run.styleId));
  const usedFonts=new Set(snapshot.styles.filter(style=>usedStyles.has(style.id)).map(style=>style.fontId));
  const character=text.slice(start,end);
  return [...usedFonts].flatMap(id=>{
   const font=id&&id!==currentFont?fonts.current.get(id):undefined;
   return font&&!customTextProblem(font,character)?[font]:[];
  });
 })();
 const reusableFont=reusableFonts.length===1?reusableFonts[0]:undefined;
 const groupFonts=recoveryRanges?reusableFonts.filter(font=>recoveryRanges.every(({start,end})=>
  !customTextProblem(font,text.slice(start,end)))):[];
 const groupFont=groupFonts.length===1?groupFonts[0]:undefined;
 const matchingRecoveryShortcut=!recoveryRanges&&hasMatchingCharacters;
 const singleRecoveryShortcut=!recoveryRanges&&!hasMatchingCharacters;
 const fontRecoveryShortcut=fontRefusal&&!!unsupportedRange;
 const fitPreviewShortcut=fitAndPreview&&!fontRecoveryShortcut;
 const fontRecoveryBlocked=working||dragging||provisionalInput;
 const applyFontChoice=(state:StyledEditorState,info:FontInfo|null,previewAfterChoice:boolean,matchingGraphemes?:boolean,ranges?:readonly {start:number;end:number}[])=>{
  const next=editStyledEditor(state,{type:"format",patch:{fontId:info?.id??null},matchingGraphemes,ranges});
  if(info)fonts.current.set(info.id,info);
  change(next,"edit");setPicker(null);focusText();
  if(previewAfterChoice)canvasPreview.queue();
 };
 const tryOriginalFont=()=>{
  if(!editor||!unsupportedRange||!locallyRefusedRanges||fontRecoveryBlocked||picker||current.current!==editor)return;
  try{
   const selected=editStyledEditor(editor,{type:"select",...unsupportedRange});
   applyFontChoice(selected,null,true,false,locallyRefusedRanges);
  }catch(error){setError(message(error));}
 };
 const reuseUnsupportedFont=(font:FontInfo|undefined,matchingGraphemes=false,ranges?:typeof recoveryRanges)=>{
  if(!editor||!unsupportedRange||!font||fontRecoveryBlocked||picker||current.current!==editor)return;
  try {
   const selected=editStyledEditor(editor,{type:"select",...unsupportedRange});
   applyFontChoice(selected,font,true,matchingGraphemes,ranges);
  }catch(error){setError(message(error));}
 };
 const recoverUnsupportedCharacter=(action:"select"|"choose"|"choose-matching"|"choose-missing")=>{
  if(!editor||!unsupportedRange||fontRecoveryBlocked||picker)return;
  const next=editStyledEditor(editor,{type:"select",...unsupportedRange});
  change(next);
  if(action==="select")focusText();
  else {
   canvasPreview.consume();
   setPicker({token:generation.current,state:next,previewAfterChoice:true,matchingGraphemes:action==="choose-matching",
    recoveryRanges:action==="choose-missing"?recoveryRanges:undefined,previewSourceMatch:true});
  }
 };
 const fitArea=async()=>{
  if(pending.current||dragging||!fitSeed||!editor||!adapter.fitStyledParagraph)return;
  if(transferredFit.current)invalidate();
  const request={...styledEditorRequest(editor),bounds:fitSeed};stop();const token=generation.current;pending.current=true;setWorking(true);
  const held=[...new Set(request.styleChanges?.flatMap(style=>style.fontId?[style.fontId]:[])??[])].map(id=>holdCustomFont(id));
  try{
   const result=await (crop?adapter.fitStyledParagraph(sourceId,pageIndex,request,crop):adapter.fitStyledParagraph(sourceId,pageIndex,request));
   if(!alive.current||token!==generation.current||!current.current)return;
   const bounds=checkedParagraphFitBounds(result,{width:pageWidth,height:pageHeight,crop});
   const latest=current.current;
   const settled=applyAutomaticParagraphFit(latest,latest.present.bounds);
   const fitted=editStyledEditor(settled,{type:"area",bounds,intent:"fit"});
   const changed=fitted!==settled;
   if(settled!==latest)store(settled);
   change(fitted);
   setFitNotice(changed?"Area adjusted. Preview the paragraph before applying.":"The current area already fits the text.");focusText();
  }catch(error){
   if(alive.current&&token===generation.current&&current.current){
    const latest=current.current;
    store(applyAutomaticParagraphFit(latest,latest.present.bounds));
    setError(message(error));
   }
  }
  finally{await Promise.all(held.map(done=>done()));if(alive.current&&token===generation.current){pending.current=false;setWorking(false);}}
 };
 const adoptPreviewFit=({bounds,mode,notice}:PreviewFit)=>{
  const latest=current.current;
  if(!latest)return;
  transferredFit.current=null;
  if(mode==="automatic")store(applyAutomaticParagraphFit(latest,bounds));
  else{
   const settled=applyAutomaticParagraphFit(latest,latest.present.bounds);
   store(editStyledEditor(settled,{type:"area",bounds,intent:"fit"}));
  }
  if(notice)setFitNotice(notice);
 };
 const makePreview=async(manual=false,retryFit=false):Promise<void>=>{
  if(picker||(canvas&&flight.current)||pending.current||dragging||!(retryFit?fitSeed:canPreview)||!editor)return;
    canvasPreview.consume();
    if(manual&&canvas)canvasPreview.setComparison("edited");
  const previousFitRefusal=!retryFit&&isParagraphFitUnavailable(fitNotice)?fitNotice:null;
  let proposedFit=automaticFitEnabled.current&&!retryFit?transferredFit.current:null;
  let request=styledEditorRequest(editor);invalidate(!!proposedFit);const token=generation.current;pending.current=true;setWorking(true);if(canvas){flight.current=true;setNativeBusy(true);}
  const requestIds=new Set(request.styleChanges?.flatMap(style=>style.fontId?[style.fontId]:[])??[]);
  const held=[...requestIds].map(id=>holdCustomFont(id));let owned:ParagraphPreview|null=null,url:string|null=null;
  let fittedAlready=retryFit||!!proposedFit,checkingFrame=false;
  try{
   if(retryFit&&fitSeed&&adapter.fitStyledParagraph){
    const fitRequest={...request,bounds:fitSeed};
    const result=await (crop?adapter.fitStyledParagraph(sourceId,pageIndex,fitRequest,crop):adapter.fitStyledParagraph(sourceId,pageIndex,fitRequest));
    if(!alive.current||token!==generation.current||!current.current)return;
    const bounds=checkedParagraphFitBounds(result,{width:pageWidth,height:pageHeight,crop});
    proposedFit={bounds,mode:"explicit"};
   }else if(!proposedFit&&automaticFitEnabled.current&&editor.present.needsFit&&adapter.fitStyledParagraph){
    fittedAlready=true;
    const fitted=await fitEditedParagraphDraft(adapter,sourceId,pageIndex,editor,{width:pageWidth,height:pageHeight,crop,
     isCurrent:()=>alive.current&&token===generation.current});
    if(!alive.current||token!==generation.current||!current.current)return;
    const feedback=fitted.fitFeedback;
    proposedFit={bounds:fitted.editor.present.bounds,mode:"automatic"};
    if(feedback?.kind==="unavailable")setFitNotice(feedback.message);
    else if(feedback)proposedFit.notice=feedback.message;
   }
   if(proposedFit)request={...request,bounds:proposedFit.bounds};
   checkingFrame=true;
   owned=await previewStyledParagraph(baseAdapter,occurrence,sourceId,pageIndex,request);if(!alive.current||token!==generation.current)return;
   checkingFrame=false;
   url=canvas?"":await renderParagraphPage(adapter,owned.document.id,owned.pageIndex,pageWidth,pageHeight,overlays);if(!alive.current||token!==generation.current)return;
   const value={...owned,url,objectIndices:[...request.objectIndices],bounds:request.bounds};
   if(proposedFit){
    // Canvas renders and decodes the candidate separately. Keep the proposal
    // outside history until that image is ready, including after a render retry.
    if(canvas)pendingFitPreview.current={candidate:value,fit:proposedFit};
    else adoptPreviewFit(proposedFit);
   }
   candidate.current=value;setPreview(value);owned=null;url=null;
  }catch(error){if(alive.current&&token===generation.current){
   const detail=message(error);setError(detail);
   if(checkingFrame&&previousFitRefusal&&isParagraphFrameRefusal(detail))setFitNotice(previousFitRefusal);
   setFitRecovery(checkingFrame&&!fittedAlready&&isParagraphFrameRefusal(detail)?detail:null);
  }}
  finally{if(canvas){flight.current=false;if(alive.current)setNativeBusy(false);}for(const done of held)void done();if(url)revoke(url);if(owned)void owned.release();if(alive.current&&token===generation.current){pending.current=false;setWorking(false);}}
 };
 const canvasPreview=useParagraphCanvasPreview(canvas,preview,canPreview,working||dragging||!!picker,makePreview,true);
 const shortcuts=usePreviewCommitShortcuts();
 const positionShortcuts=usePreviewCommitShortcuts(false);
 const onCanvasReady=(ready:ParagraphPreview|null,pixels:number)=>{
  const fitted=pendingFitPreview.current;
  if(fitted&&ready===fitted.candidate&&ready===candidate.current){
   pendingFitPreview.current=null;
   adoptPreviewFit(fitted.fit);
  }
  canvasPreview.onReady(ready,pixels);
 };
 const rasterReady=canvasPreview.ready(paragraphRasterWidth(pageWidth,canvas?.zoom??100));
 const apply=(commit=onApply)=>{
  const owned=candidate.current;if(!owned||pending.current||dragging||choosing||!canPreview||!rasterReady)return;
  // Detach before the callback: a successful callback may synchronously unmount.
  candidate.current=null;
  try{
   const accepted=onApplyAndContinue?commit(owned.document,owned.replacement,owned.objectIndices)
    :owned.replacement?commit(owned.document,owned.replacement):commit(owned.document);
   if(accepted){
    const original=editor?.original.bounds;
    if(commit===onApply&&original&&(original.x!==owned.bounds.x||original.y!==owned.bounds.y)){
      onAppliedMove?.(owned.document.id,owned.bounds);
    }
    revoke(owned.url);setPreview(null);return;
   }
   if(alive.current){candidate.current=owned;setError("The page changed. Close this dialog and select the paragraph again.");}else release(owned);
  }
  catch(error){if(alive.current){candidate.current=owned;setError(message(error));}else release(owned);}
 };
 const leave=(next:()=>void)=>{invalidate();syncFonts(null);alive.current=false;next();};
 const cancel=()=>leave(onCancel);
 const reset=()=>{if(editor)install(editor.original);};
 const patchBounds=(patch:Partial<AnnotationRect>)=>{if(snapshot)transact({type:"area",bounds:{...snapshot.bounds,...patch}});};
 const format=(patch:Parameters<typeof editStyledEditor>[1]&{type:"format"})=>transact(patch);
 let pickerView:React.ReactNode=null;
 if(picker&&editor){
  const {start,end}=picker.state.present.selection;
  const draftText=styledText(picker.state.present.draft);
  const sample=picker.recoveryRanges?picker.recoveryRanges.map(({start,end})=>draftText.slice(start,end)).join(""):draftText.slice(start,end);
  const currentFontId=common(activeStyles.map(style=>style.fontId))??undefined;
  const currentFont=currentFontId?fonts.current.get(currentFontId):undefined;
  const currentFontRefused=picker.previewSourceMatch&&currentFont&&customTextProblem(currentFont,sample);
  const description=picker.recoveryRanges?"Choose one font for the unsupported characters in this style. Check the PDF preview before applying."
   :picker.matchingGraphemes?"Choose one font for the matching characters in this style. Check the PDF preview before applying."
   :start===end?"Choose a font for text you type next. Check the PDF preview after typing."
   :"Choose a font for the selected text. Check the PDF preview before applying.";
  pickerView=<FontPicker sourceFontName={common(activeStyles.map(style=>editor.original.styles[style.sourceStyleId].fontDisplayName??editor.original.styles[style.sourceStyleId].fontName))??undefined} text={sample} fontSize={common(sizes)??12} currentFontId={currentFontRefused?undefined:currentFontId} previewSourceMatch={picker.previewSourceMatch} title="Choose a substitute font" description={description} onClose={()=>{setPicker(null);focusText();}} onChoose={info=>{
   if(!alive.current||picker.token!==generation.current||current.current!==picker.state)throw new Error("The paragraph changed. Choose the font again.");
   applyFontChoice(picker.state,info,picker.previewAfterChoice,picker.matchingGraphemes,picker.recoveryRanges);
  }}/>;
 }
 const content=<>
  <div className="paragraph-body"><div className="existing-text-fields">
   {piecesError!==null&&<div>
     {findingPieces?<p role="status">Finding paragraph pieces…</p>:<p role="alert" className="existing-text-error">Couldn’t find paragraph pieces. {piecesError}</p>}
     <button className="button" aria-disabled={findingPieces||undefined} disabled={working||dragging} onClick={event=>void retryPieces(event.currentTarget)}>Retry finding paragraph pieces</button>
   </div>}
   {loading?<p role="status">Finding paragraph…</p>:choosing?<>
    <p>Select the pieces of one paragraph. Fonts, sizes, and colors can differ.</p>
    <fieldset ref={pieceGroup} tabIndex={-1} className="text-group-pieces"><legend>Paragraph pieces · {selected.length} selected</legend>
     {runs.map(run=><label key={run.objectIndex}><input type="checkbox" checked={selected.includes(run.objectIndex)} disabled={working||dragging||(selected.length>=MAX_PARAGRAPH_PIECES&&!selected.includes(run.objectIndex))} onChange={()=>toggle(run.objectIndex)}/><span>{run.text.trim()?run.text:`Whitespace piece ${run.objectIndex+1}`}</span></label>)}
    </fieldset>
    <div className="paragraph-selection-actions"><button ref={checkSelectionButton} className="button" disabled={working||dragging||!selected.length} onClick={()=>void check()}>Check selection</button>
     {!editor&&suggestionFailed&&<button className="button" disabled={working||dragging} onClick={()=>void check(true)}>Retry paragraph suggestion</button>}
     {editor&&!unreconciledSelection&&<button className="button" onClick={cancelAdjustment}>Cancel adjustment</button>}
    </div>
   </>:null}
   {editor&&snapshot&&<div key={editor.original.objectIndices.join(",")} className="paragraph-draft-fields" hidden={choosing}>
    <div className="paragraph-editor-heading"><p>{editor.original.objectIndices.length} paragraph pieces</p><button className="button" disabled={working||dragging} onClick={beginAdjustment}>Adjust selection</button></div>
    <div ref={inputContainer}><ParagraphTextEditor value={editor} onChange={next=>change(next,"edit")} onError={setError} onPendingInput={notePendingInput} onKeyDown={shortcuts.onKeyDown} disabled={choosing||dragging} busy={working}/></div>
    <div className="paragraph-selection-actions"><button className="button" disabled={!editor.past.length||dragging} onClick={()=>change(undoStyledEditor(editor))}>Undo</button><button className="button" disabled={!editor.future.length||dragging} onClick={()=>change(redoStyledEditor(editor))}>Redo</button><button className="button" disabled={dragging} onClick={reset}>Reset paragraph</button></div>
    <p>{range!.start===range!.end?"Formatting applies to text you type next.":"Formatting applies to the selected text."} Check the PDF preview for exact font appearance.</p>
    <div className="existing-text-font-choice"><div><span>Font</span><strong>{common(names)??"Mixed"}</strong></div><button className="button" aria-describedby={fontRefusal?fontRecoveryHintId:undefined} disabled={working||dragging||(fontRefusal&&range!.start===range!.end)} onClick={()=>setPicker({token:generation.current,state:editor,previewAfterChoice:fontRefusal})}>Choose substitute font…</button><button className="existing-text-original-button" disabled={dragging} onClick={()=>format({type:"format",patch:{fontId:null}})}>Use original font</button></div>
    <div className="paragraph-dimensions"><NumberField label="Font size (pt)" value={common(sizes)} min={1} max={300} disabled={dragging} resetKey={range} resetSignal={fontSizeReset} onValidity={valid=>fieldValidity("size",valid)} onChange={fontSize=>format({type:"format",patch:{fontSize}})}/><button className="button" disabled={dragging} onClick={()=>{format({type:"format",patch:{fontSize:null}});setFontSizeReset(value=>value+1);}}>Reset font size</button></div>
    <div className="paragraph-dimensions"><label>Text color<input type="color" disabled={dragging} value={common(colors)??"#000000"} onChange={event=>format({type:"format",patch:{color:event.target.value}})}/></label><span>{common(colors)??"Mixed colors"}</span><button className="button" disabled={dragging} onClick={()=>format({type:"format",patch:{color:null}})}>Use original color</button></div>
    <label>Paragraph alignment<select disabled={dragging} value={snapshot.alignment} onChange={event=>transact({type:"paragraph",alignment:event.target.value as ParagraphAlignment})}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option><option value="justify">Justify</option></select></label>
    <NumberField label="Line spacing (× font size)" value={snapshot.lineSpacing} min={0.6} max={3} resetKey={editor.original} disabled={dragging} onValidity={valid=>fieldValidity("spacing",valid)} onChange={lineSpacing=>transact({type:"paragraph",lineSpacing})}/>
    <div className="paragraph-dimensions" ref={positionFields} onKeyDown={event=>{
     if(showFitAndPreview&&!event.shiftKey)positionShortcuts.onKeyDown(event);
    }}>{([["x","Left (pt)"],["y","Top (pt)"],["width","Area width (pt)"],["height","Area height (pt)"]] as const).map(([key,label])=><NumberField key={key} label={label} value={snapshot.bounds[key]} min={key==="x"||key==="y"?0:0.01} resetKey={editor.original} resetSignal={areaReset+(key==="x"||key==="y"?positionReset:0)} disabled={dragging} onValidity={valid=>fieldValidity(key,valid)} onChange={value=>patchBounds({[key]:value})}/>)}</div>
    <div className="paragraph-selection-actions">
     <button className="button" disabled={dragging} onClick={()=>{transact({type:"reset-position"});setPositionReset(value=>value+1);}}>Reset position</button>
     <button className="button" disabled={dragging} onClick={()=>{
      if(pending.current||pendingFitPreview.current||transferredFit.current)invalidate();
      transact({type:"reset-area"});
      setAreaReset(value=>value+1);
     }}>Reset area</button>
    </div>
    <p>Left and Top use the page shown in the preview. Size changes reflow text within the area; newlines create hard breaks.</p>
   </div>}
  </div>{!canvas&&<ParagraphPagePreview crop={crop} adapter={adapter} sourceId={sourceId} pageIndex={pageIndex} pageWidth={pageWidth} pageHeight={pageHeight} overlays={overlays} runs={runs} selected={selected} selectable={choosing&&!loading&&!working} forceOriginal={choosing} onToggle={toggle} bounds={!choosing?snapshot?.bounds:undefined} candidateUrl={preview?.url} onBoundsChange={!choosing&&dimensionsValid&&!working?bounds=>transact({type:"area",bounds}):undefined} onDraggingChange={setDragging}/>}</div>
  <footer className="dialog-actions paragraph-editor-footer">
   {unreconciledSelection&&<div className="paragraph-selection-decision">
    <p id={selectionDecisionId} role="alert" className="existing-text-error">The draft could not be carried into this selection. Cancel adjustment to return to your draft. Starting a new draft for the checked pieces discards your edits.</p>
    <div className="paragraph-selection-actions">
     <button ref={keepDraftButton} className="button" aria-describedby={selectionDecisionId} onClick={cancelAdjustment}>Cancel adjustment</button>
     <button className="button" aria-describedby={selectionDecisionId} disabled={working||dragging} onClick={()=>{installEditor(unreconciledSelection);focusText();}}>Start new draft</button>
    </div>
   </div>}
   {(canOfferFit||working||fitNotice||feedbackError||selectionOnly)&&<div className="paragraph-feedback" tabIndex={feedbackError?0:undefined}>
    {feedbackError&&<p id={frameErrorId} role="alert" className="existing-text-error">{feedbackError}</p>}
    {showFitAndPreview&&<button ref={button=>{
     positionShortcuts.previewButton.current=button;
     if(fitPreviewShortcut)shortcuts.previewButton.current=button;
    }} aria-keyshortcuts="Control+Enter" title={fitPreviewShortcut?"Ctrl+Enter in paragraph text or area controls":"Ctrl+Enter in area controls"} className="button" aria-describedby={feedbackError?frameErrorId:undefined} disabled={working||dragging} onClick={()=>{focusText();void makePreview(true,true);}}>Fit and preview paragraph</button>}
    {canAdjustFitPosition&&<button className="button" disabled={working||dragging} onClick={()=>positionFields.current?.querySelector<HTMLInputElement>("input")?.focus()}>Adjust paragraph position</button>}
    {fontRefusal&&<div id={fontRecoveryHintId}>{unsupportedRange
     ? <div className="paragraph-selection-actions">
      {recoveryRanges&&groupFont&&<button ref={shortcuts.previewButton} aria-keyshortcuts="Control+Enter" title="Ctrl+Enter in paragraph text" className="button" disabled={fontRecoveryBlocked} onClick={()=>reuseUnsupportedFont(groupFont,false,recoveryRanges)}>Use {groupFont.name} for {recoveryRanges.length} unsupported characters</button>}
      {recoveryRanges&&<button ref={groupFont?undefined:shortcuts.previewButton} aria-keyshortcuts={groupFont?undefined:"Control+Enter"} title={groupFont?undefined:"Ctrl+Enter in paragraph text"} className="button" disabled={fontRecoveryBlocked} onClick={()=>recoverUnsupportedCharacter("choose-missing")}>Choose font for {recoveryRanges.length} unsupported characters…</button>}
      {!groupFont&&reusableFont&&hasMatchingCharacters&&<button ref={matchingRecoveryShortcut?shortcuts.previewButton:undefined} aria-keyshortcuts={matchingRecoveryShortcut?"Control+Enter":undefined} title={matchingRecoveryShortcut?"Ctrl+Enter in paragraph text":undefined} className="button" disabled={fontRecoveryBlocked} onClick={()=>reuseUnsupportedFont(reusableFont,true)}>Use {reusableFont.name} for {matchingCharacterCount} matching characters</button>}
      {!groupFont&&reusableFont&&<button ref={singleRecoveryShortcut?shortcuts.previewButton:undefined} aria-keyshortcuts={singleRecoveryShortcut?"Control+Enter":undefined} title={singleRecoveryShortcut?"Ctrl+Enter in paragraph text":undefined} className="button" disabled={fontRecoveryBlocked} onClick={()=>reuseUnsupportedFont(reusableFont)}>Use {reusableFont.name} for unsupported character</button>}
      <button ref={!reusableFont&&singleRecoveryShortcut?shortcuts.previewButton:undefined} aria-keyshortcuts={!reusableFont&&singleRecoveryShortcut?"Control+Enter":undefined} title={!reusableFont&&singleRecoveryShortcut?"Ctrl+Enter in paragraph text":undefined} className="button" disabled={fontRecoveryBlocked} onClick={()=>recoverUnsupportedCharacter("choose")}>Choose font for unsupported character…</button>
      {hasMatchingCharacters&&<button ref={!reusableFont&&matchingRecoveryShortcut?shortcuts.previewButton:undefined} aria-keyshortcuts={!reusableFont&&matchingRecoveryShortcut?"Control+Enter":undefined} title={!reusableFont&&matchingRecoveryShortcut?"Ctrl+Enter in paragraph text":undefined} className="button" disabled={fontRecoveryBlocked} onClick={()=>recoverUnsupportedCharacter("choose-matching")}>Choose font for {matchingCharacterCount} matching characters…</button>}
      {locallyRefusedRanges&&<button className="button" disabled={fontRecoveryBlocked} onClick={tryOriginalFont}>Try original font for {locallyRefusedRanges.length===1?"unsupported character":`${locallyRefusedRanges.length} unsupported characters`}</button>}
      <button className="button" disabled={fontRecoveryBlocked} onClick={()=>recoverUnsupportedCharacter("select")}>Select unsupported character</button>
     </div>
     : <p>Select the characters you want to change, then choose a substitute font.</p>}</div>}
    {selectionOnly&&<p role="status">{selectionOnly==="capacity"?"Only the selected text was opened because the full paragraph exceeds the text limit."
     :selectionOnly==="fit"?"Only the selected text was opened because the full paragraph would not fit."
     :selectionOnly==="overlap"?"Nearby text was kept outside the paragraph."
     :selectionOnly==="matched-pieces"?"The paragraph editor opened the pieces containing this match."
     :selectionOnly==="matched-batch"?"The paragraph editor verified the pieces containing the selected matches.":"The paragraph editor opened the pieces you checked."}</p>}
    {working&&<p role="status">Checking the PDF…</p>}{fitNotice&&<p role="status">{fitNotice}</p>}
    {canOfferFit&&<p id={fitHelpId} className="paragraph-fit-help">Preview can automatically fit edited text. Fit area to text also adjusts the area without changing fonts or sizes.</p>}
   </div>}
   <div className="paragraph-footer-actions">
    {canvas&&!choosing&&<label><input type="checkbox" checked={canvasPreview.automatic} onChange={event=>canvasPreview.setAutomatic(event.target.checked)}/>Preview as you edit</label>}
    {canOfferFit&&<label><input type="checkbox" checked={automaticFit} disabled={working||dragging} onChange={event=>{
     const enabled=event.target.checked;automaticFitEnabled.current=enabled;setAutomaticFit(enabled);
     const awaitingFit=pendingFitPreview.current?.fit;
     if(!enabled&&awaitingFit?.mode==="automatic"){
      invalidate();
      canvasPreview.queue();
     }else if(enabled&&!awaitingFit&&editor?.present.needsFit)invalidate();
    }}/>Automatically fit edited text</label>}
    {canOfferFit&&<button className="button" aria-describedby={fitHelpId} disabled={!fitSeed||working||dragging} onClick={()=>void fitArea()}>Fit area to text</button>}
    <div className="paragraph-commit-actions">
     {onBackToReplacement&&<button className="button" onClick={()=>leave(onBackToReplacement)}>Back to Replace</button>}
     <button className="button" onClick={cancel}>Cancel</button>
     {onReviewRemoval&&editor&&!choosing&&text===""&&<button className="button" disabled={working||dragging||provisionalInput} onClick={()=>{
      if(pending.current||flight.current||picker)return;
      canvasPreview.consume();
      try{onReviewRemoval(editor.original.objectIndices,runs);}catch(error){setError(message(error));}
     }}>Review removal…</button>}
     <button ref={fitAndPreview||fontRecoveryShortcut?undefined:shortcuts.previewButton} aria-keyshortcuts={fitAndPreview||fontRecoveryShortcut?undefined:"Control+Enter"} title={fitAndPreview||fontRecoveryShortcut?undefined:"Ctrl+Enter in paragraph text"} className="button" disabled={!canPreview||working||dragging} onClick={()=>void makePreview(true)}>Preview paragraph</button>
     <button ref={shortcuts.applyButton} aria-keyshortcuts="Control+Shift+Enter" title="Ctrl+Shift+Enter in paragraph text" className="button primary" disabled={!canPreview||!preview||working||dragging||!rasterReady} onClick={()=>apply()}>Apply paragraph</button>
     {onApplyAndContinue&&<button className="button" disabled={!canPreview||!preview||working||dragging||!rasterReady} onClick={()=>apply(onApplyAndContinue)}>Apply and check remaining matches</button>}
    </div>
   </div>
  </footer>
 </>;
 if(canvas)return <ParagraphWorkspace canvas={canvas} adapter={adapter} sourceId={sourceId} pageIndex={pageIndex} pageWidth={pageWidth} pageHeight={pageHeight} overlays={overlays} candidate={preview} comparison={canvasPreview.comparison} onComparisonChange={canvasPreview.setComparison} onReady={onCanvasReady} runs={runs} selected={selected} bounds={!choosing?snapshot?.bounds:undefined} choosing={choosing} loading={loading} enabled={!loading&&!working&&(choosing||canCheckDraft)} dragging={dragging} picker={pickerView} suspended={removalOpen} onToggle={toggle} onChange={bounds=>{transact({type:"area",bounds});canvasPreview.queue();}} onGestureActive={setDragging} onCancelAdjustment={adjusting&&editor?cancelAdjustment:undefined}>{content}</ParagraphWorkspace>;
 return <><Modal active={!pickerView&&!removalOpen} title="Edit paragraph" className="existing-text-dialog paragraph-dialog" onClose={cancel} onEscape={adjusting&&editor?cancelAdjustment:cancel}>{content}</Modal>{pickerView}</>;
}
