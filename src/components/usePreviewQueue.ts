import {useEffect,useRef,useState} from "react";

/** Coalesce explicit area gestures and opted-in draft edits into one preview. */
export function usePreviewQueue(available:boolean,ready:boolean,makePreview:()=>Promise<void>){
 const [areaRevision,setAreaRevision]=useState(0),[draftRevision,setDraftRevision]=useState(0);
 const [automatic,setAutomatic]=useState(false);
 const consumed=useRef({area:0,draft:0}),preview=useRef(makePreview);
 preview.current=makePreview;
 const consume=()=>{consumed.current={area:areaRevision,draft:draftRevision};};
 useEffect(()=>{
  const pending=()=>areaRevision!==consumed.current.area||(automatic&&draftRevision!==consumed.current.draft);
  if(!available||!ready||!pending())return;
  const timer=setTimeout(()=>{if(pending()){consume();void preview.current();}},350);
  return()=>clearTimeout(timer);
 },[available,ready,automatic,areaRevision,draftRevision]);
 return {consume,queue:()=>setAreaRevision(value=>value+1),
  queueDraft:()=>{if(available&&automatic)setDraftRevision(value=>value+1);},
  automatic,setAutomatic:(enabled:boolean)=>{if(!enabled)consumed.current.draft=draftRevision;setAutomatic(enabled);}};
}
