import {useLayoutEffect,useRef,useState} from "react";
import type {FolioAdapter} from "../editor/adapter";
import type {PagePlan} from "../editor/types";
import {useComposedPage} from "../editor/use-composed-page";
import {Modal} from "./Modal";

interface Props {
 adapter:FolioAdapter;
 pages:readonly PagePlan[];
 initialIndex:number;
 onClose():void;
}

export function OrganizerPagePreview({adapter,pages,initialIndex,onClose}:Props){
 const [index,setIndex]=useState(initialIndex),[zoom,setZoom]=useState(0);
 const viewport=useRef<HTMLDivElement>(null);
 const page=pages[index],width=Math.round(900*Math.max(zoom,1));
 const preview=useComposedPage(adapter,page,width,true,true);
 const pageLabel=`Draft page ${index+1} of ${pages.length}`;
 useLayoutEffect(()=>{
  if(viewport.current){viewport.current.scrollTop=0;viewport.current.scrollLeft=0;}
 },[index]);

 return <Modal className="organizer-preview-dialog" title="Draft page preview" onClose={onClose} initialFocusRef={viewport}>
  <div className="organizer-preview-controls">
   <button className="button" aria-label="Previous page" disabled={index===0} onClick={()=>setIndex(value=>value-1)}>Previous</button>
   <span role="status">{pageLabel}</span>
   <button className="button" aria-label="Next page" disabled={index===pages.length-1} onClick={()=>setIndex(value=>value+1)}>Next</button>
   <label>Zoom <select aria-label="Preview zoom" value={zoom} onChange={event=>setZoom(Number(event.target.value))}>
    <option value={0}>Fit page</option>
    <option value={1}>Fit width</option>
    <option value={1.5}>150% of fit width</option>
    <option value={2}>200% of fit width</option>
   </select></label>
  </div>
  <div ref={viewport} className="organizer-preview-viewport" data-fit-page={zoom===0} tabIndex={0} role="region"
   aria-label="Scrollable draft page preview" aria-busy={preview.loading}>
   {preview.url&&<img src={preview.url} alt={pageLabel} draggable={false} style={zoom?{width:`${zoom*100}%`}:undefined}/>}
   {!preview.url&&preview.loading&&<p role="status">Rendering draft page…</p>}
   {preview.error&&<p role="alert" className="error-note">Couldn’t render this draft page. <button className="button" onClick={preview.retry}>Try again</button></p>}
  </div>
  <div className="dialog-actions"><button className="button" onClick={onClose}>Close preview</button></div>
 </Modal>;
}
