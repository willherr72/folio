import { Highlighter, MessageSquare } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type { Overlay, PagePlan, NativeComment } from "../editor/types";
import { groupNativeComments, nativeMarkupLabel } from "../editor/native-comments";
import "./review.css";

function searchable(text: string) {
 return text.normalize("NFC").toLowerCase();
}

const emptyNotes = new Map<string, NativeComment[]>();

export function ReviewList({pages,selectedPageId,selectedOverlayId,disabled,onSelect,nativeNotes=emptyNotes,nativeErrors=[],nativeLoading=false,onSelectNative,onCreateNative}:{
 nativeNotes?:Map<string,NativeComment[]>;nativeErrors?:string[];nativeLoading?:boolean;onSelectNative?(pageId:string,note:NativeComment):void;
 onCreateNative?():void;
 pages:PagePlan[];selectedPageId:string|null;selectedOverlayId:string|null;disabled:boolean;onSelect(pageId:string,overlay:Overlay):void;
}){
 const descriptionPrefix=useId();
 const [filter,setFilter]=useState("");
 const [pageScope, setPageScope] = useState("all");
 const [annotationType, setAnnotationType] = useState("all");
 const scope = selectedPageId ? pageScope : "all";
 const query=searchable(filter.trim());
 const matches=(text?:string|null)=>text!=null&&searchable(text).includes(query);
 const threadsBySource=useMemo(()=>{
  const bySource=new Map<string,Map<number,NativeComment[][]>>();
  for(const [id,notes] of nativeNotes){
   const byPage=new Map<number,NativeComment[]>();
   for(const note of notes){
    const list=byPage.get(note.pageIndex);
    if(list)list.push(note);else byPage.set(note.pageIndex,[note]);
   }
   bySource.set(id,new Map([...byPage].map(([page,list])=>[page,groupNativeComments(list)])));
  }
  return bySource;
 },[nativeNotes]);
 const ordered = pages.flatMap((page, index) => {
  if (scope === "current" && page.id !== selectedPageId) return [];
  const nativeEntries = (threadsBySource.get(page.sourceId)?.get(page.pageIndex) ?? []).flatMap(thread => {
   const [root] = thread;
   if (annotationType !== "all" && annotationType !== (root.markup ?? "comment")) return [];
   const notes = query ? thread.filter(note => matches(note.text) || matches(note.author) || matches(note.subject)) : [root];
   return notes.map(note => ({kind:"native" as const, page, index, note, replies:thread.length-1, isReply:note!==root}));
  });
  const overlayEntries = page.overlays.filter(overlay =>
   (overlay.type === "comment" || overlay.type === "highlight") &&
   (annotationType === "all" || annotationType === overlay.type) &&
   (!query || matches(overlay.text))
  ).map(overlay => ({kind:"overlay" as const, page, index, overlay}));
  return [...nativeEntries, ...overlayEntries];
 });
 const narrowed = !!query || scope !== "all" || annotationType !== "all";
 const showFilters = filter || narrowed || ordered.length > 0;
 return <section className="property-section review-list" aria-label="Document review"><h3>Review <span>{ordered.length}</span></h3>
   {onCreateNative&&<button type="button" className="button" disabled={disabled} onClick={onCreateNative}>New PDF comment</button>}
   {showFilters&&<div className="review-filters">
     <input type="text" className="review-filter" aria-label="Filter review" placeholder="Filter review" disabled={disabled} value={filter} onChange={event=>setFilter(event.target.value)}/>
     <div className="review-filter-selects">
       <select className="review-filter" aria-label="Page scope" disabled={disabled||!selectedPageId} value={scope} onChange={event=>setPageScope(event.target.value)}>
         <option value="all">All pages</option>
         <option value="current">Current page</option>
       </select>
       <select className="review-filter" aria-label="Annotation type" disabled={disabled} value={annotationType} onChange={event=>setAnnotationType(event.target.value)}>
         <option value="all">All types</option>
         <option value="comment">Comments</option>
         {Object.entries(nativeMarkupLabel).map(([kind,label])=><option key={kind} value={kind}>{label}</option>)}
       </select>
     </div>
   </div>}
   {!ordered.length&&!nativeLoading&&!nativeErrors.length&&(narrowed
    ? <p role="status">No matching review items.</p>
    : <p>Highlights and comments appear here. Select an item to jump to its page.</p>)}
   {nativeLoading&&<p role="status">Loading PDF comments…</p>}
   {nativeErrors.map((error,index)=><p key={index} className="error-note">PDF comments could not be loaded: {error}</p>)}
   {ordered.map(entry=>{
     const {page,index}=entry;
     if(entry.kind==="native"){
       const {note,replies,isReply}=entry;
       const replyCount=replies===1?"1 reply":replies?`${replies} replies`:undefined;
       const body=note.text.trim();
       const subject=note.subject?.trim();
       const title=body||subject||"Empty comment";
       const showSubject=!!body&&!!subject;
       const label=isReply?"PDF reply":note.markup?nativeMarkupLabel[note.markup]:"PDF comment";
       const description=[isReply?"PDF reply":replyCount,showSubject?`Subject: ${subject}`:undefined].filter(Boolean).join(". ");
       const descriptionId=description?`${descriptionPrefix}-${index}-${note.annotationIndex}`:undefined;
       return <button key={`native:${page.id}:${note.annotationIndex}`} className="review-entry" disabled={disabled}
        aria-label={`Page ${index+1}: ${title}`} aria-describedby={descriptionId} onClick={()=>onSelectNative?.(page.id,note)}>
        {note.markup==="highlight"?<Highlighter size={15}/>:<MessageSquare size={15}/>}
        <span>
         <small>Page {index+1} · {label}{note.author?` · ${note.author}`:""}{!isReply&&replyCount?` · ${replyCount}`:""}</small>
         {descriptionId&&<small id={descriptionId} hidden>{description}</small>}
         {showSubject&&<strong className="review-entry-subject">{subject}</strong>}
         <span>{title}</span>
        </span>
       </button>;
     }
     const {overlay}=entry;
     const title=overlay.type==="comment" ? overlay.text.trim()||"Empty comment" : overlay.type==="highlight" ? overlay.text?.trim()||"Highlight" : "";
     return <button key={page.id+":"+overlay.id} className={page.id===selectedPageId&&overlay.id===selectedOverlayId ? "review-entry active" : "review-entry"} disabled={disabled} aria-pressed={page.id===selectedPageId&&overlay.id===selectedOverlayId} aria-label={`Page ${index+1}: ${title}`} onClick={()=>onSelect(page.id,overlay)}>
       {overlay.type==="highlight" ? <Highlighter size={15}/> : <MessageSquare size={15}/>}<span><small>Page {index+1} · {overlay.type==="highlight" ? "Highlight" : "Comment"}</small><span>{title}</span></span>
     </button>;
   })}
 </section>;
}
