import {useState} from "react";
import {Modal} from "./Modal";
import type {BlankPagePosition} from "./BlankPageDialog";
import {PAGE_RANGE_EXAMPLE,selectPages} from "../editor/page-selection";
import {filterBookmarks} from "../editor/bookmarks";
import type {OrganizerImport,OrganizerPdfImport} from "../editor/page-organizer";
import type {PagePlan} from "../editor/types";
import "./release-dialogs.css";

interface Props {
 source:OrganizerPdfImport;
 pageCapacity:number;
 bookmarkCapacity:number;
 replacement?:{count:number;scattered:boolean};
 onInsert(insertion:OrganizerImport,position:BlankPagePosition):void;
 onClose():void;
}

export function OrganizerInsertPdfDialog({source,pageCapacity,bookmarkCapacity,replacement,onInsert,onClose}:Props){
 const [mode,setMode]=useState<"all"|"range">("all"),[range,setRange]=useState("");
 const [position,setPosition]=useState<BlankPagePosition>("after"),[failure,setFailure]=useState<string|null>(null);
 let pages:PagePlan[]=[],error:string|null=null;
 try{pages=selectPages(source.pages,mode,null,range);}
 catch(value){error=value instanceof Error?value.message:String(value);}
 const bookmarks=mode==="all"?source.bookmarks:filterBookmarks(source.bookmarks,pages);
 const required=replacement?.scattered?replacement.count:null;
 const limit=required!==null&&pages.length!==required
  ?`Choose ${required} replacement pages for the scattered selection.`
  :pages.length>pageCapacity
  ?`The draft has room for ${pageCapacity} more pages. Choose a smaller range.`
  :bookmarks.length>bookmarkCapacity?"The selected pages would exceed the 4000-bookmark limit. Choose a smaller range.":null;
 const insert=()=>{
  if(error||limit)return;
  try{onInsert({pages,bookmarks,bookmarkError:source.bookmarkError},position);}
  catch(value){setFailure(value instanceof Error?value.message:String(value));}
 };

 const action=replacement?`Replace ${replacement.count} ${replacement.count===1?"page":"pages"}`:"Insert pages";
 return <Modal className="release-dialog" title={replacement?"Replace selected pages":"Insert PDF pages"} onClose={onClose}>
  <div className="release-form">
   <p className="organizer-import-name">{source.name}</p>
   {replacement&&<p>Whole-page replacement removes the selected pages and their annotations. Links and bookmarks can lose their destinations.</p>}
   <label>Pages<select value={mode} onChange={event=>{setMode(event.target.value as typeof mode);setFailure(null);}}>
    <option value="all">All pages ({source.pages.length})</option>
    <option value="range">Page range</option>
   </select></label>
   {mode==="range"&&<label>Page range<input value={range} placeholder={PAGE_RANGE_EXAMPLE} aria-invalid={!!error}
    onChange={event=>{setRange(event.target.value);setFailure(null);}}
    onKeyDown={event=>{if(event.key==="Enter"&&!event.nativeEvent.isComposing){event.preventDefault();insert();}}}/></label>}
   {!replacement&&<label>Insert<select value={position} onChange={event=>{setPosition(event.target.value as BlankPagePosition);setFailure(null);}}>
    <option value="before">Before focused page</option>
    <option value="after">After focused page</option>
    <option value="end">At end of document</option>
   </select></label>}
   {mode==="range"&&!error&&<p role="status">{pages.length} {pages.length===1?"page":"pages"} selected in PDF order.</p>}
   {(error||limit||failure)&&<p className="error-note" role="alert">{error||limit||failure}</p>}
  </div>
  <div className="dialog-actions"><button className="button" onClick={onClose}>Cancel</button><button className="button primary" disabled={!!error||!!limit} onClick={insert}>{action}</button></div>
 </Modal>;
}
