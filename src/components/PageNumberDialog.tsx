import {useMemo,useState} from "react";
import type {FolioAdapter} from "../editor/adapter";
import {uniqueId} from "../editor/model";
import {isPageNumber,planPageNumbers,type PageNumberOptions,type PageNumberTarget} from "../editor/page-numbering";
import {pageAllows} from "../editor/protection";
import {useComposedPage} from "../editor/use-composed-page";
import {Modal} from "./Modal";
import "./release-dialogs.css";

interface Props {
 adapter:FolioAdapter;
 targets:PageNumberTarget[];
 pageCount:number;
 focusedPageId:string;
 onClose():void;
 onApply(options:PageNumberOptions,batchId:string):void;
 onRemove():void;
}

export function PageNumberDialog({adapter,targets,pageCount,focusedPageId,onClose,onApply,onRemove}:Props){
 const [batchId]=useState(()=>uniqueId("page-number"));
 const [sample,setSample]=useState(()=>Math.max(0,targets.findIndex(({page})=>page.id===focusedPageId)));
 const [start,setStart]=useState("1"),[fontSize,setFontSize]=useState("12"),[margin,setMargin]=useState("18");
 const [format,setFormat]=useState<PageNumberOptions["format"]>("number");
 const [sequence,setSequence]=useState<NonNullable<PageNumberOptions["sequence"]>>("selected");
 const [prefix,setPrefix]=useState(""),[suffix,setSuffix]=useState(""),[digits,setDigits]=useState("6");
 const [position,setPosition]=useState<PageNumberOptions["position"]>("footer");
 const [alignment,setAlignment]=useState<PageNumberOptions["alignment"]>("center");
 const options=useMemo<PageNumberOptions>(()=>({
  start:start.trim()?Number(start):NaN,fontSize:fontSize.trim()?Number(fontSize):NaN,margin:margin.trim()?Number(margin):NaN,
  format,position,alignment,sequence,
  ...(format==="bates"?{bates:{prefix,suffix,digits:Number(digits)}}:{}),
 }),[start,fontSize,margin,format,position,alignment,sequence,prefix,suffix,digits]);
 const plan=useMemo(()=>{
  try{return {pages:planPageNumbers(targets,options,batchId,pageCount),error:null};}
  catch(error){return {pages:null,error:error instanceof Error?error.message:String(error)};}
 },[targets,options,batchId,pageCount]);
 const existing=useMemo(()=>targets.filter(({page})=>page.overlays.some(isPageNumber)),[targets]);
 const updating=existing.length>0,canRemove=updating&&existing.every(({page})=>pageAllows(page,"annotate"));
 const preview=useComposedPage(adapter,plan.pages?.[sample]??targets[sample].page,900,!!plan.pages,true);

 return <Modal className="release-dialog page-number-dialog" title={updating?"Update page numbers":"Add page numbers"}
  description={updating?"Replace Folio page numbers on selected pages.":"Add visible numbers to selected pages."} onClose={onClose}>
  <div className="release-form">
   <div className="page-number-fields">
    <label>Start at<input type="number" min={1} step={1} value={start} onChange={event=>setStart(event.target.value)}/></label>
    <label>Format<select value={format} onChange={event=>setFormat(event.target.value as typeof format)}>
     <option value="number">1</option><option value="page">Page 1</option><option value="total">Page 1 of 10</option>
     <option value="bates">Bates (padded numbers)</option>
    </select></label>
    <label>Numbering<select value={sequence} onChange={event=>setSequence(event.target.value as typeof sequence)}>
     <option value="selected">Consecutive on selected pages</option>
     <option value="draft">By draft page position</option>
    </select></label>
    {format==="bates"&&<>
     <label>Minimum digits<input type="number" min={1} max={12} value={digits} onChange={event=>setDigits(event.target.value)}/></label>
     <label>Prefix<input value={prefix} maxLength={40} onChange={event=>setPrefix(event.target.value)}/></label>
     <label>Suffix<input value={suffix} maxLength={40} onChange={event=>setSuffix(event.target.value)}/></label>
    </>}
    <label>Position<select value={position} onChange={event=>setPosition(event.target.value as typeof position)}>
     <option value="header">Header</option><option value="footer">Footer</option>
    </select></label>
    <label>Alignment<select value={alignment} onChange={event=>setAlignment(event.target.value as typeof alignment)}>
     <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
    </select></label>
    <label>Font size (pt)<input type="number" min={6} max={72} value={fontSize} onChange={event=>setFontSize(event.target.value)}/></label>
    <label>Margin (pt)<input type="number" min={0} max={144} value={margin} onChange={event=>setMargin(event.target.value)}/></label>
   </div>
   {sequence==="draft"&&<p>The starting number applies to the first page of the draft.</p>}
   {targets.length>1&&<label>Preview page<select value={sample} onChange={event=>setSample(Number(event.target.value))}>
    {targets.map(({number,page},index)=><option key={page.id} value={index}>Page {number}</option>)}
   </select></label>}
   {plan.error&&<p role="alert" className="error-note">{plan.error}</p>}
   {preview.error&&<p role="alert" className="error-note">Couldn’t render the numbered page. <button className="button" onClick={preview.retry}>Try again</button></p>}
   {preview.loading&&<p role="status">{preview.url?"Updating preview…":"Rendering page number preview…"}</p>}
   {preview.url&&<div className="page-number-preview" aria-busy={preview.loading}>
    <img key={preview.imageId} src={preview.url} alt="Page number preview" onLoad={preview.onImageLoad} onError={preview.onImageError}/>
   </div>}
  </div>
  <div className="dialog-actions"><button className="button" onClick={onClose}>Cancel</button>
   {updating&&<button className="button" disabled={!canRemove} onClick={onRemove}>Remove existing numbers</button>}
   <button className="button primary" disabled={!plan.pages||!preview.loaded} onClick={()=>onApply(options,batchId)}>{updating?"Update in draft":"Add to draft"}</button>
  </div>
 </Modal>;
}
