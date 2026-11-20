import {useLayoutEffect,useRef,useState} from "react";
import type {FolioAdapter} from "../editor/adapter";
import type {PagePlan} from "../editor/types";
import {useComposedPage} from "../editor/use-composed-page";
import {Modal} from "./Modal";

interface Props {
 adapter:FolioAdapter;
 pages:readonly PagePlan[];
 initialIndex:number;
 selection?:{ids:ReadonlySet<string>;onToggle(pageId:string):void;onClear():void};
 onClose(pageId:string):void;
}

export function OrganizerPagePreview({adapter,pages,initialIndex,selection,onClose}:Props){
 const [index,setIndex]=useState(initialIndex),[zoom,setZoom]=useState(0);
 const [jump,setJump]=useState(String(initialIndex+1));
 const viewport=useRef<HTMLDivElement>(null);
 const page=pages[index],width=Math.round(900*Math.max(zoom,1));
 const preview=useComposedPage(adapter,page,width,true,true);
 const subject=selection?"source":"draft";
 const pageLabel=`${selection?"Source":"Draft"} page ${index+1} of ${pages.length}`;
 const goTo=(index:number)=>{setIndex(index);setJump(String(index+1));};
 const close=()=>onClose(page.id);
 useLayoutEffect(()=>{
  if(viewport.current){viewport.current.scrollTop=0;viewport.current.scrollLeft=0;}
 },[index]);

 return <Modal className="organizer-preview-dialog" title={selection?"Source PDF preview":"Draft page preview"} onClose={close} initialFocusRef={viewport}>
  <div className="organizer-preview-controls">
   <button className="button" aria-label="Previous page" disabled={index===0} onClick={()=>goTo(index-1)}>Previous</button>
   <span role="status">{pageLabel}</span>
   <button className="button" aria-label="Next page" disabled={index===pages.length-1} onClick={()=>goTo(index+1)}>Next</button>
   <form className="organizer-preview-jump" onSubmit={event=>{
    event.preventDefault();
    const number=Number(jump);
    if(Number.isInteger(number)&&number>=1&&number<=pages.length)goTo(number-1);
   }}>
    <input type="number" aria-label={selection?"Source page number":"Draft page number"} min={1} max={pages.length} required value={jump} onChange={event=>setJump(event.target.value)}/>
    <button className="button" type="submit">Go to page</button>
   </form>
   <label>Zoom <select aria-label="Preview zoom" value={zoom} onChange={event=>setZoom(Number(event.target.value))}>
    <option value={0}>Fit page</option>
    <option value={1}>Fit width</option>
    <option value={1.5}>150% of fit width</option>
    <option value={2}>200% of fit width</option>
   </select></label>
  </div>
  {selection&&<div className="organizer-preview-selection">
   <label><input type="checkbox" checked={selection.ids.has(page.id)} onChange={()=>selection.onToggle(page.id)}/> Include this page</label>
   <span role="status">{selection.ids.size} of {pages.length} pages selected</span>
   <button className="button" disabled={!selection.ids.size} onClick={selection.onClear}>Clear page selection</button>
  </div>}
  <div ref={viewport} className="organizer-preview-viewport" data-fit-page={zoom===0} tabIndex={0} role="region"
   aria-label={`Scrollable ${subject} page preview`} aria-busy={preview.loading}>
   {preview.url&&<img key={preview.imageId} src={preview.url} alt={pageLabel} draggable={false} style={zoom?{width:`${zoom*100}%`}:undefined} onError={preview.onImageError}/>}
   {!preview.url&&preview.loading&&<p role="status">Rendering {subject} page…</p>}
   {preview.error&&<p role="alert" className="error-note">Couldn’t render this {subject} page. <button className="button" onClick={preview.retry}>Try again</button></p>}
  </div>
  <div className="dialog-actions"><button className="button" onClick={close}>{selection?"Done browsing":"Close preview"}</button></div>
 </Modal>;
}
