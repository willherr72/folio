import { FontPicker } from "./FontPicker";
import { customFontState, customTextProblem, holdCustomFont, type FontInfo } from "../editor/custom-fonts";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { EditableTextRun, PagePlan } from "../editor/types";
import {TextPageComparison,type TextPagePreview,type TextPreviewPosition} from "./TextPageComparison";
import {usePreviewQueue} from "./usePreviewQueue";
import {usePreviewCommitShortcuts} from "./usePreviewCommitShortcuts";
import {useComposingText} from "./useComposingText";
import {graphemeAt,isBoundedParagraphText,isTextEditFontRefusal,isTextEditLayoutRefusal,isTextEditNeighborRefusal,isTextEditPreservationRefusal,nextRefusedGrapheme,refusedGraphemes,PARAGRAPH_DRAFT_LENGTH_ERROR,type ExistingTextDraft} from "../editor/paragraph-draft";
import {MAX_SINGLE_LINE_TEXT_BYTES,SINGLE_LINE_LENGTH_ERROR,hasParagraphLineBreak,isParagraphBreakShortcut,prepareParagraphPaste,singleLinePasteExceedsLimit,singleLineTextExceedsLimit,type ParagraphPaste} from "../editor/paragraph-paste";
import { Modal } from "./Modal";
import "./existing-text.css";

const pastedFontError="The selected font cannot display all of the pasted text. Choose another font.";
const maxPendingPreviews = 2;

interface ExistingTextDialogProps {
  run: EditableTextRun;
  busy: boolean;
  error: string | null;
  paragraphSetupError?: string | null;
  onApply(replacement: string, fontId?: string): void | Promise<void>;
  onPreview?(replacement:string,fontId:string|undefined,signal:AbortSignal):Promise<TextPagePreview>;
  previewPage?: Pick<PagePlan,"width"|"height"|"rotation"|"crop">;
  onDraftChange?(): void;
  onEditTogether?(draft:ExistingTextDraft,suggestNeighbor?:boolean): void;
  onReviewRemoval?():void;
  suspended?: boolean;
  onEditParagraph?(draft:ExistingTextDraft,previewOnOpen?:boolean): void;
  supportsParagraphDraft?:boolean;
  onCancelParagraphSetup?(): void;
  paragraphSetupAtCapacity?: boolean;
  onCancel(): void;
}

export function ExistingTextDialog({ run, busy, error, paragraphSetupError, onApply, onPreview, previewPage, onCancel, onDraftChange, onEditTogether, onReviewRemoval, onEditParagraph, supportsParagraphDraft=true, onCancelParagraphSetup, paragraphSetupAtCapacity=false, suspended=false }: ExistingTextDialogProps) {
  const originalText = run.sourceText ?? run.text;
  const displayFontSize = run.displayFontSize ?? run.fontSize;
  const [replacement, setReplacement] = useState(originalText);
  const [font, setFont] = useState<FontInfo | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [requiresFontPreview,setRequiresFontPreview]=useState(false);
  const recoveringFont=useRef(false);
  const fontLease = useRef<(() => Promise<void>) | null>(null);
  const applying = useRef<Promise<void> | null>(null);
  const alive = useRef(false);
  const previewGeneration=useRef(0);
  const previewController=useRef<AbortController|null>(null);
  const checkedPreview=useRef<{text:string;fontId?:string;candidate:TextPagePreview}|null>(null);
  const previewPosition=useRef<TextPreviewPosition>({zoomed:false});
  const stopRenderButton=useRef<HTMLButtonElement>(null);
  const [hasPreview,setHasPreview]=useState(false),[previewing,setPreviewing]=useState(false),[previewError,setPreviewError]=useState<string|null>(null);
  const [previewReady,setPreviewReady]=useState(false);
  const shortcuts=usePreviewCommitShortcuts(previewReady);
  const [pendingPreviews,setPendingPreviews]=useState(0);
  const composition=useComposingText(replacement,value=>{
    if(draftReadOnly)return;
    onCancelParagraphSetup?.();
    resetPreview();setReplacement(value);setPasteError(null);setPendingInsertion(null);automaticPreview.queueDraft();onDraftChange?.();
  });
  const composing=composition.composing;
  const invalidatePreview=(update=true)=>{
    previewGeneration.current++;const previous=checkedPreview.current;checkedPreview.current=null;
    previewController.current?.abort();previewController.current=null;
    if(previous)void previous.candidate.release().catch(()=>{});
    if(update){setHasPreview(false);setPreviewReady(false);setPreviewing(false);}
  };
  const resetPreview=()=>{invalidatePreview();setPreviewError(null);};
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; invalidatePreview(false); queueMicrotask(() => { if (!alive.current) {
      const release = fontLease.current; fontLease.current = null;
      void Promise.resolve(applying.current).catch(() => {}).then(() => release?.());
    } }); };
  }, []);
  useLayoutEffect(()=>{
    if(!suspended)return;
    if(!previewReady)invalidatePreview();
    automaticPreview.consume();composition.reset();
  },[suspended]);
  const chooseFont = (info: FontInfo) => {
    if(suspended||busy)return;
    const previous = fontLease.current;
    fontLease.current = holdCustomFont(info.id);
    resetPreview();setFont(info);setPickerOpen(false);onDraftChange?.();
    if(onPreview&&!paragraphInsertion&&(recoveringFont.current||requiresFontPreview)){
      setRequiresFontPreview(true);
      automaticPreview.queue();
    }else automaticPreview.queueDraft();
    void previous?.();
  };
  const useOriginal = () => {
    if(suspended||busy)return;
    const previous = fontLease.current; fontLease.current = null;
    resetPreview();setFont(null);setRequiresFontPreview(false);automaticPreview.consume();automaticPreview.queueDraft();onDraftChange?.();void previous?.();
  };
  const submit = () => {
    if (!canApply || applying.current) return;
    automaticPreview.consume();setPasteError(null);
    const cached=checkedPreview.current;
    const prepared=cached?.text===replacement&&cached.fontId===font?.id?cached.candidate:null;
    const result = prepared?prepared.apply():font ? onApply(replacement, font.id) : onApply(replacement);
    if (result) {
      const pending = Promise.resolve(result); applying.current = pending;
      void pending.catch(cause => {if(prepared&&alive.current)setPreviewError(cause instanceof Error?cause.message:String(cause));}).finally(() => { if (applying.current === pending) applying.current = null; });
    }
  };
  const canSubstitute = run.canSubstitute;
  const editable = run.supported || !!canSubstitute;
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [pendingInsertion,setPendingInsertion]=useState<{owner:EditableTextRun;text:string;before:{start:number;end:number;direction:"forward"|"backward"|"none"};prepared:ParagraphPaste;lineBreak:boolean}|null>(null);
  const paragraphInsertion=pendingInsertion?.owner===run&&pendingInsertion.text===replacement?pendingInsertion:null;
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const errorId = useId();
  const pasteHintId=useId();
  const returnSelection=useRef<ExistingTextDraft["selection"]|null>(null);
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (suspended || pickerOpen || !input) return;
    const selection = returnSelection.current;
    returnSelection.current = null;
    if(selection){input.focus({preventScroll:true});input.setSelectionRange(selection.start,selection.end,selection.direction);}
    else input?.select();
  }, [suspended, pickerOpen]);
  const activeText=paragraphInsertion?.prepared.replacement??replacement;
  const canTransferDraft=!!onEditParagraph&&supportsParagraphDraft;
  const paragraphHandoffBlocked=busy||suspended||composing||paragraphSetupAtCapacity;
  const draftReadOnly=suspended||(busy&&!onCancelParagraphSetup);
  const paragraphDraftTooLong=canTransferDraft&&!isBoundedParagraphText(activeText);
  const invalidContent = paragraphInsertion ? null : !replacement.trim() ? "Enter replacement text."
    : /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(replacement) ? "Use a single line without control characters."
    : paragraphDraftTooLong ? PARAGRAPH_DRAFT_LENGTH_ERROR
    : !canTransferDraft && singleLineTextExceedsLimit(replacement) ? SINGLE_LINE_LENGTH_ERROR : null;
  const fontProblem = !invalidContent && font ? customTextProblem(font, activeText) : null;
  const invalid = invalidContent ?? (fontProblem ? paragraphInsertion ? pastedFontError : fontProblem.message : null);
  const changed = replacement !== originalText || !!font;
  const lineError=previewError ?? error;
  const fontRefused=isTextEditFontRefusal(lineError);
  const layoutRefused=isTextEditLayoutRefusal(lineError);
  const preservationRefused=isTextEditPreservationRefusal(lineError);
  const canEdit = (run.supported || (!!canSubstitute && !!font)) && !busy && !previewing && !suspended && !pickerOpen && !composing && !paragraphInsertion && !invalid && changed;
  const canSubmitDraft = canEdit && !fontRefused && !layoutRefused && !preservationRefused;
  const canApply = canSubmitDraft && (previewReady || (!requiresFontPreview && !checkedPreview.current));
  const canPreview = canSubmitDraft && pendingPreviews < maxPendingPreviews;
  const pendingEditedPreview=previewing||(hasPreview&&!previewReady);
  const offerRemoval=!!onReviewRemoval&&run.supported&&!paragraphInsertion&&replacement==="";
  const message = pasteError ?? paragraphSetupError ?? lineError ?? (!offerRemoval && (paragraphInsertion || changed) ? invalid : null);
  const paragraphRecovery = !paragraphInsertion && !invalid && changed
    ? layoutRefused && onEditParagraph ? "Wrap in paragraph…"
      : preservationRefused && canTransferDraft ? "Try in paragraph…" : null
    : null;
  const neighborRecovery=!!onEditTogether&&!run.objectPath&&!font&&!paragraphInsertion&&!invalid&&changed&&isTextEditNeighborRefusal(lineError);
  const neighborRecoveryShortcut=neighborRecovery&&(!paragraphRecovery||!!paragraphSetupError||paragraphSetupAtCapacity);
  const previewTransferredParagraph=canTransferDraft&&!!paragraphInsertion&&!invalid;
  const originalFontRefused = !font && !paragraphInsertion && replacement !== originalText
    && fontRefused;
  const currentFontRefused = !!fontProblem;
  const offerSubstitute = !!canSubstitute && (originalFontRefused || currentFontRefused);
  const offerCharacterFont = !!onEditParagraph && !invalid && originalFontRefused;
  const substituteShortcut = offerSubstitute && !offerCharacterFont && (!invalid || currentFontRefused);
  const localRefusal = !paragraphInsertion && fontProblem ? graphemeAt(replacement,fontProblem.start) : undefined;
  const refusals = localRefusal ? [localRefusal] : originalFontRefused ? refusedGraphemes(replacement,lineError) : [];
  const selectCharacterShortcut=refusals.length>0&&!substituteShortcut&&!offerCharacterFont;
  const alternatePreviewShortcut = substituteShortcut || offerCharacterFont || paragraphRecovery || previewTransferredParagraph || neighborRecoveryShortcut || selectCharacterShortcut;
  const retryPreviewShortcut = !alternatePreviewShortcut && canSubmitDraft && hasPreview && !previewReady && !!checkedPreview.current?.candidate.renderEdited;
  const newPreviewShortcut = !alternatePreviewShortcut && !retryPreviewShortcut;
  const recoveryReason=message!==lineError&&(paragraphRecovery||neighborRecovery||offerSubstitute||offerCharacterFont||refusals.length)?lineError:null;
  const cancel = () => {
    if(suspended||applying.current)return;
    if(onCancelParagraphSetup){
      onCancelParagraphSetup();
      const selection=returnSelection.current;
      returnSelection.current=null;
      const input=inputRef.current;
      input?.focus({preventScroll:true});
      if(selection)input?.setSelectionRange(selection.start,selection.end,selection.direction);
    }else if(!busy){
      automaticPreview.consume();
      invalidatePreview();
      onCancel();
    }
  };
  const requestPreview=async(manual=false)=>{
    if(!canPreview||!onPreview||applying.current)return;
    if(manual){
      previewPosition.current.original=false;
      if(document.activeElement===shortcuts.previewButton.current)inputRef.current?.focus({preventScroll:true});
    }
    automaticPreview.consume();setPasteError(null);
    resetPreview();const token=previewGeneration.current,controller=new AbortController();
    previewController.current=controller;
    setPreviewing(true);setPendingPreviews(count=>count+1);onDraftChange?.();
    const releaseFont=font?holdCustomFont(font.id):null;let received:TextPagePreview|undefined;
    try{
      received=await onPreview(replacement,font?.id,controller.signal);
      if(!alive.current||token!==previewGeneration.current)return;
      if((typeof received.url!=='string'||!received.url)&&!received.renderError)throw new Error('The edited page could not be rendered.');
      checkedPreview.current={text:replacement,fontId:font?.id,candidate:received};setHasPreview(true);received=undefined;
      const input=inputRef.current,focused=document.activeElement;
      if(input&&!input.closest("[hidden]")&&(focused===shortcuts.previewButton.current||focused===input||focused===document.body))input.focus({preventScroll:true});
    }catch(cause){if(alive.current&&token===previewGeneration.current)setPreviewError(cause instanceof Error?cause.message:String(cause));}
    finally{
      if(alive.current&&token===previewGeneration.current&&document.activeElement===stopRenderButton.current){
        inputRef.current?.focus({preventScroll:true});
      }
      try{await received?.release().catch(()=>{});await releaseFont?.();}
      finally{
        if(alive.current){
          setPendingPreviews(count=>count-1);
          if(token===previewGeneration.current)setPreviewing(false);
        }
      }
    }
  };
  const automaticPreview=usePreviewQueue(!!onPreview,canPreview,requestPreview);
  const stopPreview=()=>{
    if(!pendingEditedPreview||busy||suspended||applying.current)return;
    automaticPreview.consume();
    invalidatePreview();
    inputRef.current?.focus({preventScroll:true});
  };
  const replacementSelection = (): ExistingTextDraft["selection"] => {
    const input=inputRef.current;
    return Object.freeze({
      start: input?.selectionStart ?? 0,
      end: input?.selectionEnd ?? 0,
      direction: input?.selectionDirection === "backward" ? "backward" : "forward",
    });
  };
  const openFontPicker = () => {
    if (busy || suspended) return;
    returnSelection.current = replacementSelection();
    recoveringFont.current=offerSubstitute||(!run.supported&&!font);
    setPickerOpen(true);
  };
  const snapshotDraft=(paste?:ParagraphPaste):ExistingTextDraft=>{
    const copied=font?{...font,coverage:font.coverage.map(range=>Object.freeze([...range]) as [number,number]),...(font.shapedCoverage?{shapedCoverage:font.shapedCoverage.map(range=>Object.freeze([...range]) as [number,number])}:{})}:null;
    if(copied){Object.freeze(copied.coverage);if(copied.shapedCoverage)Object.freeze(copied.shapedCoverage);Object.freeze(copied);}
    return Object.freeze({originalText,replacement:paste?.replacement??replacement,selection:paste?.selection??replacementSelection(),font:copied});
  };
  const editParagraph=(paste?:ParagraphPaste,previewOnOpen=false,preferAnchorOnOverlap=false)=>{
    if(paragraphHandoffBlocked||composition.isComposing()||paragraphDraftTooLong)return;
    automaticPreview.consume();
    setPasteError(null);
    returnSelection.current=replacementSelection();
    if(!checkedPreview.current||(!paste&&!previewReady))invalidatePreview();
    const draft=snapshotDraft(paste);
    if(previewOnOpen)onEditParagraph?.(preferAnchorOnOverlap?Object.freeze({...draft,preferAnchorOnOverlap:true}):draft,true);
    else onEditParagraph?.(draft);
  };
  const editTogether=()=>{
    if(busy||suspended||composing||font||paragraphInsertion)return;
    automaticPreview.consume();
    const draft=snapshotDraft();
    if(!previewReady)invalidatePreview();
    returnSelection.current=draft.selection;
    if(isTextEditNeighborRefusal(lineError))onEditTogether?.(draft,true);
    else onEditTogether?.(draft);
  };
  const reviewRemoval=()=>{
    if(!offerRemoval||busy||suspended||composing||applying.current)return;
    returnSelection.current=replacementSelection();
    automaticPreview.consume();
    invalidatePreview();
    onReviewRemoval?.();
  };
  const discardInsertion=()=>{
    if(busy||suspended||!paragraphInsertion)return;
    const previous=paragraphInsertion.before;setPendingInsertion(null);setPasteError(null);
    onDraftChange?.();
    inputRef.current?.focus({preventScroll:true});inputRef.current?.setSelectionRange(previous.start,previous.end,previous.direction);
  };
  const stageParagraphInsertion=(input:HTMLInputElement,text:string,lineBreak=false)=>{
    const before={start:input.selectionStart??0,end:input.selectionEnd??0,direction:input.selectionDirection??"none"};
    try{
      const prepared=prepareParagraphPaste(replacement,before,text);
      onCancelParagraphSetup?.();
      setPendingInsertion({owner:run,text:replacement,before,prepared,lineBreak});onDraftChange?.();
      if(lineBreak)editParagraph(prepared);
      else{
        automaticPreview.consume();
        if(!checkedPreview.current)invalidatePreview();
        setPasteError(null);
      }
    }catch(cause){setPasteError(cause instanceof Error?cause.message:String(cause));}
  };
  // Keep the input and its native typing history attached while the picker has focus.
  return <><Modal active={!suspended&&!pickerOpen} title="Edit existing text" onClose={cancel} onEscape={paragraphInsertion&&!busy?discardInsertion:pendingEditedPreview&&!busy?stopPreview:cancel} onKeyDown={shortcuts.onKeyDown} className={`existing-text-dialog${hasPreview?" has-page-preview":""}`} initialFocusRef={editable ? inputRef : undefined}>
    <form aria-busy={busy||previewing} onSubmit={event => { event.preventDefault(); submit(); }}>
      <div className="existing-text-preview-body">
      <div className="existing-text-fields">
        <p className="existing-text-font">{run.fontDisplayName??run.fontName} · {Number(displayFontSize.toFixed(2))} pt</p>
        {run.objectPath && <p>Only this occurrence will change. Other copies of this text stay as they are.</p>}
        {editable ? <>
          <label>Replacement text<input ref={inputRef} type="text" {...composition.input} maxLength={MAX_SINGLE_LINE_TEXT_BYTES} readOnly={draftReadOnly}
            aria-describedby={`${hintId}${paragraphInsertion?` ${pasteHintId}`:""}${message ? ` ${errorId}` : ""}`} aria-invalid={!!message}
            onKeyDown={event=>{
              if(composing||!isParagraphBreakShortcut(event.nativeEvent))return;
              event.preventDefault();
              if(canTransferDraft&&!event.repeat&&!busy&&!suspended&&!pickerOpen&&!paragraphSetupAtCapacity&&!paragraphInsertion&&!applying.current){
                stageParagraphInsertion(event.currentTarget,"\n",true);
              }
            }}
            onPaste={event => {
              if(draftReadOnly){event.preventDefault();return;}
              const text=event.clipboardData.getData("text/plain");
              const input=event.currentTarget,tooLong=singleLinePasteExceedsLimit(input,text),lineBreak=hasParagraphLineBreak(text);
              if(canTransferDraft&&lineBreak){
                event.preventDefault();
                stageParagraphInsertion(input,text);
              }else if(lineBreak||/[\u0000-\u001f\u007f-\u009f]/.test(text)){event.preventDefault();setPasteError("Use a single line without control characters.");}
              else if(tooLong){event.preventDefault();setPasteError(SINGLE_LINE_LENGTH_ERROR);}
              else if(text){resetPreview();setPendingInsertion(null);setPasteError(null);}
            }} />
          </label>
          <p id={hintId}>Longer text can extend into available space at the same size and position. Folio checks page edges and nearby source text and graphics; the page does not reflow.{canTransferDraft&&" Press Shift+Enter to add a line break in the paragraph editor."}</p>
        </> : <><p className="existing-text-original">{run.text}</p><p>{run.reason ?? "This text cannot be edited safely with its original font and layout."}</p></>}
        {paragraphInsertion&&<div>
          <p id={pasteHintId} role="status">{paragraphInsertion.lineBreak
            ? "The line break is ready to open in the paragraph editor."
            : "The pasted text has line breaks. Use Paste as paragraph to keep them."}</p>
          <button type="button" className="existing-text-original-button" disabled={busy} onClick={discardInsertion}>{paragraphInsertion.lineBreak?"Discard line break":"Discard paste"}</button>
        </div>}
        {canSubstitute&&!run.supported&&!font&&<>
          {run.reason&&<p>{run.reason}</p>}
          <p>Choose a substitute font to edit this text.</p>
        </>}
        {run.isEmbedded && <p>The embedded font may contain only some characters.</p>}
        {!canSubstitute && (run.fontSubstitutionReason
          ? <p>{run.fontSubstitutionReason}</p>
          : run.isEmbedded && run.objectPath && <p>Font substitution is not available for this occurrence.</p>)}
        {canSubstitute && <div className="existing-text-font-choice">
          <div><span>Replacement font</span><strong>{font?.name ?? "Original PDF font"}</strong></div>
          {!offerSubstitute && <button type="button" className="button" disabled={busy||suspended} onClick={openFontPicker}>Choose substitute font…</button>}
          {font && <>
            <p className="existing-text-preview" aria-label="Replacement font preview" style={{fontFamily:customFontState(font.id)?.family,fontSize:Math.min(28,Math.max(16,displayFontSize)),fontKerning:"none",fontVariantLigatures:"none",fontSynthesis:"none",whiteSpace:paragraphInsertion?"pre-wrap":undefined}}>{invalid ? "Update the replacement text to preview this font." : activeText}</p>
            <button type="button" className="existing-text-original-button" disabled={busy} onClick={useOriginal}>Use original font</button>
          </>}
        </div>}
        {message && <p id={errorId} className="existing-text-error" role="alert">{message}{recoveryReason&&<><br/>{recoveryReason}</>}</p>}
        {offerSubstitute && <div><button type="button" className="button" aria-describedby={errorId} disabled={busy||suspended}
          ref={substituteShortcut?shortcuts.previewButton:undefined} aria-keyshortcuts={substituteShortcut?"Control+Enter":undefined} title={substituteShortcut?"Ctrl+Enter":undefined}
          onClick={openFontPicker}>Choose substitute font…</button></div>}
        {refusals.length>0 && <button type="button" className="button" aria-describedby={errorId} disabled={busy||suspended||composing}
          ref={selectCharacterShortcut?shortcuts.previewButton:undefined} aria-keyshortcuts={selectCharacterShortcut?"Control+Enter":undefined} title={selectCharacterShortcut?"Ctrl+Enter":undefined} onClick={()=>{
          const field=inputRef.current;
          const next=nextRefusedGrapheme(refusals,field?.selectionEnd??0);
          if(!field||!next)return;
          field.focus({preventScroll:true});
          field.setSelectionRange(next.index,next.index+next.segment.length);
        }}>{refusals.length===1?"Select unsupported character":"Select next occurrence"}</button>}
        {offerCharacterFont && <div><button ref={shortcuts.previewButton} aria-keyshortcuts="Control+Enter" title="Ctrl+Enter" type="button" className="button" aria-describedby={errorId} disabled={paragraphHandoffBlocked} onClick={()=>editParagraph(undefined,true)}>Change font for individual characters…</button></div>}
        {paragraphRecovery && <div><button ref={neighborRecoveryShortcut?undefined:shortcuts.previewButton} aria-keyshortcuts={neighborRecoveryShortcut?undefined:"Control+Enter"} title={neighborRecoveryShortcut?undefined:"Ctrl+Enter"} type="button" className="button" aria-describedby={errorId} disabled={paragraphHandoffBlocked} onClick={()=>editParagraph(undefined,true,isTextEditNeighborRefusal(lineError))}>{paragraphRecovery}</button></div>}
        {font&&onEditTogether&&!run.objectPath&&<p>Edit together keeps the original font. Use original font, or Edit paragraph to keep your chosen substitute.</p>}
        {previewing&&!hasPreview&&<><p role="status">Rendering page preview… You can keep editing.</p>
          <button ref={stopRenderButton} type="button" className="button" disabled={busy} onClick={stopPreview}>Stop preview</button></>}
        {requiresFontPreview&&!previewing&&!hasPreview&&!message&&<p role="status">A page preview is required for this font change.</p>}
        {canApply&&onPreview&&!canPreview&&<p role="status">Waiting for earlier previews to finish. You can still apply your changes.</p>}
        {onEditParagraph&&paragraphSetupAtCapacity&&!busy&&<p role="status">Waiting for earlier paragraph checks to finish.</p>}
      </div>
      {hasPreview&&checkedPreview.current&&<TextPageComparison key={previewGeneration.current}
        candidate={checkedPreview.current.candidate} previewPage={previewPage} bounds={run.bounds} position={previewPosition} busy={busy||suspended}
        canLoadImage={pendingPreviews<maxPendingPreviews}
        retryShortcut={retryPreviewShortcut?shortcuts.previewButton:undefined}
        onEditedReady={setPreviewReady}
        onStopPreview={stopPreview}
        onDiscardPreview={()=>{resetPreview();inputRef.current?.focus({preventScroll:true});}}
        onImagePendingChange={delta=>{if(alive.current)setPendingPreviews(count=>count+delta);}}/>}
      </div>
      <footer className="dialog-actions">
        {editable&&onPreview&&<label><input type="checkbox" checked={automaticPreview.automatic} disabled={busy||suspended} onChange={event=>automaticPreview.setAutomatic(event.target.checked)}/>Preview as you edit</label>}
        {onPreview&&<button ref={newPreviewShortcut?shortcuts.previewButton:undefined} aria-keyshortcuts={newPreviewShortcut?"Control+Enter":undefined} title={newPreviewShortcut?"Ctrl+Enter":undefined} type="button" className="button" disabled={!canPreview} onClick={()=>void requestPreview(true)}>Preview on page</button>}
        {onEditParagraph && !paragraphRecovery && !offerCharacterFont && <button ref={previewTransferredParagraph?shortcuts.previewButton:undefined} aria-keyshortcuts={previewTransferredParagraph?"Control+Enter":undefined} title={previewTransferredParagraph?"Ctrl+Enter":undefined} type="button" className="button" disabled={paragraphHandoffBlocked||paragraphDraftTooLong} onClick={()=>editParagraph(paragraphInsertion?.prepared,previewTransferredParagraph)}>{paragraphInsertion?.lineBreak?"Continue in paragraph…":paragraphInsertion?"Paste as paragraph":"Edit paragraph…"}</button>}
        {onEditTogether && !run.objectPath && <button ref={neighborRecoveryShortcut?shortcuts.previewButton:undefined} aria-keyshortcuts={neighborRecoveryShortcut?"Control+Enter":undefined} title={neighborRecoveryShortcut?"Ctrl+Enter":undefined} aria-describedby={neighborRecovery?errorId:undefined} type="button" className="button" disabled={busy||suspended||composing||!!paragraphInsertion||!!font} onClick={editTogether}>{neighborRecovery?"Check with nearby text piece…":"Edit together…"}</button>}
        {offerRemoval&&<button type="button" className="button" disabled={busy||suspended||composing} onClick={reviewRemoval}>Review removal…</button>}
        <button type="button" className="button" disabled={busy&&!onCancelParagraphSetup} onClick={cancel}>{onCancelParagraphSetup?"Cancel paragraph setup":"Cancel"}</button>
        {editable && <button ref={shortcuts.applyButton} aria-keyshortcuts={onPreview?"Control+Shift+Enter":undefined} title={onPreview?"Ctrl+Shift+Enter after preview":undefined} type="submit" className="button primary" disabled={!canApply}>{busy ? "Applying…" : "Apply changes"}</button>}
      </footer>
    </form>
  </Modal>
  {pickerOpen&&!suspended&&<FontPicker sourceFontName={run.fontDisplayName??run.fontName} text={activeText} textErrorMessage={paragraphInsertion?pastedFontError:undefined} currentFontId={currentFontRefused?undefined:font?.id}
    previewSourceMatch={offerSubstitute&&(!invalid||currentFontRefused)}
    title="Choose a substitute font" description="Preview a font for this replacement. Your PDF changes only when you apply the text edit."
    onChoose={chooseFont} onClose={()=>setPickerOpen(false)}/>}
  </>;
}
