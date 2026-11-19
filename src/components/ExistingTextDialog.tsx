import { FontPicker } from "./FontPicker";
import { customFontState, customTextError, holdCustomFont, type FontInfo } from "../editor/custom-fonts";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { EditableTextRun, PagePlan } from "../editor/types";
import { pageVisibleRect, rectVisibleOnPage, toDisplayPoint } from "../editor/geometry";
import type {ExistingTextDraft} from "../editor/paragraph-draft";
import {MAX_SINGLE_LINE_LENGTH,SINGLE_LINE_LENGTH_ERROR,prepareParagraphPaste,singleLinePasteExceedsLimit,type ParagraphPaste} from "../editor/paragraph-paste";
import { Modal } from "./Modal";
import "./existing-text.css";

const pastedFontError="The selected font cannot display all of the pasted text. Choose another font.";
const maxPendingPreviews = 2;

export interface ExistingTextDialogPreview {
  readonly url:string;
  renderOriginal?():Promise<string>;
  apply():void|Promise<void>;
  release():Promise<void>;
}

interface ExistingTextDialogProps {
  run: EditableTextRun;
  busy: boolean;
  error: string | null;
  onApply(replacement: string, fontId?: string): void | Promise<void>;
  onPreview?(replacement:string,fontId?:string):Promise<ExistingTextDialogPreview>;
  previewPage?: Pick<PagePlan,"width"|"height"|"rotation"|"crop">;
  onDraftChange?(): void;
  onEditTogether?(draft:ExistingTextDraft): void;
  suspended?: boolean;
  onEditParagraph?(draft:ExistingTextDraft): void;
  onCancelParagraphSetup?(): void;
  paragraphSetupAtCapacity?: boolean;
  onCancel(): void;
}

export function ExistingTextDialog({ run, busy, error, onApply, onPreview, previewPage, onCancel, onDraftChange, onEditTogether, onEditParagraph, onCancelParagraphSetup, paragraphSetupAtCapacity=false, suspended=false }: ExistingTextDialogProps) {
  const originalText = run.sourceText ?? run.text;
  const displayFontSize = run.displayFontSize ?? run.fontSize;
  const [replacement, setReplacement] = useState(originalText);
  const [font, setFont] = useState<FontInfo | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const fontLease = useRef<(() => Promise<void>) | null>(null);
  const applying = useRef<Promise<void> | null>(null);
  const alive = useRef(false);
  const previewGeneration=useRef(0),previewButton=useRef<HTMLButtonElement>(null);
  const checkedPreview=useRef<{text:string;fontId?:string;candidate:ExistingTextDialogPreview}|null>(null);
  const [previewUrl,setPreviewUrl]=useState<string|null>(null),[previewing,setPreviewing]=useState(false),[previewError,setPreviewError]=useState<string|null>(null);
  const [pendingPreviews,setPendingPreviews]=useState(0);
  const [previewZoom,setPreviewZoom]=useState(false);
  const previewPane=useRef<HTMLDivElement>(null);
  const originalUrl=useRef<string|null>(null);
  const [originalLoading,setOriginalLoading]=useState(false);
  const [originalError,setOriginalError]=useState(false);
  const [showOriginal,setShowOriginal]=useState(false);
  const discardOriginal=()=>{
    if(originalUrl.current?.startsWith('blob:'))URL.revokeObjectURL(originalUrl.current);
    originalUrl.current=null;
  };
  const invalidatePreview=(update=true)=>{
    previewGeneration.current++;const previous=checkedPreview.current;checkedPreview.current=null;
    if(previous)void previous.candidate.release().catch(()=>{});
    discardOriginal();
    if(update){setPreviewUrl(null);setPreviewError(null);setPreviewing(false);setPreviewZoom(false);setOriginalLoading(false);setOriginalError(false);setShowOriginal(false);}
  };
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; invalidatePreview(false); queueMicrotask(() => { if (!alive.current) {
      const release = fontLease.current; fontLease.current = null;
      void Promise.resolve(applying.current).catch(() => {}).then(() => release?.());
    } }); };
  }, []);
  useLayoutEffect(()=>{if(suspended)invalidatePreview();},[suspended]);
  const zoomAvailable=!!previewPage&&rectVisibleOnPage(run.bounds,previewPage);
  const centerPreview=()=>{
    const pane=previewPane.current;
    if(!pane)return;
    if(!previewZoom||!previewPage){pane.scrollLeft=0;pane.scrollTop=0;return;}
    const visible=pageVisibleRect(previewPage);
    const {x,y,width,height}=run.bounds;
    const center=toDisplayPoint({x:x+width/2,y:y+height/2},previewPage.width,previewPage.height,previewPage.rotation);
    pane.scrollLeft=Math.min(pane.scrollWidth-pane.clientWidth,Math.max(0,(center.x-visible.x)/visible.width*pane.scrollWidth-pane.clientWidth/2));
    pane.scrollTop=Math.min(pane.scrollHeight-pane.clientHeight,Math.max(0,(center.y-visible.y)/visible.height*pane.scrollHeight-pane.clientHeight/2));
  };
  useLayoutEffect(centerPreview,[previewUrl,previewZoom,previewPage,run.bounds]);
  const toggleOriginal=async()=>{
    const candidate=checkedPreview.current?.candidate;
    if(!candidate?.renderOriginal||originalLoading||busy)return;
    if(originalUrl.current){setShowOriginal(value=>!value);return;}
    if(pendingPreviews>=maxPendingPreviews)return;
    const token=previewGeneration.current;
    setOriginalError(false);setOriginalLoading(true);setPendingPreviews(count=>count+1);
    try{
      const url=await candidate.renderOriginal();
      if(!alive.current||token!==previewGeneration.current){if(url?.startsWith('blob:'))URL.revokeObjectURL(url);return;}
      if(typeof url!=='string'||!url)throw new Error('Original page image is unavailable.');
      originalUrl.current=url;
    }catch{
      if(alive.current&&token===previewGeneration.current){setOriginalError(true);setOriginalLoading(false);}
    }finally{if(alive.current)setPendingPreviews(count=>count-1);}
  };
  const chooseFont = (info: FontInfo) => {
    if(suspended||busy)return;
    const previous = fontLease.current;
    fontLease.current = holdCustomFont(info.id);
    invalidatePreview();setFont(info); setPickerOpen(false); onDraftChange?.();
    void previous?.();
  };
  const useOriginal = () => {
    if(suspended||busy)return;
    const previous = fontLease.current; fontLease.current = null;
    invalidatePreview();setFont(null); onDraftChange?.(); void previous?.();
  };
  const submit = () => {
    if (!canApply || applying.current) return;
    setPasteError(null);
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
  const [pendingPaste,setPendingPaste]=useState<{owner:EditableTextRun;text:string;before:{start:number;end:number;direction:"forward"|"backward"|"none"};prepared:ParagraphPaste}|null>(null);
  const paragraphPaste=pendingPaste?.owner===run&&pendingPaste.text===replacement?pendingPaste:null;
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
  const activeText=paragraphPaste?.prepared.replacement??replacement;
  const invalid = paragraphPaste ? (font&&customTextError(font,activeText)?pastedFontError:null) : !replacement.trim() ? "Enter replacement text."
    : /[\u0000-\u001f\u007f-\u009f]/.test(replacement) ? "Use a single line without control characters."
    : replacement.length > MAX_SINGLE_LINE_LENGTH ? SINGLE_LINE_LENGTH_ERROR : font ? customTextError(font, replacement) : null;
  const canApply = (run.supported || (!!canSubstitute && !!font)) && !busy && !previewing && !suspended && !paragraphPaste && !invalid && (replacement !== originalText || !!font);
  const canPreview = canApply && pendingPreviews < maxPendingPreviews;
  const message = pasteError ?? previewError ?? error ?? (paragraphPaste || replacement !== originalText ? invalid : null);
  const offerWrap = !!onEditParagraph && !paragraphPaste && !invalid && replacement !== originalText
    && /^(?:invalid request: )?The replacement would (?:overlap neighboring text|extend outside the visible page)\./.test(message ?? "");
  const offerSubstitute = !!canSubstitute && !font && !paragraphPaste && replacement !== originalText
    && /^(?:invalid request: )?The (?:embedded font has no verified glyph for U\+|standard font cannot encode this character\.)/.test(message ?? "");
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
      invalidatePreview();
      onCancel();
    }
  };
  const requestPreview=async()=>{
    if(!canPreview||!onPreview||applying.current)return;
    setPasteError(null);
    invalidatePreview();const token=previewGeneration.current;setPreviewing(true);setPendingPreviews(count=>count+1);onDraftChange?.();
    const releaseFont=font?holdCustomFont(font.id):null;let received:ExistingTextDialogPreview|undefined;
    try{
      received=await(font?onPreview(replacement,font.id):onPreview(replacement));
      if(!alive.current||token!==previewGeneration.current)return;
      if(typeof received.url!=='string'||!received.url)throw new Error('The edited page could not be rendered.');
      checkedPreview.current={text:replacement,fontId:font?.id,candidate:received};setPreviewUrl(received.url);received=undefined;
      if(document.activeElement===previewButton.current||document.activeElement===inputRef.current||document.activeElement===document.body)inputRef.current?.focus({preventScroll:true});
    }catch(cause){if(alive.current&&token===previewGeneration.current)setPreviewError(cause instanceof Error?cause.message:String(cause));}
    finally{
      try{await received?.release().catch(()=>{});await releaseFont?.();}
      finally{
        if(alive.current){
          setPendingPreviews(count=>count-1);
          if(token===previewGeneration.current)setPreviewing(false);
        }
      }
    }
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
    setPickerOpen(true);
  };
  const snapshotDraft=(paste?:ParagraphPaste):ExistingTextDraft=>{
    const copied=font?{...font,coverage:font.coverage.map(range=>Object.freeze([...range]) as [number,number]),...(font.shapedCoverage?{shapedCoverage:font.shapedCoverage.map(range=>Object.freeze([...range]) as [number,number])}:{})}:null;
    if(copied){Object.freeze(copied.coverage);if(copied.shapedCoverage)Object.freeze(copied.shapedCoverage);Object.freeze(copied);}
    return Object.freeze({originalText,replacement:paste?.replacement??replacement,selection:paste?.selection??replacementSelection(),font:copied});
  };
  const editParagraph=(paste?:ParagraphPaste)=>{
    if(busy||suspended||paragraphSetupAtCapacity)return;
    setPasteError(null);
    returnSelection.current=replacementSelection();
    invalidatePreview();
    onEditParagraph?.(snapshotDraft(paste));
  };
  const editTogether=()=>{
    if(busy||suspended||font||paragraphPaste)return;
    const draft=snapshotDraft();invalidatePreview();returnSelection.current=draft.selection;onEditTogether?.(draft);
  };
  const discardPaste=()=>{
    if(busy||suspended||!paragraphPaste)return;
    const previous=paragraphPaste.before;setPendingPaste(null);setPasteError(null);
    inputRef.current?.focus({preventScroll:true});inputRef.current?.setSelectionRange(previous.start,previous.end,previous.direction);
  };
  if (pickerOpen) return <FontPicker sourceFontName={run.fontDisplayName??run.fontName} text={activeText} textErrorMessage={paragraphPaste?pastedFontError:undefined} currentFontId={font?.id} title="Choose a substitute font" description="Preview a font for this replacement. Your PDF changes only when you apply the text edit." onChoose={chooseFont} onClose={()=>setPickerOpen(false)}/>;
  return <Modal active={!suspended} title="Edit existing text" onClose={cancel} className={`existing-text-dialog${previewUrl?" has-page-preview":""}`} initialFocusRef={editable ? inputRef : undefined}>
    <form aria-busy={busy||previewing} onSubmit={event => { event.preventDefault(); submit(); }}>
      <div className="existing-text-preview-body">
      <div className="existing-text-fields">
        <p className="existing-text-font">{run.fontDisplayName??run.fontName} · {Number(displayFontSize.toFixed(2))} pt</p>
        {run.objectPath && <p>Only this occurrence will change. Other copies of this text stay as they are.</p>}
        {editable ? <>
          <label>Replacement text<input ref={inputRef} type="text" value={replacement} maxLength={MAX_SINGLE_LINE_LENGTH} readOnly={busy}
            aria-describedby={`${hintId}${paragraphPaste?` ${pasteHintId}`:""}${message ? ` ${errorId}` : ""}`} aria-invalid={!!message}
            onChange={event => { if (!busy&&!suspended) { invalidatePreview();setReplacement(event.target.value); setPasteError(null); setPendingPaste(null); onDraftChange?.(); } }}
            onPaste={event => {
              if(busy||suspended){event.preventDefault();return;}
              const text=event.clipboardData.getData("text/plain");
              const input=event.currentTarget,tooLong=singleLinePasteExceedsLimit(input,text);
              if(onEditParagraph&&(/[\r\n]/.test(text)||tooLong)){
                event.preventDefault();
                const before={start:input.selectionStart??0,end:input.selectionEnd??0,direction:input.selectionDirection??"none"};
                try{
                  const prepared=prepareParagraphPaste(replacement,before,text);
                  invalidatePreview();setPasteError(null);
                  setPendingPaste({owner:run,text:replacement,before,prepared});onDraftChange?.();
                }
                catch(cause){setPasteError(cause instanceof Error?cause.message:String(cause));}
              }else if(/[\u0000-\u001f\u007f-\u009f]/.test(text)){event.preventDefault();setPasteError("Use a single line without control characters.");}
              else if(tooLong){event.preventDefault();setPasteError(SINGLE_LINE_LENGTH_ERROR);}
              else if(text){invalidatePreview();setPendingPaste(null);setPasteError(null);}
            }} />
          </label>
          <p id={hintId}>Longer text can extend into available space at the same size and position. Folio checks page edges and nearby source text and graphics; the page does not reflow.</p>
        </> : <><p className="existing-text-original">{run.text}</p><p>{run.reason ?? "This text cannot be edited safely with its original font and layout."}</p></>}
        {paragraphPaste&&<div>
          <p id={pasteHintId} role="status">{paragraphPaste.prepared.replacement.includes("\n")
            ? "The pasted text has line breaks. Use Paste as paragraph to keep them."
            : "This paste exceeds the single-line limit. Use Paste as paragraph to keep the full text."}</p>
          <button type="button" className="existing-text-original-button" disabled={busy} onClick={discardPaste}>Discard paste</button>
        </div>}
        {run.isEmbedded && <p>The embedded font may contain only some characters.</p>}
        {!canSubstitute && (run.fontSubstitutionReason
          ? <p>{run.fontSubstitutionReason}</p>
          : run.isEmbedded && run.objectPath && <p>Font substitution is not available for this occurrence.</p>)}
        {canSubstitute && <div className="existing-text-font-choice">
          <div><span>Replacement font</span><strong>{font?.name ?? "Original PDF font"}</strong></div>
          {!offerSubstitute && <button type="button" className="button" disabled={busy||suspended} onClick={openFontPicker}>Choose substitute font…</button>}
          {font && <>
            <p className="existing-text-preview" aria-label="Replacement font preview" style={{fontFamily:customFontState(font.id)?.family,fontSize:Math.min(28,Math.max(16,displayFontSize)),fontKerning:"none",fontVariantLigatures:"none",fontSynthesis:"none",whiteSpace:paragraphPaste?"pre-wrap":undefined}}>{invalid ? "Update the replacement text to preview this font." : activeText}</p>
            <button type="button" className="existing-text-original-button" disabled={busy} onClick={useOriginal}>Use original font</button>
          </>}
        </div>}
        {message && <p id={errorId} className="existing-text-error" role="alert">{message}</p>}
        {offerSubstitute && <div><button type="button" className="button" aria-describedby={errorId} disabled={busy||suspended} onClick={openFontPicker}>Choose substitute font…</button></div>}
        {offerWrap && <div><button type="button" className="button" aria-describedby={errorId} disabled={busy||paragraphSetupAtCapacity} onClick={()=>editParagraph()}>Wrap in paragraph…</button></div>}
        {font&&onEditTogether&&!run.objectPath&&<p>Edit together keeps the original font. Use original font, or Edit paragraph to keep your chosen substitute.</p>}
        {previewing&&<p role="status">Rendering page preview… You can keep editing or cancel.</p>}
        {canApply&&onPreview&&!canPreview&&<p role="status">Waiting for earlier previews to finish. You can still apply your changes.</p>}
        {onEditParagraph&&paragraphSetupAtCapacity&&!busy&&<p role="status">Waiting for earlier paragraph checks to finish.</p>}
      </div>
      {previewUrl&&<section className="existing-text-page-preview" aria-label="Page preview">
        <p>Preview only. Apply changes to update your document.</p>
        {zoomAvailable&&<button type="button" className="button" aria-pressed={previewZoom} onClick={()=>setPreviewZoom(value=>!value)}>Zoom to edited text</button>}
        {checkedPreview.current?.candidate.renderOriginal&&<button type="button" className="button" aria-disabled={busy||originalLoading||(!originalUrl.current&&pendingPreviews>=maxPendingPreviews)} onClick={()=>void toggleOriginal()}>
          {showOriginal?'Show edited page':'Show original page'}
        </button>}
        {originalLoading&&<p role="status">Loading original page…</p>}
        {originalError&&<p role="alert">The original page could not be displayed. Try showing it again.</p>}
        <div ref={previewPane} role="region" aria-label="PDF preview image" tabIndex={previewZoom?0:undefined}>
          <div className={`existing-text-preview-raster${previewZoom?' is-text-zoomed':''}`}>
            <img aria-hidden={showOriginal||undefined} src={previewUrl} alt="Rendered PDF page with replacement text" onLoad={centerPreview}/>
            {originalUrl.current&&<img className="existing-text-preview-original" aria-hidden={!showOriginal||undefined} src={originalUrl.current} alt="Original PDF page"
              onLoad={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current&&originalLoading){setOriginalLoading(false);setShowOriginal(true);}}}
              onError={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current){discardOriginal();setOriginalLoading(false);setShowOriginal(false);setOriginalError(true);}}}/>}
          </div>
        </div>
      </section>}
      </div>
      <footer className="dialog-actions">
        {onPreview&&<button ref={previewButton} type="button" className="button" disabled={!canPreview} onClick={()=>void requestPreview()}>Preview on page</button>}
        {onEditParagraph && !offerWrap && <button type="button" className="button" disabled={busy||paragraphSetupAtCapacity} onClick={()=>editParagraph(paragraphPaste?.prepared)}>{paragraphPaste?"Paste as paragraph":"Edit paragraph…"}</button>}
        {onEditTogether && !run.objectPath && <button type="button" className="button" disabled={busy||!!paragraphPaste||!!font} onClick={editTogether}>Edit together…</button>}
        <button type="button" className="button" disabled={busy&&!onCancelParagraphSetup} onClick={cancel}>{onCancelParagraphSetup?"Cancel paragraph setup":"Cancel"}</button>
        {editable && <button type="submit" className="button primary" disabled={!canApply}>{busy ? "Applying…" : "Apply changes"}</button>}
      </footer>
    </form>
  </Modal>;
}
