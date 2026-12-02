import {PAGE_RANGE_EXAMPLE} from "../editor/page-selection";
import {useRef,useState} from "react";
import {Modal} from "./Modal";
import {selectPrintPages,type PrintOptions,type PrintPageSubset} from "../editor/printing";
import type {FolioAdapter} from "../editor/adapter";
import type {PagePlan} from "../editor/types";
import {pageAllows} from "../editor/protection";
import {useComposedPage} from "../editor/use-composed-page";
import "./release-dialogs.css";

function describePages(numbers: readonly number[]): string {
 const shown=numbers.slice(0,8).join(", ");
 return numbers.length===1 ? `Page ${shown}` :
  `Pages ${shown}${numbers.length>8?` and ${numbers.length-8} more`:""}`;
}

function PrintPagePreview({adapter,pages,numbers,enabled,pageId,onPageChange}:{adapter:FolioAdapter;pages:PagePlan[];numbers:Map<PagePlan,number>;enabled:boolean;pageId?:string;onPageChange(pageId:string):void}){
 const surface=useRef<HTMLDivElement>(null);
 const index=Math.max(0,pages.findIndex(page=>page.id===pageId));
 const page=pages[index],number=numbers.get(page);
 const preview=useComposedPage(adapter,page,640,enabled,true,"print");
 return <section className="print-page-preview" aria-label="Selected print pages">
  <div className="print-preview-navigation">
   <button type="button" className="button" disabled={index===0} onClick={()=>onPageChange(pages[index-1].id)}>Previous print page</button>
   <span>Page {number} · {index+1} of {pages.length}</span>
   <button type="button" className="button" disabled={index===pages.length-1} onClick={()=>onPageChange(pages[index+1].id)}>Next print page</button>
  </div>
  <div ref={surface} className="print-preview-surface" role="region" aria-label="Print preview image" aria-busy={preview.loading} tabIndex={-1}>
   {preview.url&&<img key={preview.url} src={preview.url} alt={`Print preview of page ${number}`} onError={preview.onImageError}/>}
   {preview.loading&&<p role="status">Rendering print preview…</p>}
   {preview.error&&<div>
    <p role="alert">{preview.error}</p>
    <button type="button" className="button" onClick={()=>{surface.current?.focus({preventScroll:true});preview.retry();}}>Retry print preview</button>
   </div>}
  </div>
  <p>Paper and margins are set in the Windows printer dialog.</p>
 </section>;
}

export function PrintDialog({pages,currentPageId,active=true,adapter,jobError,onClose,onPrint}:{pages:PagePlan[];currentPageId:string|null;active?:boolean;adapter?:FolioAdapter;jobError?:string;onClose():void;onPrint(pages:PagePlan[],options:PrintOptions):void}){
 const [mode,setMode]=useState<"all"|"current"|"range">("all"),[range,setRange]=useState("");
 const [subset,setSubset]=useState<PrintPageSubset>("all"),[reverse,setReverse]=useState(false);
 const [showPreview,setShowPreview]=useState(false);
 const [previewPageId,setPreviewPageId]=useState<string>();
 const [scale,setScale]=useState<PrintOptions["scale"]>("fit"),[orientation,setOrientation]=useState<PrintOptions["orientation"]>("portrait");
 let selected:PagePlan[]=[];let error:string|null=null;
 try{selected=selectPrintPages(pages,mode,currentPageId,range,{subset,reverse});}catch(value){error=String(value instanceof Error?value.message:value);}
 const pageNumbers=new Map(selected.map(page=>[page,0]));
 const denied:number[]=[],limited:number[]=[];
 pages.forEach((page,index)=>{
  if(!pageNumbers.has(page))return;
  pageNumbers.set(page,index+1);
  if(!pageAllows(page,"print"))denied.push(index+1);
  else if(!pageAllows(page,"printHighQuality"))limited.push(index+1);
 });
 if(!error&&denied.length)error=`${describePages(denied)} ${denied.length===1?"does":"do"} not allow printing. Choose permitted pages or unlock the document with its owner password.`;
 let order="";
 if(!error&&(mode==="range"||subset!=="all"||reverse)){
  const numbers=(items:PagePlan[])=>items.map(page=>pageNumbers.get(page)).join(", ");
  order=selected.length<=8?numbers(selected):`${numbers(selected.slice(0,6))}, …, ${numbers(selected.slice(-2))}`;
 }
 const canPreview=!!adapter?.renderPrintPage&&!error&&selected.length>0;
 const previewOpen=canPreview&&showPreview;
 return <Modal active={active} className={`release-dialog print-dialog${previewOpen?" has-print-preview":""}`} title="Print document" description="Print your current edits. Choose a printer and paper in the Windows dialog next." onClose={onClose}>
 <div className="release-form">
 <label>Pages<select value={mode} onChange={event=>setMode(event.target.value as typeof mode)}><option value="all">All pages ({pages.length})</option><option value="current">Current page</option><option value="range">Page range</option></select></label>
 {mode==="range"&&<label>Page range<input autoFocus value={range} onChange={event=>setRange(event.target.value)} placeholder={PAGE_RANGE_EXAMPLE} aria-invalid={!!error}/></label>}
 <label>Page subset<select value={subset} onChange={event=>setSubset(event.target.value as PrintPageSubset)}><option value="all">All selected pages</option><option value="odd">Odd-numbered pages</option><option value="even">Even-numbered pages</option></select></label>
 <label className="print-reverse-order"><input type="checkbox" checked={reverse} onChange={event=>setReverse(event.target.checked)}/>Reverse page order</label>
 <label>Sizing<select value={scale} onChange={event=>setScale(event.target.value as typeof scale)}><option value="fit">Fit to printable area</option><option value="actual">Actual size (100%)</option></select></label>
 <label>Orientation<select value={orientation} onChange={event=>setOrientation(event.target.value as typeof orientation)}><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
 {scale==="actual"&&<p>Folio will ask before printing if a selected page extends outside the printer’s printable area.</p>}
 {error&&<p className="error-note" role="alert">{error}</p>}
 {!error&&limited.length>0&&<p>{describePages(limited)} will print at up to 150 DPI.</p>}
 <p><span role="status">{selected.length} page{selected.length===1?"":"s"} selected.{order&&` Print order: ${order}.`}</span> Printer properties can override orientation.</p>
 {adapter?.renderPrintPage&&<button type="button" className="button print-preview-toggle" disabled={!canPreview} aria-expanded={previewOpen} onClick={()=>setShowPreview(value=>!value)}>{previewOpen?"Hide preview":"Preview pages"}</button>}
 </div>
 {previewOpen&&adapter&&<PrintPagePreview adapter={adapter} pages={selected} numbers={pageNumbers} enabled={active} pageId={previewPageId} onPageChange={setPreviewPageId}/>}
 {jobError&&<p className="error-note print-job-error" role="alert">{jobError}</p>}
 <div className="dialog-actions">
  <button className="button" onClick={onClose}>Cancel</button><button className="button primary" disabled={!!error} onClick={()=>onPrint(selected,{scale,orientation})}>Choose printer…</button>
 </div>
 </Modal>;
}
