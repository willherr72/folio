import {useEffect,useLayoutEffect,useMemo,useRef,useState,type KeyboardEvent as ReactKeyboardEvent,type ReactNode} from "react";
import type {FolioAdapter} from "../editor/adapter";
import type {AnnotationRect,EditableTextRun,Overlay} from "../editor/types";
import type {ParagraphPreview} from "../editor/paragraph-transaction";
import {paragraphRasterWidth,type ParagraphCanvasPresentation} from "../editor/paragraph-canvas";
import {renderParagraphPage} from "../editor/paragraph-preview";
import {usePageImage} from "./PageView";
import {useParagraphViewport} from "./ParagraphViewportHost";
import {usePreviewQueue} from "./usePreviewQueue";
import "./paragraph-workspace.css";

const revoke=(url?:string)=>{if(url?.startsWith("blob:"))URL.revokeObjectURL(url);};
function useRaster(adapter:FolioAdapter,sourceId:string|undefined,pageIndex:number,width:number,height:number,overlays:Overlay[],pixels:number,candidate?:ParagraphPreview|null){
 const [revision,setRevision]=useState(0),[state,setState]=useState<{request:object;url?:string;loaded?:boolean;error?:string}>();
 const tail=useRef(Promise.resolve());
 const request=useMemo(()=>({sourceId,pageIndex,width,height,overlays,pixels,candidate,revision}),[sourceId,pageIndex,width,height,overlays,pixels,candidate,revision]);
 useEffect(()=>{
  if(!request.sourceId)return;
  let active=true,url:string|undefined;
  const done=request.candidate?.retain();
  // Serialize renders. Superseded queued requests never reach the native service.
  tail.current=tail.current.then(async()=>{
   if(!active)return;
   const result=await renderParagraphPage(adapter,request.sourceId!,request.pageIndex,request.width,request.height,request.overlays,request.pixels);
   if(!active){revoke(result);return;}url=result;setState({request,url});
  }).catch(error=>{if(active)setState({request,error:error instanceof Error?error.message:String(error)});}).finally(()=>{void done?.();});
  return()=>{active=false;revoke(url);};
 },[adapter,request]);
 const current=state?.request===request?state:undefined;
 return {url:current?.url,error:current?.error,loading:!!sourceId&&!current,retry:()=>setRevision(v=>v+1),loaded:!!current?.loaded,
  onImageLoad:()=>setState(previous=>previous?.request===request&&previous.url&&!previous.loaded?{...previous,loaded:true}:previous),
  onImageError:()=>setState(previous=>previous?.request===request&&previous.url?{request,error:"The edited paragraph page could not be displayed."}:previous)};
}

type ParagraphComparison="original"|"edited";

interface Props {
 canvas:ParagraphCanvasPresentation;adapter:FolioAdapter;sourceId:string;pageIndex:number;pageWidth:number;pageHeight:number;overlays:Overlay[];
 candidate:ParagraphPreview|null;comparison:ParagraphComparison;onComparisonChange(comparison:ParagraphComparison):void;
 onReady(candidate:ParagraphPreview|null,pixels:number):void;
 runs:EditableTextRun[];selected:number[];bounds?:AnnotationRect;choosing:boolean;enabled:boolean;loading?:boolean;dragging?:boolean;picker?:ReactNode;
 onToggle(index:number):void;onChange(bounds:AnnotationRect):void;onGestureActive(active:boolean):void;onCancelAdjustment?():void;children:ReactNode;
}
export function ParagraphWorkspace({canvas,adapter,sourceId,pageIndex,pageWidth,pageHeight,overlays,candidate,comparison,onComparisonChange,onReady,runs,selected,bounds,choosing,enabled,loading=false,dragging,picker,onToggle,onChange,onGestureActive,onCancelAdjustment,children}:Props){
 const panelRef=useRef<HTMLElement>(null),entryFocusPending=useRef(true);
 const onAdjustmentEscapeChange=canvas.onAdjustmentEscapeChange;
 useLayoutEffect(()=>{
  if(!onAdjustmentEscapeChange||!onCancelAdjustment||picker)return;
  onAdjustmentEscapeChange(onCancelAdjustment);
  return()=>onAdjustmentEscapeChange(null);
 },[onAdjustmentEscapeChange,onCancelAdjustment,picker]);
 useLayoutEffect(()=>{entryFocusPending.current=true;panelRef.current?.focus({preventScroll:true});},[]);
 useLayoutEffect(()=>{
  if(loading||!entryFocusPending.current)return;
  entryFocusPending.current=false;
  const panel=panelRef.current;
  // Inspection must not steal focus if the user moved elsewhere while waiting.
  if(!panel||panel.ownerDocument.activeElement!==panel)return;
  panel.querySelector<HTMLElement>(choosing?"fieldset.text-group-pieces":'textarea, [role="textbox"]')?.focus({preventScroll:true});
 },[loading,choosing]);
 const pixels=paragraphRasterWidth(pageWidth,canvas.zoom);
 const [originalRevision,setOriginalRevision]=useState(0);
 const cachedOriginal=usePageImage(adapter,{sourceId,pageIndex,width:pageWidth,height:pageHeight},pixels,!overlays.length,originalRevision);
 const composedOriginal=useRaster(adapter,overlays.length?sourceId:undefined,pageIndex,pageWidth,pageHeight,overlays,pixels);
 const original=overlays.length?composedOriginal:{...cachedOriginal,loading:!cachedOriginal.url&&!cachedOriginal.error,retry:()=>setOriginalRevision(value=>value+1)};
 const edited=useRaster(adapter,candidate?.document.id,candidate?.pageIndex??0,pageWidth,pageHeight,overlays,pixels,candidate);
 const report=useRef(onReady);report.current=onReady;
 useLayoutEffect(()=>{report.current(candidate&&edited.loaded?candidate:null,pixels);},[candidate,edited.loaded,pixels]);
 const modalChange=useRef(canvas.onModalChange);modalChange.current=canvas.onModalChange;
 useEffect(()=>{modalChange.current(!!picker);return()=>modalChange.current(false);},[!!picker]);
 const wantsEdited=!!candidate&&!choosing&&comparison==="edited";
 const showEdited=wantsEdited&&edited.loaded;
 const raster=showEdited?edited:original;
 const waitingForEdited=wantsEdited&&!showEdited;
 const editedRaster=edited.url?{url:edited.url,onImageLoad:edited.onImageLoad,onImageError:edited.onImageError}:undefined;
 const view={pageId:canvas.pageId,sessionKey:canvas.sessionKey,bounds,runs,selected,choosing,enabled:enabled&&!picker&&!waitingForEdited&&!raster.loading&&!!raster.url,raster,editedRaster,showEdited,onChange,onToggle,onGestureActive};
 const hosted=useParagraphViewport(view);
 const panel=<>
  <section ref={panelRef} tabIndex={-1} className="paragraph-workspace-panel existing-text-dialog" aria-label="Edit paragraph">
   <header><h2>Edit paragraph</h2><p>Drag the area or its handles on the page. Preview checks the PDF before applying.</p>
    <div className="paragraph-workspace-toolbar"><button className="button" disabled={dragging||!!picker} onClick={canvas.onLocate}>Locate paragraph</button><button className="button" aria-pressed={!showEdited} disabled={dragging||choosing||!original.url} onClick={()=>onComparisonChange("original")}>Original</button><button className="button" aria-pressed={showEdited} disabled={dragging||choosing||!candidate} onClick={()=>onComparisonChange("edited")}>Edited</button></div>
    {raster.loading?<p role="status">Rendering paragraph page…</p>:candidate&&!choosing&&!edited.loaded&&!edited.error?<p role="status">Rendering edited paragraph page…</p>:null}
    {raster===original&&original.error&&<p role="alert">{original.error} <button className="button" onClick={original.retry}>Retry preview</button></p>}
    {candidate&&!choosing&&edited.error&&<p role="alert">{edited.error} <button className="button" onClick={edited.retry}>Retry edited preview</button></p>}
   </header>
   {children}
  </section>
  {!hosted&&<div className="paragraph-workspace-page">{canvas.renderCanvas(view)}</div>}
  {picker}
 </>;
 return hosted?panel:<div className="paragraph-workspace">{panel}</div>;
}

/** Coalesce area gestures and opted-in draft changes into one checked preview. */
export function useParagraphCanvasPreview(canvas:ParagraphCanvasPresentation|undefined,candidate:ParagraphPreview|null,valid:boolean,busy:boolean,makePreview:()=>Promise<void>,previewWithoutCanvas=false){
 const [ready,setReady]=useState<{candidate:ParagraphPreview|null;pixels:number}>();
 const [comparison,setComparison]=useState<ParagraphComparison>("edited");
 const queue=usePreviewQueue(!!canvas||previewWithoutCanvas,valid&&!busy,makePreview);
 return {...queue,comparison,setComparison,
  ready:(pixels:number)=>!canvas||!!candidate&&ready?.candidate===candidate&&ready.pixels===pixels,
  onReady:(candidate:ParagraphPreview|null,pixels:number)=>setReady({candidate,pixels})};
}

/** Use the same enabled controls for keyboard and pointer requests. */
export function useParagraphCommitShortcuts(){
 const previewButton=useRef<HTMLButtonElement>(null),applyButton=useRef<HTMLButtonElement>(null);
 const onKeyDown=(event:ReactKeyboardEvent<HTMLElement>)=>{
  if(event.defaultPrevented||event.nativeEvent.isComposing||event.keyCode===229
   ||event.key!=="Enter"||!event.ctrlKey||event.altKey||event.metaKey)return;
  event.preventDefault();
  event.stopPropagation();
  if(!event.repeat)(event.shiftKey?applyButton:previewButton).current?.click();
 };
 return {previewButton,applyButton,onKeyDown};
}
