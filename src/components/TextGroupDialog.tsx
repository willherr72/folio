import {useEffect, useId, useLayoutEffect, useMemo, useRef, useState} from "react";
import type {EditableTextRun, PagePlan, TextGroupPreview} from "../editor/types";
import {Modal,type ModalFocusOrigin} from "./Modal";
import {FontPicker} from "./FontPicker";
import type {FontInfo} from "../editor/custom-fonts";
import {followingGroupPiece,ownGroupPreview,resizeGroupDraft,transferGroupDraft,type GroupDraft} from "../editor/group-draft";
import {isBoundedParagraphText,isTextEditFontRefusal,isTextEditLayoutRefusal,isTextEditPreservationRefusal,uniqueRefusedGrapheme,PARAGRAPH_DRAFT_LENGTH_ERROR,PARAGRAPH_ONLY_DRAFT_HINT,type ExistingTextDraft} from "../editor/paragraph-draft";
import {MAX_PARAGRAPH_TEXT_BYTES} from "../editor/styled-paragraph";
import {MAX_SINGLE_LINE_LENGTH,SINGLE_LINE_LENGTH_ERROR,hasParagraphLineBreak,isParagraphBreakShortcut,prepareParagraphPaste,singleLinePasteExceedsLimit,type ParagraphPaste} from "../editor/paragraph-paste";
import {TextPageComparison,type TextPagePreview,type TextPreviewPosition} from "./TextPageComparison";
import {usePreviewQueue} from "./usePreviewQueue";
import {usePreviewCommitShortcuts} from "./usePreviewCommitShortcuts";
import "./existing-text.css";

interface TextGroupDialogProps {
  anchor: EditableTextRun;
  runs: EditableTextRun[];
  busy: boolean;
  error: string | null;
  paragraphSetupError?: string | null;
  loading?: boolean;
  onInspect(indices: number[]): Promise<TextGroupPreview>;
  onApply(preview: TextGroupPreview, replacement: string): void | Promise<void>;
  onPreview?(group:TextGroupPreview,replacement:string,signal:AbortSignal):Promise<TextPagePreview>;
  previewPage?:Pick<PagePlan,"width"|"height"|"rotation"|"crop">;
  onEditParagraph?(group:TextGroupPreview,draft:ExistingTextDraft,previewOnOpen?:boolean):void;
  onWrapOriginalDraft?():void;
  onReviewRemoval?(group:TextGroupPreview):void;
  onCancelParagraphSetup?():void;
  paragraphSetupAtCapacity?:boolean;
  suspended?:boolean;
  onDraftChange?(): void;
  onCancel(): void;
  onBack?(): void;
  initialDraft?: ExistingTextDraft;
  suggestNext?: boolean;
  fallbackFocus?: ModalFocusOrigin | null;
}

export function TextGroupDialog({anchor,runs,busy,error,paragraphSetupError,loading=false,onInspect,onApply,onPreview,previewPage,onEditParagraph,onWrapOriginalDraft,onReviewRemoval,onCancelParagraphSetup,paragraphSetupAtCapacity=false,suspended=false,onDraftChange,onCancel,onBack,initialDraft,suggestNext=false,fallbackFocus}: TextGroupDialogProps) {
  const [explicitSelection,setSelected]=useState<number[]|null>(null);
  const suggestedNext=useMemo(()=>suggestNext&&!loading?followingGroupPiece(anchor,runs):undefined,[anchor,runs,suggestNext,loading]);
  const selected=explicitSelection??(suggestedNext===undefined?[anchor.objectIndex]:[anchor.objectIndex,suggestedNext]);
  const [preview,setPreview]=useState<TextGroupPreview|null>(null);
  const [replacement,setReplacement]=useState("");
  const [checking,setChecking]=useState(false);
  const [checkError,setCheckError]=useState<string|null>(null);
  const [adjustmentError,setAdjustmentError]=useState<string|null>(null);
  const [draftResetAvailable,setDraftResetAvailable]=useState(false);
  const [pasteError,setPasteError]=useState<string|null>(null);
  const [paragraphInsertion,setParagraphInsertion]=useState<{prepared:ParagraphPaste;before:GroupDraft["selection"];lineBreak:boolean}|null>(null);
  const [pickerOpen,setPickerOpen]=useState(false);
  const request=useRef(0);
  const renderGeneration=useRef(0);
  const previewController=useRef<AbortController|null>(null);
  const rendering=useRef(false);
  const checkedPage=useRef<TextPagePreview|null>(null);
  const previewPosition=useRef<TextPreviewPosition>({zoomed:false});
  const [pageUrl,setPageUrl]=useState<string|null>(null);
  const [pageReady,setPageReady]=useState(false);
  const [needsAdjustedPreview,setNeedsAdjustedPreview]=useState(false);
  const shortcuts=usePreviewCommitShortcuts(pageReady);
  const [pendingRender,setPendingRender]=useState<number|null>(null);
  const [composing,setComposing]=useState(false);
  const [pendingImages,setPendingImages]=useState(0);
  const previewBounds=useMemo(()=>{
    if(!preview)return;
    const bounds=runs.filter(run=>preview.objectIndices.includes(run.objectIndex)).map(run=>run.bounds);
    if(bounds.length!==preview.objectIndices.length)return;
    const x=Math.min(...bounds.map(rect=>rect.x)),y=Math.min(...bounds.map(rect=>rect.y));
    return {x,y,width:Math.max(...bounds.map(rect=>rect.x+rect.width))-x,
      height:Math.max(...bounds.map(rect=>rect.y+rect.height))-y};
  },[preview,runs]);
  const alive=useRef(true);
  const applying=useRef(false);
  const input=useRef<HTMLInputElement>(null);
  const cancelAdjustmentButton=useRef<HTMLButtonElement>(null);
  const stopCheckButton=useRef<HTMLButtonElement>(null);
  const restoreCheckFocus=useRef(false);
  const checkedDraft=useRef<{indices:readonly number[];text:string;draft:GroupDraft}|null>(null);
  const desiredSelection=useRef<GroupDraft["selection"]|null>(null);
  const adjusting=!!preview&&(selected.length!==preview.objectIndices.length
    ||selected.some((index,position)=>index!==preview.objectIndices[position]));
  const checkingSelection=!preview||adjusting;
  const hintId=useId();
  const errorId=useId();
  const pasteHintId=useId();
  const releasePage=()=>{
    renderGeneration.current++;
    previewController.current?.abort();previewController.current=null;
    const previous=checkedPage.current;
    checkedPage.current=null;
    void previous?.release().catch(()=>{});
  };
  const clearPage=()=>{releasePage();setPageUrl(null);setPageReady(false);};
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false;request.current++;releasePage();};},[]);
  useLayoutEffect(()=>{if(suspended&&!pageReady)clearPage();},[suspended]);
  useLayoutEffect(()=>{
    if(suspended)return;
    if(checking&&!adjusting)stopCheckButton.current?.focus({preventScroll:true});
    else if(restoreCheckFocus.current){
      restoreCheckFocus.current=false;
      shortcuts.previewButton.current?.focus({preventScroll:true});
    }
  },[checking,adjusting,suspended]);
  useEffect(()=>{
    if(!preview||suspended||pickerOpen||adjusting)return;
    const range=desiredSelection.current;
    input.current?.focus({preventScroll:true});
    if(range)input.current?.setSelectionRange(range.start,range.end,range.direction);
    else input.current?.select();
  },[preview,suspended,pickerOpen,adjusting]);
  const currentSelection=():GroupDraft["selection"]=>({
    start:input.current?.selectionStart??0,
    end:input.current?.selectionEnd??0,
    direction:input.current?.selectionDirection==="backward"?"backward":"forward",
  });
  const remember=()=>{
    if(!preview)return;
    checkedDraft.current={indices:preview.objectIndices,text:preview.text,draft:Object.freeze({replacement,selection:Object.freeze(currentSelection())})};
  };
  const ordered=[...runs].sort((a,b)=>a.objectIndex-b.objectIndex);
  const anchorPosition=ordered.findIndex(run=>run.objectIndex===anchor.objectIndex);
  const nearby=anchorPosition<0 ? [anchor] : ordered.slice(Math.max(0,anchorPosition-8),anchorPosition+9);
  const consecutive=selected.every((index,position)=>position===0 || index===selected[position-1]+1);
  const canCheck=!busy && !suspended && !loading && !checking && selected.length>=2 && consecutive;
  const invalidText=!replacement.trim() ? "Enter replacement text."
    : /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(replacement) ? "Use a single line without control characters." : null;
  const exceedsLineLimit=replacement.length>MAX_SINGLE_LINE_LENGTH;
  const withinParagraphLimit=isBoundedParagraphText(replacement);
  const paragraphOnly=!!onEditParagraph&&!invalidText&&exceedsLineLimit&&withinParagraphLimit;
  const invalid=invalidText ?? (onEditParagraph&&!withinParagraphLimit ? PARAGRAPH_DRAFT_LENGTH_ERROR
    : exceedsLineLimit ? SINGLE_LINE_LENGTH_ERROR : null);
  const lineError=checkError ?? error;
  const offerRemoval=!!onReviewRemoval&&!!preview?.text&&!adjusting&&!paragraphInsertion&&replacement==="";
  const message=checking ? null : adjusting ? adjustmentError
    : pasteError ?? paragraphSetupError ?? lineError ?? (!offerRemoval && !paragraphOnly && preview && replacement!==preview.text ? invalid : null);
  const renderingCurrent=pendingRender===renderGeneration.current;
  const pendingEditedPreview=renderingCurrent||(!!pageUrl&&!pageReady);
  const paragraphSetupAvailable=!busy&&!checking&&!suspended&&!adjusting&&!paragraphSetupAtCapacity;
  const draftReadOnly=checking||suspended||adjusting||(busy&&!onCancelParagraphSetup);
  const validLine=!!preview&&!preview.lineEditRefusal&&!renderingCurrent&&!composing&&!invalid;
  const validParagraphDraft=!!preview&&!renderingCurrent&&!composing&&!invalidText&&withinParagraphLimit;
  const canEdit=validLine&&!busy&&!checking&&!suspended&&!adjusting&&!paragraphInsertion&&replacement!==preview.text;
  const canEditParagraph=!!preview&&paragraphSetupAvailable&&(!!paragraphInsertion||validParagraphDraft);
  const fontRefused=!!preview&&!adjusting&&!paragraphInsertion&&!invalid&&replacement!==preview.text&&isTextEditFontRefusal(lineError);
  const layoutRefused=isTextEditLayoutRefusal(lineError);
  const preservationRefused=isTextEditPreservationRefusal(lineError);
  const canSubmitDraft=canEdit&&!fontRefused&&!layoutRefused&&!preservationRefused;
  const canApply=canSubmitDraft&&(pageReady||(!needsAdjustedPreview&&!checkedPage.current));
  const canPreview=canSubmitDraft&&pendingRender===null;
  const paragraphRecovery=preview&&!adjusting&&onEditParagraph&&!paragraphInsertion&&!invalid&&replacement!==preview.text
    ? layoutRefused?"Wrap in paragraph…":preservationRefused?"Try in paragraph…":null
    : null;
  const offerSubstitute=!!onEditParagraph&&fontRefused;
  const refusedGrapheme=fontRefused&&!checking ? uniqueRefusedGrapheme(replacement,lineError) : undefined;
  const previewParagraph=!!paragraphRecovery||!!onEditParagraph&&!offerSubstitute&&!!preview&&(!!paragraphInsertion
    ||(paragraphOnly||!!preview.lineEditRefusal)&&!invalidText&&withinParagraphLimit&&replacement!==preview.text);
  const selectCharacterShortcut=!!refusedGrapheme&&!offerSubstitute&&!previewParagraph;
  const alternatePreviewShortcut=offerSubstitute||previewParagraph||selectCharacterShortcut;
  const recoveryReason=message!==lineError&&(paragraphRecovery||offerSubstitute||refusedGrapheme)?lineError:null;
  const invalidateSelectionCheck=()=>{
    request.current++;
    setChecking(false);setAdjustmentError(null);
    setDraftResetAvailable(false);
  };
  const toggle=(index:number)=>{
    if(busy || suspended || applying.current || index===anchor.objectIndex)return;
    if(!selected.includes(index) && selected.length>=8)return;
    if(!adjusting&&preview){
      remember();
      desiredSelection.current=checkedDraft.current!.draft.selection;
    }
    automaticPreview.consume();setComposing(false);
    if(!pageReady)clearPage();
    invalidateSelectionCheck();
    if(!preview){setCheckError(null);setPasteError(null);onDraftChange?.();}
    setSelected(value=>{
      const indices=value??selected;
      return indices.includes(index) ? indices.filter(item=>item!==index) : [...indices,index].sort((a,b)=>a-b);
    });
  };
  const cancelAdjustment=()=>{
    if(!preview||!adjusting||busy||suspended||applying.current)return;
    invalidateSelectionCheck();
    setSelected([...preview.objectIndices]);
  };
  const stopCheck=()=>{
    if(!checking||adjusting||busy||suspended)return;
    if(preview){
      const range=checkedDraft.current?.draft.selection;
      input.current?.focus({preventScroll:true});
      if(range)input.current?.setSelectionRange(range.start,range.end,range.direction);
    }else restoreCheckFocus.current=true;
    invalidateSelectionCheck();
  };
  const check=async(discardDraft=false)=>{
    if(!canCheck||applying.current)return;
    if(adjusting&&paragraphInsertion){
      setAdjustmentError("Cancel the adjustment to use or discard the pending paragraph insertion first.");
      return;
    }
    if(adjusting)cancelAdjustmentButton.current?.focus({preventScroll:true});
    else remember();
    const indices=[...selected];
    automaticPreview.consume();setComposing(false);
    // Leave the comparison visible during a recheck, with editing and Apply
    // blocked until the native result confirms the same group.
    const retained=checkedPage.current?preview:null;
    if(!adjusting&&!retained)clearPage();
    const token=++request.current;setChecking(true);
    setDraftResetAvailable(false);
    if(adjusting)setAdjustmentError(null);
    try {
      const value=await onInspect([...indices]);
      if(!alive.current || token!==request.current)return;
      const result=ownGroupPreview(value,indices),previous=checkedDraft.current;
      const same=previous&&previous.indices.length===indices.length&&previous.indices.every((id,i)=>id===indices[i]);
      if(same&&previous.text!==result.text)throw new Error("The checked source text changed. Back to Edit text keeps your original draft.");
      let draft:GroupDraft|null=null;
      if(same)draft=previous.draft;
      else if(!discardDraft){
        if(previous&&previous.draft.replacement!==previous.text){
          const resized=resizeGroupDraft(previous,runs,result);
          if(!resized){
            if(adjusting)setAdjustmentError("The new selection cannot keep this draft. Cancel the adjustment to keep editing it, or discard the draft and check the selection.");
            else{
              restoreCheckFocus.current=true;
              setCheckError("The new selection cannot keep this draft. Recheck the previous selection to keep editing it, or discard the draft and check the selection.");
            }
            setDraftResetAvailable(true);
            return;
          }
          draft=resized;
        }else if(!previous&&initialDraft&&initialDraft.replacement!==initialDraft.originalText)draft=transferGroupDraft(anchor,runs,result,initialDraft);
      }
      if(!same){
        clearPage();
        setNeedsAdjustedPreview(!!draft&&!!previous&&!!onPreview);
        previewPosition.current={zoomed:false};
        setParagraphInsertion(null);
      }else if(retained&&(retained.fontName!==result.fontName||retained.fontSize!==result.fontSize||
        retained.fontDisplayName!==result.fontDisplayName||retained.displayFontSize!==result.displayFontSize||
        retained.lineEditRefusal!==result.lineEditRefusal))clearPage();
      setPasteError(null);setCheckError(null);onDraftChange?.();
      desiredSelection.current=draft?.selection??null;
      checkedDraft.current={indices:result.objectIndices,text:result.text,draft:draft??{replacement:result.text,selection:{start:0,end:result.text.length,direction:"forward"}}};
      setPreview(result);setReplacement(draft?.replacement??result.text);
    } catch(error) {
      if(alive.current && token===request.current){
        const message=error instanceof Error ? error.message : String(error);
        if(adjusting)setAdjustmentError(message);
        else{restoreCheckFocus.current=true;clearPage();setPreview(null);setPasteError(null);setCheckError(message);onDraftChange?.();}
      }
    } finally {if(alive.current && token===request.current)setChecking(false);}
  };
  const cancel=()=>{
    if(suspended||applying.current)return;
    if(onCancelParagraphSetup){onCancelParagraphSetup();input.current?.focus({preventScroll:true});return;}
    if(busy)return;
    automaticPreview.consume();request.current++;setChecking(false);onCancel();
  };
  const back=()=>{if(busy||applying.current)return;automaticPreview.consume();request.current++;setChecking(false);onBack?.();};
  // Until a group accepts the draft, the single-line editor still owns it.
  const dismiss=suggestNext&&!preview&&onBack?back:cancel;
  const reviewRemoval=()=>{
    if(!offerRemoval||!preview||busy||checking||suspended||composing||applying.current)return;
    desiredSelection.current=currentSelection();
    automaticPreview.consume();clearPage();
    onReviewRemoval?.(preview);
  };
  const editParagraph=(font:FontInfo|null=null,prepared=paragraphInsertion?.prepared,previewOnOpen=previewParagraph)=>{
    if(!preview||!paragraphSetupAvailable||(!prepared&&!validParagraphDraft)||!onEditParagraph||applying.current){
      if(font)throw new Error("The group changed. Check the selection before choosing a font again.");
      return;
    }
    if(!font)remember();
    const draft=checkedDraft.current!.draft;
    desiredSelection.current=draft.selection;
    automaticPreview.consume();if(!checkedPage.current)clearPage();setPasteError(null);
    const transfer={...(prepared??draft),originalText:preview.text,font};
    if(font||previewOnOpen||(!prepared&&offerSubstitute))onEditParagraph(preview,transfer,true);
    else onEditParagraph(preview,transfer);
  };
  const openFontPicker=()=>{
    if(!canEditParagraph||applying.current)return;
    remember();desiredSelection.current=checkedDraft.current!.draft.selection;
    automaticPreview.consume();setPickerOpen(true);
  };
  const discardInsertion=()=>{
    if(busy||checking||suspended||!paragraphInsertion)return;
    const {before}=paragraphInsertion;
    setParagraphInsertion(null);setPasteError(null);
    onDraftChange?.();
    input.current?.focus({preventScroll:true});
    input.current?.setSelectionRange(before.start,before.end,before.direction);
  };
  const stageParagraphInsertion=(text:string,lineBreak=false)=>{
    const before=currentSelection();
    try{
      const prepared=prepareParagraphPaste(replacement,before,text);
      onCancelParagraphSetup?.();
      setParagraphInsertion({prepared,before,lineBreak});onDraftChange?.();
      if(lineBreak)editParagraph(null,prepared,false);
      else{automaticPreview.consume();if(!checkedPage.current)clearPage();setPasteError(null);}
    }catch(error){setPasteError(error instanceof Error?error.message:String(error));}
  };
  const renderPage=async(manual=false)=>{
    if(!canPreview || !preview || !onPreview || rendering.current || applying.current)return;
    if(manual){
      previewPosition.current.original=false;
      if(document.activeElement===shortcuts.previewButton.current)input.current?.focus({preventScroll:true});
    }
    automaticPreview.consume();clearPage();setPasteError(null);setCheckError(null);onDraftChange?.();
    const token=renderGeneration.current,controller=new AbortController();
    previewController.current=controller;
    rendering.current=true;setPendingRender(token);
    let candidate:TextPagePreview|undefined;
    try {
      candidate=await onPreview(preview,replacement,controller.signal);
      if(!alive.current || token!==renderGeneration.current)return;
      if(typeof candidate.url!=='string'||!candidate.url)throw new Error('The edited page could not be rendered.');
      checkedPage.current=candidate;setPageUrl(candidate.url);candidate=undefined;
    } catch(error) {
      if(alive.current && token===renderGeneration.current)setCheckError(error instanceof Error ? error.message : String(error));
    } finally {
      await candidate?.release().catch(()=>{});
      rendering.current=false;
      if(alive.current)setPendingRender(null);
    }
  };
  const automaticPreview=usePreviewQueue(!!onPreview,canPreview&&!pickerOpen,renderPage);
  const stopPreview=()=>{
    if(!pendingEditedPreview||busy||checking||adjusting||suspended||applying.current)return;
    automaticPreview.consume();
    clearPage();
    input.current?.focus({preventScroll:true});
  };
  const submit=async()=>{
    if(!canApply || !preview || applying.current)return;
    applying.current=true;automaticPreview.consume();
    setPasteError(null);setCheckError(null);
    try {if(checkedPage.current)await checkedPage.current.apply();else await onApply(preview,replacement);}
    catch(error) {if(alive.current)setCheckError(error instanceof Error ? error.message : String(error));}
    finally {applying.current=false;}
  };
  return <><Modal active={!suspended&&!pickerOpen} fallbackFocus={fallbackFocus} title="Edit text together" className={`existing-text-dialog${pageUrl&&!adjusting?" has-page-preview":""}`} onClose={dismiss} onEscape={adjusting?cancelAdjustment:checking?stopCheck:paragraphInsertion&&!busy?discardInsertion:pendingEditedPreview&&!busy?stopPreview:dismiss} onKeyDown={shortcuts.onKeyDown}>
    <form aria-busy={busy || checking || loading || renderingCurrent} onSubmit={event=>{event.preventDefault();void submit();}}>
      <div className="existing-text-preview-body">
      <div className="existing-text-fields">
        <p>Select 2–8 consecutive pieces of the same line. Check the selection to see whether they can be edited together without changing the original layout.</p>
        {onBack&&<p>Back keeps your original edit. Changing the selection keeps edits Folio can match to the checked pieces.</p>}
        {loading ? <p role="status">Loading nearby text…</p> : <fieldset className="text-group-pieces">
          <legend>Nearby text · {selected.length} selected</legend>
          {nearby.map(run=><label key={run.objectIndex}>
            <input type="checkbox" checked={selected.includes(run.objectIndex)} disabled={busy || run.objectIndex===anchor.objectIndex || (selected.length>=8 && !selected.includes(run.objectIndex))} onChange={()=>toggle(run.objectIndex)}/>
            <span>{run.text || "(Empty text)"}</span>{run.objectIndex===anchor.objectIndex && <small>Starting piece</small>}
          </label>)}
        </fieldset>}
        {!explicitSelection&&suggestedNext!==undefined&&!preview&&<p>Folio suggested the next piece. Check the selection or change it.</p>}
        {suggestNext&&!loading&&!error&&!explicitSelection&&!preview&&suggestedNext===undefined&&<p role="status">No following piece was suggested.{nearby.length>1&&" Choose nearby text to check."}{onBack&&" Back to Edit text keeps your draft."}</p>}
        {!consecutive && <p>Select consecutive pieces, including the text between them.</p>}
        <button ref={checkingSelection?shortcuts.previewButton:undefined} aria-keyshortcuts={checkingSelection?"Control+Enter":undefined} title={checkingSelection?"Ctrl+Enter":undefined}
          type="button" className="button text-group-check" disabled={!canCheck} onClick={()=>void check()}>{checking ? "Checking selection…" : "Check selection"}</button>
        {checking&&!adjusting&&<button ref={stopCheckButton} type="button" className="button text-group-check" disabled={busy} onClick={stopCheck}>Stop check</button>}
        {adjusting&&<button ref={cancelAdjustmentButton} type="button" className="button text-group-check" disabled={busy} onClick={cancelAdjustment}>Cancel adjustment</button>}
        {draftResetAvailable&&<button type="button" className="button text-group-check" disabled={!canCheck} onClick={()=>void check(true)}>Discard draft and check selection</button>}
        {preview && <div className="text-group-draft" hidden={adjusting}>
          {preview.lineEditRefusal&&<p role="status">{preview.lineEditRefusal}{onEditParagraph&&" You can edit these pieces as a paragraph."}</p>}
          <p className="existing-text-font">{preview.fontDisplayName??preview.fontName} · {Number((preview.displayFontSize??preview.fontSize).toFixed(2))} pt</p>
          <p className="existing-text-original" aria-label="Original text">{preview.text}</p>
          <label>Replacement text<input ref={input} value={replacement} maxLength={onEditParagraph?MAX_PARAGRAPH_TEXT_BYTES:MAX_SINGLE_LINE_LENGTH} readOnly={draftReadOnly} aria-describedby={`${hintId}${paragraphInsertion ? ` ${pasteHintId}` : ""}${message ? ` ${errorId}` : ""}`} aria-invalid={!!message}
            onCompositionStart={()=>setComposing(true)} onCompositionEnd={()=>setComposing(false)}
            onKeyDown={event=>{
              if(composing||!isParagraphBreakShortcut(event.nativeEvent))return;
              event.preventDefault();
              if(onEditParagraph&&!event.repeat&&paragraphSetupAvailable&&!pickerOpen&&!paragraphInsertion&&!applying.current){
                stageParagraphInsertion("\n",true);
              }
            }}
            onChange={event=>{
              if(draftReadOnly)return;
              onCancelParagraphSetup?.();
              clearPage();setReplacement(event.target.value);setParagraphInsertion(null);setPasteError(null);setCheckError(null);automaticPreview.queueDraft();onDraftChange?.();
            }}
            onPaste={event=>{
              if(draftReadOnly){event.preventDefault();return;}
              const text=event.clipboardData.getData("text/plain");
              const tooLong=singleLinePasteExceedsLimit(event.currentTarget,text),lineBreak=hasParagraphLineBreak(text);
              if(onEditParagraph&&(lineBreak||tooLong)){
                event.preventDefault();
                stageParagraphInsertion(text);
                return;
              }
              const problem=lineBreak||/[\u0000-\u001f\u007f-\u009f]/.test(text) ? "Use a single line without control characters."
                : tooLong ? SINGLE_LINE_LENGTH_ERROR : null;
              if(problem)event.preventDefault();
              else if(text)setParagraphInsertion(null);
              setPasteError(problem);
            }}/></label>
          <p id={hintId}>{paragraphOnly
            ? PARAGRAPH_ONLY_DRAFT_HINT
            : <>The replacement uses the original font, size and starting position. Longer text can use available space; the page does not reflow.{onEditParagraph&&" Press Shift+Enter to add a line break in the paragraph editor."}</>}</p>
          {paragraphInsertion&&<div>
            <p id={pasteHintId} role="status">{paragraphInsertion.lineBreak
              ? "The line break is ready to open in the paragraph editor."
              : paragraphInsertion.prepared.replacement.includes("\n")
              ? "The pasted text has line breaks. Use Paste as paragraph to keep them."
              : "This paste exceeds the single-line limit. Use Paste as paragraph to keep the full text."}</p>
            <button type="button" className="existing-text-original-button" disabled={busy||checking} onClick={discardInsertion}>{paragraphInsertion.lineBreak?"Discard line break":"Discard paste"}</button>
          </div>}
        </div>}
        {message && <p id={errorId} className="existing-text-error" role="alert">{message}{recoveryReason&&<><br/>{recoveryReason}</>}</p>}
        {onWrapOriginalDraft&&checkError&&!preview&&!checkedDraft.current&&<button type="button" className="button" aria-describedby={errorId} disabled={!paragraphSetupAvailable} onClick={onWrapOriginalDraft}>Wrap original draft in paragraph…</button>}
        {offerSubstitute&&<div><button type="button" className="button" aria-describedby={errorId} disabled={!canEditParagraph} onClick={openFontPicker}>Choose substitute font…</button></div>}
        {offerSubstitute&&<div><button ref={shortcuts.previewButton} aria-keyshortcuts="Control+Enter" title="Ctrl+Enter" type="button" className="button" aria-describedby={errorId} disabled={!canEditParagraph} onClick={()=>editParagraph()}>Change font for individual characters…</button></div>}
        {refusedGrapheme&&<button ref={selectCharacterShortcut?shortcuts.previewButton:undefined} aria-keyshortcuts={selectCharacterShortcut?"Control+Enter":undefined} title={selectCharacterShortcut?"Ctrl+Enter":undefined}
          type="button" className="button" aria-describedby={errorId} disabled={!canEdit} onClick={()=>{
            input.current?.focus({preventScroll:true});
            input.current?.setSelectionRange(refusedGrapheme.index,refusedGrapheme.index+refusedGrapheme.segment.length);
          }}>Select unsupported character</button>}
        {renderingCurrent&&!pageUrl&&<><p role="status">Rendering page preview… You can keep editing.</p>
          <button type="button" className="button" disabled={busy||checking} onClick={stopPreview}>Stop preview</button></>}
        {canEdit&&needsAdjustedPreview&&!pageUrl&&<p role="status">Preview the adjusted group before applying.</p>}
      </div>
      {pageUrl&&checkedPage.current&&<div className="text-group-draft" hidden={adjusting}><TextPageComparison key={renderGeneration.current}
        candidate={checkedPage.current} previewPage={previewPage} bounds={previewBounds} position={previewPosition} busy={busy||checking||suspended||adjusting}
        canLoadImage={pendingImages===0}
        onEditedReady={ready=>{setPageReady(ready);if(ready)setNeedsAdjustedPreview(false);}} onStopPreview={stopPreview} onDiscardPreview={()=>{clearPage();input.current?.focus({preventScroll:true});}}
        onImagePendingChange={delta=>{if(alive.current)setPendingImages(count=>count+delta);}}/></div>}
      </div>
      <footer className="dialog-actions">{onBack&&<button type="button" className="button" disabled={busy} onClick={back}>Back to Edit text</button>}<button type="button" className="button" disabled={busy&&!onCancelParagraphSetup} onClick={cancel}>{onCancelParagraphSetup?"Cancel paragraph setup":"Cancel"}</button>
        {preview&&!adjusting&&<>
          {offerRemoval&&<button type="button" className="button" disabled={busy||checking||suspended||composing} onClick={reviewRemoval}>Review removal…</button>}
          {onPreview && <button ref={alternatePreviewShortcut?undefined:shortcuts.previewButton} aria-keyshortcuts={alternatePreviewShortcut?undefined:"Control+Enter"} title={alternatePreviewShortcut?undefined:"Ctrl+Enter"} type="button" className="button" disabled={!canPreview} onClick={()=>void renderPage(true)}>Preview on page</button>}
          {onPreview&&<label><input type="checkbox" checked={automaticPreview.automatic} disabled={busy||checking||suspended||!!preview.lineEditRefusal} onChange={event=>automaticPreview.setAutomatic(event.target.checked)}/>Preview as you edit</label>}
          {onEditParagraph && !offerSubstitute && <button ref={previewParagraph?shortcuts.previewButton:undefined} aria-keyshortcuts={previewParagraph?"Control+Enter":undefined} title={previewParagraph?"Ctrl+Enter":undefined} type="button" className="button" aria-describedby={paragraphRecovery?errorId:undefined} disabled={!canEditParagraph} onClick={()=>editParagraph()}>{paragraphInsertion?.lineBreak?"Continue in paragraph…":paragraphInsertion?"Paste as paragraph":paragraphRecovery??(previewParagraph?"Preview as paragraph…":"Edit as paragraph…")}</button>}
          <button ref={shortcuts.applyButton} aria-keyshortcuts={onPreview?"Control+Shift+Enter":undefined} title={onPreview?"Ctrl+Shift+Enter after preview":undefined} type="submit" className="button primary" disabled={!canApply}>{busy ? "Applying…" : "Apply changes"}</button>
        </>}
      </footer>
    </form>
  </Modal>{pickerOpen&&!suspended&&preview&&<FontPicker title="Choose a substitute font" text={replacement}
    sourceFontName={preview.fontDisplayName??preview.fontName}
    description="Choose a font for the grouped text. Folio will preview it in the paragraph editor before you apply the change."
    onClose={()=>setPickerOpen(false)} onChoose={font=>{editParagraph(font);setPickerOpen(false);}}/>}</>;
}
