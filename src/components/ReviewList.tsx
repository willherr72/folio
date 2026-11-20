import { Highlighter, MessageSquare } from "lucide-react";
import { useMemo, useState } from "react";
import type { Overlay, PagePlan, NativeComment } from "../editor/types";
import { groupNativeComments, nativeMarkupLabel } from "../editor/native-comments";
import "./review.css";

function searchable(text: string) {
 return text.normalize("NFC").toLowerCase();
}

export function ReviewList({pages,selectedPageId,selectedOverlayId,disabled,onSelect,nativeNotes=new Map(),nativeErrors=[],nativeLoading=false,onSelectNative,onCreateNative}:{
 nativeNotes?:Map<string,NativeComment[]>;nativeErrors?:string[];nativeLoading?:boolean;onSelectNative?(pageId:string,note:NativeComment):void;
 onCreateNative?():void;
 pages:PagePlan[];selectedPageId:string|null;selectedOverlayId:string|null;disabled:boolean;onSelect(pageId:string,overlay:Overlay):void;
}){
 const [filter,setFilter]=useState("");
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
 const nativeEntries=pages.flatMap((page,index)=>(threadsBySource.get(page.sourceId)?.get(page.pageIndex)??[]).flatMap(thread=>{
  const notes=query?thread.filter(note=>matches(note.text)||matches(note.author)||matches(note.subject)):[thread[0]];
  return notes.map(note=>({page,index,note,replies:thread.length-1,isReply:note!==thread[0]}));
 }));
 const entries=pages.flatMap((page,index)=>page.overlays.filter(overlay=>
  (overlay.type==="comment"||overlay.type==="highlight")&&(!query||matches(overlay.text))
 ).map(overlay=>({page,index,overlay})));
 const ordered=[...nativeEntries.map(entry=>({...entry,kind:"native" as const})),...entries.map(entry=>({...entry,kind:"overlay" as const}))].sort((a,b)=>a.index-b.index);
 return <section className="property-section review-list" aria-label="Document review"><h3>Review <span>{entries.length+nativeEntries.length}</span></h3>
   {onCreateNative&&<button type="button" className="button" disabled={disabled} onClick={onCreateNative}>New PDF comment</button>}
   {(filter||ordered.length>0)&&<input type="text" className="review-filter" aria-label="Filter review" placeholder="Filter review" disabled={disabled} value={filter} onChange={event=>setFilter(event.target.value)}/>}
   {!ordered.length&&!nativeLoading&&!nativeErrors.length&&(query
    ? <p role="status">No matching review items.</p>
    : <p>Highlights and comments appear here. Select an item to jump to its page.</p>)}
   {nativeLoading&&<p role="status">Loading PDF comments…</p>}
   {nativeErrors.map((error,index)=><p key={index} className="error-note">PDF comments could not be loaded: {error}</p>)}
   {ordered.map(entry=>{
     const {page,index}=entry;
     if(entry.kind==="native"){
       const {note,replies,isReply}=entry;
       const replyCount=replies===1?"1 reply":replies?`${replies} replies`:undefined;
       const title=note.text.trim()||"Empty comment";
       const label=isReply?"PDF reply":note.markup?nativeMarkupLabel[note.markup]:"PDF comment";
       return <button key={`native:${page.id}:${note.annotationIndex}`} className="review-entry" disabled={disabled} aria-label={`Page ${index+1}: ${title}`} aria-description={isReply?"PDF reply":replyCount} onClick={()=>onSelectNative?.(page.id,note)}>{note.markup==="highlight"?<Highlighter size={15}/>:<MessageSquare size={15}/>}<span><small>Page {index+1} · {label}{note.author?` · ${note.author}`:""}{query&&note.subject?` · ${note.subject}`:""}{!isReply&&replyCount?` · ${replyCount}`:""}</small><span>{title}</span></span></button>;
     }
     const {overlay}=entry;
     const title=overlay.type==="comment" ? overlay.text.trim()||"Empty comment" : overlay.type==="highlight" ? overlay.text?.trim()||"Highlight" : "";
     return <button key={page.id+":"+overlay.id} className={page.id===selectedPageId&&overlay.id===selectedOverlayId ? "review-entry active" : "review-entry"} disabled={disabled} aria-pressed={page.id===selectedPageId&&overlay.id===selectedOverlayId} aria-label={`Page ${index+1}: ${title}`} onClick={()=>onSelect(page.id,overlay)}>
       {overlay.type==="highlight" ? <Highlighter size={15}/> : <MessageSquare size={15}/>}<span><small>Page {index+1} · {overlay.type==="highlight" ? "Highlight" : "Comment"}</small><span>{title}</span></span>
     </button>;
   })}
 </section>;
}
