import {cloneOverlay,commit,insertPages,planDigest} from "./model";
import {filterBookmarks,MAX_BOOKMARKS} from "./bookmarks";
import {allowsWorkspaceEdit,canArrangePages,pageAllows} from "./protection";
import {cropTargetsFromMargins,validPageCrop,type CropMargins} from "./page-crop";
import {planPageNumbers,withoutPageNumbers,type PageNumberOptions} from "./page-numbering";
import type {DocumentBookmark,EditorDocument,History,PagePlan,Rotation} from "./types";
import type {DocumentSession} from "./workspace";

export interface OrganizerSelection{ids:string[];anchorId:string;focusId:string}
export interface OrganizerFrame{document:EditorDocument;selection:OrganizerSelection}
export interface OrganizerImport{pages:PagePlan[];bookmarks:DocumentBookmark[];bookmarkError?:string}
export interface OrganizerPdfImport extends OrganizerImport{name:string}
export type OrganizerAction={type:"rotate";direction:-1|1}|{type:"crop";margins:CropMargins}|{type:"number";options:PageNumberOptions;batchId:string}|{type:"removeNumbers"}|{type:"duplicate";ids:string[]}|{type:"delete"}|{type:"move";boundary:number}|{type:"insert";insertion:OrganizerImport;position?:"before"|"after"|"end"}|{type:"replace";insertion:OrganizerImport};
export function createOrganizer(document:EditorDocument):OrganizerFrame{
 const id=document.pages.find(p=>p.id===document.selectedPageId)?.id??document.pages[0]?.id;
 if(!id||document.pages.length>10000)throw Error("Organizing requires 1 to 10,000 pages.");
 return {document,selection:{ids:[id],anchorId:id,focusId:id}};
}
export function selectOrganizer(frame:OrganizerFrame,id:string,options:{toggle?:boolean;range?:boolean;focusOnly?:boolean}):OrganizerFrame{
 const pages=frame.document.pages,at=pages.findIndex(p=>p.id===id);if(at<0)return frame;
 if(options.focusOnly)return {...frame,selection:{...frame.selection,focusId:id}};
 let selected=new Set(options.toggle?frame.selection.ids:[]),anchor=id;
 if(options.range){
  anchor=pages.some(p=>p.id===frame.selection.anchorId)?frame.selection.anchorId:id;
  const start=pages.findIndex(p=>p.id===anchor);for(let i=Math.min(at,start);i<=Math.max(at,start);i++)selected.add(pages[i].id);
 }else if(options.toggle&&selected.has(id))selected.delete(id);else selected.add(id);
 return {...frame,selection:{ids:pages.filter(p=>selected.has(p.id)).map(p=>p.id),anchorId:anchor,focusId:id}};
}
export function selectAllOrganizer(frame:OrganizerFrame):OrganizerFrame{return {...frame,selection:{...frame.selection,ids:frame.document.pages.map(p=>p.id),anchorId:frame.document.pages[0].id}};}
export function organizerKeyTarget(frame:OrganizerFrame,key:string,columns:number):string|null{
 const pages=frame.document.pages,index=Math.max(0,pages.findIndex(p=>p.id===frame.selection.focusId)),cols=Number.isFinite(columns)?Math.max(1,Math.floor(columns)):1;
 const target=key==="Home"?0:key==="End"?pages.length-1:key==="ArrowLeft"?index-1:key==="ArrowRight"?index+1:key==="ArrowUp"?index-cols:key==="ArrowDown"?index+cols:null;
 return target===null?null:pages[Math.max(0,Math.min(pages.length-1,target))]?.id??null;
}
export function organizerReplacement(frame:OrganizerFrame){
 const selected=new Set(frame.selection.ids),indexes:number[]=[],retained:PagePlan[]=[];
 frame.document.pages.forEach((page,index)=>{
  if(selected.has(page.id))indexes.push(index);else retained.push(page);
 });
 if(!indexes.length)throw Error("Select pages to replace.");
 const scattered=indexes.at(-1)!-indexes[0]+1!==indexes.length;
 const bookmarks=frame.document.bookmarks&&filterBookmarks(frame.document.bookmarks,retained);
 return {indexes,retained,scattered,bookmarks};
}
export function organizePages(frame:OrganizerFrame,action:OrganizerAction):OrganizerFrame{
 const document=frame.document,original=document.pages,ids=new Set(frame.selection.ids),known=new Set(original.map(p=>p.id));
 if(!canArrangePages(original))throw Error("These pages do not permit document assembly.");
 if([...ids].some(id=>!known.has(id)))throw Error("The selected pages changed. Select them again.");
 if(action.type==="insert"||action.type==="replace"){
  const incoming=action.insertion,incomingIds=incoming.pages.map(page=>page.id);
  if(!incomingIds.length||new Set(incomingIds).size!==incomingIds.length||incomingIds.some(id=>!id||known.has(id)))throw Error("The inserted PDF has invalid page identities.");
  const replacement=action.type==="replace"?organizerReplacement(frame):null;
  if(original.length-(replacement?.indexes.length??0)+incomingIds.length>10000)throw Error("A document can contain at most 10,000 pages.");
  if(!canArrangePages(incoming.pages))throw Error("This PDF does not allow combining pages.");
  const first=incomingIds[0],bookmarkError=document.bookmarkError??incoming.bookmarkError;
  const bookmarks=[...((replacement?replacement.bookmarks:document.bookmarks)??[]),...incoming.bookmarks];
  if(bookmarks.length>MAX_BOOKMARKS)throw Error("These pages would exceed the 4000-bookmark limit.");
  let draft:EditorDocument;
  if(replacement){
   const {indexes,scattered}=replacement;
   if(scattered&&indexes.length!==incoming.pages.length)throw Error(`Choose ${indexes.length} replacement pages for the scattered selection.`);
   const pages=[...original];
   if(scattered)indexes.forEach((index,offset)=>{pages[index]=incoming.pages[offset];});
   else pages.splice(indexes[0],indexes.length,...incoming.pages);
   draft={...document,pages,selectedPageId:first,selectedOverlayId:null};
  }else{
   const focus=original.findIndex(page=>page.id===frame.selection.focusId);
   if(focus<0)throw Error("Choose a page to insert after.");
   const position=action.type==="insert"?action.position:undefined;
   const boundary=position==="end"?original.length:focus+(position==="before"?0:1);
   draft=insertPages(document,incoming.pages,boundary);
  }
  return {document:{...draft,
   ...(document.bookmarks!==undefined||bookmarks.length?{bookmarks}:{}),...(bookmarkError?{bookmarkError}:{})},
   selection:{ids:incomingIds,focusId:first,anchorId:first}};
 }
 if(!ids.size)return frame;
 const selected=original.filter(p=>ids.has(p.id));let pages=original,selection=frame.selection;
 if(action.type==="rotate")pages=original.map(p=>ids.has(p.id)?{...p,rotation:((p.rotation+action.direction*90+360)%360) as Rotation}:p);
 else if(action.type==="crop"){
  const targets=original.flatMap((page,index)=>ids.has(page.id)?[{page,number:index+1}]:[]);
  const cropped=new Map(cropTargetsFromMargins(targets,action.margins).map(page=>[page.id,page]));
  pages=original.map(page=>cropped.get(page.id)??page);
  if(pages.every((page,index)=>page===original[index]))return frame;
 }
 else if(action.type==="number"||action.type==="removeNumbers"){
  const targets=original.flatMap((page,index)=>ids.has(page.id)?[{page,number:index+1}]:[]);
  const updated=action.type==="number"?planPageNumbers(targets,action.options,action.batchId,original.length):targets.map(withoutPageNumbers);
  const byPage=new Map(updated.map(page=>[page.id,page]));
  pages=original.map(page=>byPage.get(page.id)??page);
  if(pages.every((page,index)=>page===original[index]))return frame;
 }
 else if(action.type==="duplicate"){
  if(original.length+selected.length>10000)throw Error("A document can contain at most 10,000 pages.");
  if(action.ids.length!==selected.length||new Set(action.ids).size!==action.ids.length||action.ids.some(id=>!id||known.has(id)))throw Error("Copies require unique new page IDs.");
  const copies=selected.map((p,i)=>({...p,id:action.ids[i],overlays:p.overlays.map(cloneOverlay)}));
  const at=original.findIndex(p=>p.id===selected.at(-1)!.id)+1;pages=[...original.slice(0,at),...copies,...original.slice(at)];
  selection={ids:action.ids,anchorId:action.ids[0],focusId:action.ids[0]};
 }else if(action.type==="delete"){
  if(ids.size===original.length)throw Error("Keep at least one page in the document.");
  pages=original.filter(p=>!ids.has(p.id));const at=original.findIndex(p=>ids.has(p.id));
  const focus=pages.some(p=>p.id===selection.focusId)?selection.focusId:pages[Math.min(at,pages.length-1)].id;
  selection={ids:[focus],anchorId:focus,focusId:focus};
 }else{
  const at=action.boundary;if(!Number.isInteger(at)||at<0||at>original.length)throw Error("Choose a valid insertion page.");
  const destination=original.slice(0,at).filter(p=>!ids.has(p.id)).length,rest=original.filter(p=>!ids.has(p.id));
  pages=[...rest.slice(0,destination),...selected,...rest.slice(destination)];
  if(pages.every((p,i)=>p===original[i]))return frame;
 }
 const retained=new Set(selection.ids);
 return {document:{...document,pages,selectedPageId:selection.focusId,selectedOverlayId:null,...(action.type==="delete"&&document.bookmarks?{bookmarks:filterBookmarks(document.bookmarks,pages)}:{})},selection:{...selection,ids:pages.filter(p=>retained.has(p.id)).map(p=>p.id)}};
}
export function commitOrganizer(history:History<OrganizerFrame>,action:OrganizerAction):History<OrganizerFrame>{
 const next=organizePages(history.present,action);if(next===history.present)return history;
 return {past:[...history.past,history.present].slice(-100),present:next,future:[]};
}
/** The frozen document and its staged imports authorize the new arrangement. */
export function applyOrganizerDocument(session:DocumentSession,expected:EditorDocument,draft:EditorDocument,imported:PagePlan[]=[]):DocumentSession{
 const current=session.history.present;
 if(current.pages!==expected.pages||current.bookmarks!==expected.bookmarks||current.bookmarkError!==expected.bookmarkError)throw Error("The document changed while organizing. Close this workspace and try again.");
 if(!draft.pages.length||draft.pages.length>10000||new Set(draft.pages.map(p=>p.id)).size!==draft.pages.length||!draft.pages.some(p=>p.id===draft.selectedPageId))throw Error("The organized page selection is invalid.");
 const admitted=[...expected.pages,...imported];
 const originals=new Map(admitted.map(p=>[p.id,p])),sources=new Map<string,Set<number>>();
 for(const page of admitted){let indexes=sources.get(page.sourceId);if(!indexes){indexes=new Set();sources.set(page.sourceId,indexes);}indexes.add(page.pageIndex);}
 for(const page of draft.pages){const before=originals.get(page.id);if(!page.id||!sources.get(page.sourceId)?.has(page.pageIndex)||(before&&(before.sourceId!==page.sourceId||before.pageIndex!==page.pageIndex)))throw Error("An organized page has an unexpected source identity.");}
 if(draft.pages.some(page=>page.crop&&!validPageCrop(page,page.crop)))throw Error("An organized page has an invalid crop.");
 if(admitted.some(page=>{
  if(pageAllows(page,"editContent"))return false;
  const next=draft.pages.find(item=>item.id===page.id);
  return next&&JSON.stringify(next.crop)!==JSON.stringify(page.crop);
 }))throw Error("This document does not permit cropping the edited pages.");
 if(!canArrangePages(current.pages)||!canArrangePages(draft.pages)||!allowsWorkspaceEdit(current,draft))throw Error("This document does not permit page assembly.");
 if(planDigest(current)===planDigest(draft))return session;
 const addedSources=new Set(draft.pages.map(page=>page.sourceId));
 const sourceIds=imported.length?[...new Set([...session.sourceIds,...imported.map(page=>page.sourceId).filter(id=>addedSources.has(id))])]:session.sourceIds;
 return {...session,sourceIds,history:commit(session.history,()=>draft)};
}
