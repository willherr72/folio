import {PAGE_RANGE_EXAMPLE} from "../editor/page-selection";
import {useState} from "react";
import {Modal} from "./Modal";
import {selectPrintPages,type PrintOptions,type PrintPageSubset} from "../editor/printing";
import type {PagePlan} from "../editor/types";
import {pageAllows} from "../editor/protection";
import "./release-dialogs.css";

function describePages(numbers: readonly number[]): string {
 const shown=numbers.slice(0,8).join(", ");
 return numbers.length===1 ? `Page ${shown}` :
  `Pages ${shown}${numbers.length>8?` and ${numbers.length-8} more`:""}`;
}

export function PrintDialog({pages,currentPageId,active=true,onClose,onPrint}:{pages:PagePlan[];currentPageId:string|null;active?:boolean;onClose():void;onPrint(pages:PagePlan[],options:PrintOptions):void}){
 const [mode,setMode]=useState<"all"|"current"|"range">("all"),[range,setRange]=useState("");
 const [subset,setSubset]=useState<PrintPageSubset>("all"),[reverse,setReverse]=useState(false);
 const [scale,setScale]=useState<PrintOptions["scale"]>("fit"),[orientation,setOrientation]=useState<PrintOptions["orientation"]>("portrait");
 let selected:PagePlan[]=[];let error:string|null=null;
 try{selected=selectPrintPages(pages,mode,currentPageId,range,{subset,reverse});}catch(value){error=String(value instanceof Error?value.message:value);}
 const selectedPages=new Set(selected);
 const denied:number[]=[],limited:number[]=[];
 pages.forEach((page,index)=>{
  if(!selectedPages.has(page))return;
  if(!pageAllows(page,"print"))denied.push(index+1);
  else if(!pageAllows(page,"printHighQuality"))limited.push(index+1);
 });
 if(!error&&denied.length)error=`${describePages(denied)} ${denied.length===1?"does":"do"} not allow printing. Choose permitted pages or unlock the document with its owner password.`;
 return <Modal active={active} className="release-dialog" title="Print document" description="Print your current edits. Choose a printer and paper in the Windows dialog next." onClose={onClose}>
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
 <p>{selected.length} page{selected.length===1?"":"s"} selected. Printer properties can override orientation.</p>
 </div>
 <div className="dialog-actions"><button className="button" onClick={onClose}>Cancel</button><button className="button primary" disabled={!!error} onClick={()=>onPrint(selected,{scale,orientation})}>Choose printer…</button></div>
 </Modal>;
}
