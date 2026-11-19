import {useMemo,useState} from "react";
import type {FolioAdapter} from "../editor/adapter";
import {uniqueId} from "../editor/model";
import {planPageNumbers,type PageNumberOptions,type PageNumberTarget} from "../editor/page-numbering";
import {useComposedPage} from "../editor/use-composed-page";
import {Modal} from "./Modal";
import "./release-dialogs.css";

interface Props {
 adapter:FolioAdapter;
 targets:PageNumberTarget[];
 focusedPageId:string;
 onClose():void;
 onApply(options:PageNumberOptions,batchId:string):void;
}

export function PageNumberDialog({adapter,targets,focusedPageId,onClose,onApply}:Props){
 const [batchId]=useState(()=>uniqueId("page-number"));
 const [sample,setSample]=useState(()=>Math.max(0,targets.findIndex(({page})=>page.id===focusedPageId)));
 const [start,setStart]=useState("1"),[fontSize,setFontSize]=useState("12"),[margin,setMargin]=useState("18");
 const [format,setFormat]=useState<PageNumberOptions["format"]>("number");
 const [position,setPosition]=useState<PageNumberOptions["position"]>("footer");
 const [alignment,setAlignment]=useState<PageNumberOptions["alignment"]>("center");
 const options=useMemo<PageNumberOptions>(()=>({
  start:start.trim()?Number(start):NaN,fontSize:fontSize.trim()?Number(fontSize):NaN,margin:margin.trim()?Number(margin):NaN,
  format,position,alignment,
 }),[start,fontSize,margin,format,position,alignment]);
 const plan=useMemo(()=>{
  try{return {labels:planPageNumbers(targets,options,batchId),error:null};}
  catch(error){return {labels:null,error:error instanceof Error?error.message:String(error)};}
 },[targets,options,batchId]);
 const target=targets[sample],label=plan.labels?.[sample];
 const previewPage=useMemo(()=>label?{...target.page,overlays:[...target.page.overlays,label]}:target.page,[target,label]);
 const preview=useComposedPage(adapter,previewPage,900,!!label,true);

 return <Modal className="release-dialog page-number-dialog" title="Add page numbers"
  description="Number the selected pages in their current draft order." onClose={onClose}>
  <div className="release-form">
   <div className="page-number-fields">
    <label>Start at<input type="number" min={1} step={1} value={start} onChange={event=>setStart(event.target.value)}/></label>
    <label>Format<select value={format} onChange={event=>setFormat(event.target.value as typeof format)}>
     <option value="number">1</option><option value="page">Page 1</option>
    </select></label>
    <label>Position<select value={position} onChange={event=>setPosition(event.target.value as typeof position)}>
     <option value="header">Header</option><option value="footer">Footer</option>
    </select></label>
    <label>Alignment<select value={alignment} onChange={event=>setAlignment(event.target.value as typeof alignment)}>
     <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
    </select></label>
    <label>Font size (pt)<input type="number" min={6} max={72} value={fontSize} onChange={event=>setFontSize(event.target.value)}/></label>
    <label>Margin (pt)<input type="number" min={0} max={144} value={margin} onChange={event=>setMargin(event.target.value)}/></label>
   </div>
   {targets.length>1&&<label>Preview page<select value={sample} onChange={event=>setSample(Number(event.target.value))}>
    {targets.map(({number,page},index)=><option key={page.id} value={index}>Page {number}</option>)}
   </select></label>}
   {plan.error&&<p role="alert" className="error-note">{plan.error}</p>}
   {preview.error&&<p role="alert" className="error-note">Couldn’t render the numbered page. <button className="button" onClick={preview.retry}>Try again</button></p>}
   {preview.loading&&<p role="status">{preview.url?"Updating preview…":"Rendering page number preview…"}</p>}
   {preview.url&&<div className="page-number-preview" aria-busy={preview.loading}>
    <img src={preview.url} alt="Page number preview"/>
   </div>}
  </div>
  <div className="dialog-actions"><button className="button" onClick={onClose}>Cancel</button>
   <button className="button primary" disabled={!plan.labels||!preview.url||preview.loading} onClick={()=>onApply(options,batchId)}>Add to draft</button>
  </div>
 </Modal>;
}
