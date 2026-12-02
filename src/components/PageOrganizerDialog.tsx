import {useId,useMemo,useLayoutEffect,useEffect,useRef,useState,type KeyboardEvent,type DragEvent} from "react";
import {Modal} from "./Modal";
import {CropPageDialog} from "./CropPageDialog";
import {BlankPageDialog,type BlankPagePosition} from "./BlankPageDialog";
import {ImagePagesDialog} from "./ImagePagesDialog";
import {SplitPdfDialog} from "./SplitPdfDialog";
import {OrganizerPagePreview} from "./OrganizerPagePreview";
import {OrganizerInsertPdfDialog} from "./OrganizerInsertPdfDialog";
import {PageNumberDialog} from "./PageNumberDialog";
import {usePageWindow} from "./usePageWindow";
import {Thumbnail} from "./PageView";
import {createHistory,undo,redo,planDigest,uniqueId} from "../editor/model";
import {createOrganizer,selectOrganizer,selectAllOrganizer,organizerKeyTarget,organizerReplacement,commitOrganizer,type OrganizerAction,type OrganizerFrame,type OrganizerImport,type OrganizerPdfImport} from "../editor/page-organizer";
import {canArrangePages,pageAllows} from "../editor/protection";
import type {CropTarget} from "../editor/page-crop";
import type {PageNumberTarget} from "../editor/page-numbering";
import {PAGE_RANGE_EXAMPLE,selectPages} from "../editor/page-selection";
import {filterBookmarks,MAX_BOOKMARKS} from "../editor/bookmarks";
import type {FolioAdapter} from "../editor/adapter";
import type {DocumentInfo,EditorDocument,History,PagePlan} from "../editor/types";
import "./page-organizer.css";
interface Props{
 document:EditorDocument;adapter:FolioAdapter;onClose():void;onApply(draft:EditorDocument):void;
 onExtract(draft:EditorDocument,pages:PagePlan[]):Promise<string|null>;onSplitBusyChange?(busy:boolean):void;
 onImport?(draft:EditorDocument):Promise<OrganizerPdfImport|null>;onRetainImports?(ids:ReadonlySet<string>):void;suspended?:boolean;
 onCreatePages?(draft:EditorDocument,create:(adapter:FolioAdapter)=>Promise<DocumentInfo>,pageCount:number):Promise<OrganizerImport|null>;
}
export function PageOrganizerDialog({document,adapter,onClose,onApply,onExtract,onSplitBusyChange,onImport,onCreatePages,onRetainImports,suspended}:Props){
 const[history,setHistory]=useState(()=>createHistory(createOrganizer(document))),[activity,setActivity]=useState<"extract"|"import"|null>(null),[failure,setFailure]=useState<string|null>(null),[notice,setNotice]=useState<string|null>(null),[moveBefore,setMoveBefore]=useState("1");
 const[dragged,setDragged]=useState<string[]>([]),[dragOrigin,setDragOrigin]=useState<string|null>(null),[dropTarget,setDropTarget]=useState<{id:string;side:"before"|"after"}|null>(null);
 const[range,setRange]=useState(""),[rangeError,setRangeError]=useState<string|null>(null);
 const[cropTargets,setCropTargets]=useState<CropTarget[]|null>(null);
 const[numberTargets,setNumberTargets]=useState<PageNumberTarget[]|null>(null);
 const[creation,setCreation]=useState<"blank"|"images"|null>(null);
 const[pdfRequest,setPdfRequest]=useState<{source:OrganizerPdfImport;replacement?:{count:number;scattered:boolean;retainedBookmarks:number}}|null>(null);
 const[previewIndex,setPreviewIndex]=useState<number|null>(null);
 const[splitDraft,setSplitDraft]=useState<{document:EditorDocument;pages:PagePlan[];draftPageNumbers:number[]}|null>(null);
 const state=useRef(history);state.current=history;
 const historyFocus=useRef<HTMLElement|null>(null);
 const grid=useRef<HTMLDivElement>(null),initialFocus=useRef<HTMLButtonElement>(null),focusRequested=useRef(false),revealRequested=useRef(false),pending=useRef(false),alive=useRef(true);
 const drag=useRef<{ids:string[];pages:PagePlan[]}|null>(null);const helpId=useId();
 const rangeInput=useRef<HTMLInputElement>(null),rangeErrorId=useId();
 const busy=activity!==null,frame=history.present,selected=new Set(frame.selection.ids),count=selected.size,allowed=canArrangePages(document.pages),disabled=busy||!allowed;
 const canCrop=!!adapter.renderPagePlan&&count>0&&frame.document.pages.every(page=>!selected.has(page.id)||pageAllows(page,"editContent"));
 const changed=useMemo(()=>planDigest(frame.document)!==planDigest(document),[frame.document,document]),moveTarget=moveBefore.trim()?Number(moveBefore):NaN,validMove=Number.isInteger(moveTarget)&&moveTarget>=1&&moveTarget<=frame.document.pages.length+1;
 const windowed=usePageWindow(grid,{count:frame.document.pages.length,initialIndex:frame.document.pages.findIndex(p=>p.id===document.selectedPageId),retained:[frame.document.pages.findIndex(p=>p.id===frame.selection.focusId),frame.document.pages.findIndex(p=>p.id===dragOrigin)]});
 const install=(next:History<OrganizerFrame>)=>{state.current=next;setHistory(next);};
 const retainImports=(value:History<OrganizerFrame>)=>{
  if(!onRetainImports)return;
  const sources=new Set<string>();
  for(const frame of [...value.past,value.present,...value.future])
   for(const page of frame.document.pages)sources.add(page.sourceId);
  onRetainImports(sources);
 };
 const commitAction=(action:OrganizerAction)=>{
  const before=state.current,next=commitOrganizer(before,action);
  if(next!==before&&(before.future.length||next.past.length===before.past.length))retainImports(next);
  install(next);
 };
 const cancelDrag=()=>{drag.current=null;setDragged([]);setDragOrigin(null);setDropTarget(null);};
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{cancelDrag();},[frame.document.pages]);
 useLayoutEffect(()=>{
  const owner=historyFocus.current;historyFocus.current=null;
  // A native disabled button can drop focus to BODY without a focusin event.
  // Recover only the control that initiated history, and never steal new focus.
  const active=window.document.activeElement;
  if(owner&&(!owner.isConnected||owner.matches(":disabled"))&&(active===owner||active===window.document.body))focusRequested.current=true;
  if(busy||creation||pdfRequest||numberTargets||previewIndex!==null||(!focusRequested.current&&!revealRequested.current))return;revealRequested.current=false;windowed.reveal(frame.document.pages.findIndex(p=>p.id===frame.selection.focusId));if(!focusRequested.current)return;focusRequested.current=false;const target=Array.from(grid.current?.querySelectorAll<HTMLButtonElement>('[role="option"]')??[]).find(e=>e.dataset.pageId===frame.selection.focusId);target?.focus({preventScroll:true});target?.scrollIntoView?.({block:"nearest",inline:"nearest"});},[frame,busy,creation,pdfRequest,numberTargets,previewIndex,windowed.reveal]);
 const choose=(id:string,options:Parameters<typeof selectOrganizer>[2],focus=false)=>{if(pending.current)return;focusRequested.current=focus;if(focus)windowed.reveal(state.current.present.document.pages.findIndex(p=>p.id===id));const h=state.current;install({...h,present:selectOrganizer(h.present,id,options)});};
 const run=(action:OrganizerAction,focus=false)=>{if(pending.current||!allowed)return;try{focusRequested.current=focus;revealRequested.current=true;commitAction(action);setFailure(null);setNotice(null);}catch(e){setFailure(e instanceof Error?e.message:String(e));}};
 const travel=(direction:"undo"|"redo",focus=false,origin?:EventTarget|null)=>{if(pending.current)return;const active=window.document.activeElement;historyFocus.current=origin===active&&active instanceof HTMLElement?active:null;cancelDrag();focusRequested.current=focus;revealRequested.current=true;install(direction==="undo"?undo(state.current):redo(state.current));setFailure(null);setNotice(null);};
 const close=()=>{if(!pending.current)onClose();};
 const all=()=>{if(pending.current)return;const h=state.current;install({...h,present:selectAllOrganizer(h.present)});};
 const chooseRange=()=>{
  if(pending.current||!range.trim())return;
  const h=state.current;
  try{
   const ids=selectPages(h.present.document.pages,"range",null,range).map(page=>page.id);
   const first=ids[0];
   cancelDrag();setRangeError(null);focusRequested.current=true;
   install({...h,present:{...h.present,selection:{ids,anchorId:first,focusId:first}}});
  }catch(error){setRangeError(error instanceof Error?error.message:String(error));rangeInput.current?.focus();}
 };
 const extract=async()=>{
  if(pending.current||!count||!allowed||adapter.kind!=="native")return;
  if(frame.document.bookmarkError){setFailure("Resolve unreadable bookmarks in the Bookmarks panel before extracting pages.");return;}
  pending.current=true;setActivity("extract");setFailure(null);setNotice(null);cancelDrag();
  const draft=state.current.present.document,ids=new Set(state.current.present.selection.ids),pages=draft.pages.filter(p=>ids.has(p.id));
  try{const path=await onExtract(draft,pages);if(alive.current)setNotice(path?`Extracted ${pages.length} page${pages.length===1?"":"s"} to ${path}. The arrangement has not been applied.`:"Extraction cancelled. Your draft is unchanged.");}
  catch(e){if(alive.current)setFailure(e instanceof Error?e.message:String(e));}
  finally{pending.current=false;if(alive.current)setActivity(null);}
 };
 const openPdf=async(mode:"insert"|"replace")=>{
  if(pending.current||!onImport||!allowed||adapter.kind!=="native")return;
  pending.current=true;setActivity("import");setFailure(null);setNotice(null);cancelDrag();
  try{
   const frame=state.current.present;
   const replacement=mode==="replace"?organizerReplacement(frame):null;
   const source=await onImport(replacement?{...frame.document,pages:replacement.retained}:frame.document);
   if(alive.current&&source)setPdfRequest({source,replacement:replacement?{
    count:replacement.indexes.length,scattered:replacement.scattered,retainedBookmarks:replacement.bookmarks?.length??0,
   }:undefined});
  }catch(error){if(alive.current)setFailure(error instanceof Error?error.message:String(error));}
  finally{pending.current=false;if(alive.current){focusRequested.current=true;setActivity(null);}}
 };
 const closePdf=()=>{focusRequested.current=true;setPdfRequest(null);};
 const openCreation=(kind:NonNullable<typeof creation>)=>{
  if(pending.current||!allowed||!onCreatePages)return;
  cancelDrag();setFailure(null);setNotice(null);setCreation(kind);
 };
 const closeCreation=()=>{focusRequested.current=true;setCreation(null);};
 const createPages=async(position:BlankPagePosition,pageCount:number,create:(adapter:FolioAdapter)=>Promise<DocumentInfo>)=>{
  if(pending.current||!allowed||!onCreatePages)return false;
  pending.current=true;
  try{
   const insertion=await onCreatePages(state.current.present.document,create,pageCount);
   if(!alive.current||!insertion)return false;
   commitAction({type:"insert",insertion,position});return true;
  }finally{pending.current=false;}
 };
 const split=()=>{
  if(pending.current||!allowed||!count||adapter.kind!=="native")return;
  cancelDrag();setFailure(null);setNotice(null);
  const pages:PagePlan[]=[],draftPageNumbers:number[]=[];
  frame.document.pages.forEach((page,index)=>{if(selected.has(page.id)){pages.push(page);draftPageNumbers.push(index+1);}});
  setSplitDraft({document:frame.document,pages,draftPageNumbers});
 };
 const apply=()=>{if(pending.current||!changed||!allowed)return;try{onApply({...state.current.present.document,selectedPageId:state.current.present.selection.focusId});}catch(e){setFailure(e instanceof Error?e.message:String(e));}};

 const key=(e:KeyboardEvent<HTMLButtonElement>,id:string)=>{
  if(pending.current){e.preventDefault();return;}
  const command=e.ctrlKey||e.metaKey;
  if(command&&e.key.toLowerCase()==="a"){e.preventDefault();e.stopPropagation();all();return;}
  if(e.key===" "||e.key==="Enter"){e.preventDefault();choose(id,{toggle:command,range:e.shiftKey},true);return;}
  if(e.key==="Delete"){e.preventDefault();if(count&&count<frame.document.pages.length)run({type:"delete"},true);return;}
  const target=organizerKeyTarget(state.current.present,e.key,windowed.metrics.columns);
  if(target){e.preventDefault();choose(target,{range:e.shiftKey,toggle:command,focusOnly:command&&!e.shiftKey},true);}
 };
 const side=(e:DragEvent<HTMLButtonElement>)=>{const rect=e.currentTarget.getBoundingClientRect();return !rect.width||e.clientX<rect.left+rect.width/2?"before" as const:"after" as const;};
 const localKey=(e:KeyboardEvent<HTMLDivElement>)=>{
   if(e.key==="Escape"&&drag.current){e.preventDefault();e.stopPropagation();cancelDrag();return;}
   const typing=e.target instanceof HTMLElement&&e.target.matches("input,textarea,[contenteditable=true]");
   if((e.ctrlKey||e.metaKey)&&!typing&&["z","y"].includes(e.key.toLowerCase())){e.preventDefault();e.stopPropagation();travel(e.key.toLowerCase()==="y"||e.shiftKey?"redo":"undo",!!grid.current?.contains(e.target as Node),e.target);}
 };
 return <><Modal active={!suspended&&!cropTargets&&!numberTargets&&!splitDraft&&!creation&&!pdfRequest&&previewIndex===null} className="page-organizer-dialog" title="Organize pages" description="Arrange a draft here, then Apply it as one document Undo step. Cancel leaves the document unchanged." onClose={close} initialFocusRef={initialFocus}>
  <div className="organizer-body" onKeyDownCapture={localKey}>
   <div className="organizer-actions" role="group" aria-label="Page arrangement actions">
    <button className="button" disabled={disabled||!history.past.length} onClick={event=>travel("undo",false,event.currentTarget)}>Undo page action</button><button className="button" disabled={disabled||!history.future.length} onClick={event=>travel("redo",false,event.currentTarget)}>Redo page action</button>
    <button className="button" disabled={disabled||!count} onClick={()=>run({type:"rotate",direction:-1})}>Rotate left</button><button className="button" disabled={disabled||!count} onClick={()=>run({type:"rotate",direction:1})}>Rotate right</button>
    {onImport&&adapter.kind==="native"&&<>
     <button className="button" disabled={disabled||frame.document.pages.length>=10000} onClick={()=>void openPdf("insert")}>Insert PDF…</button>
     <button className="button" disabled={disabled||!count} onClick={()=>void openPdf("replace")}>Replace selected pages…</button>
    </>}
    {onCreatePages&&adapter.kind==="native"&&adapter.createBlankDocument&&<button className="button" disabled={disabled||frame.document.pages.length>=10000} onClick={()=>openCreation("blank")}>Insert blank page…</button>}
    {onCreatePages&&adapter.kind==="native"&&adapter.pickImages&&adapter.createImageDocument&&<button className="button" disabled={disabled||frame.document.pages.length>=10000} onClick={()=>openCreation("images")}>Insert image pages…</button>}
    {!!adapter.renderPagePlan&&<button className="button" disabled={disabled||!canCrop} onClick={()=>{
     if(pending.current)return;
     cancelDrag();setCropTargets(frame.document.pages.flatMap((page,index)=>selected.has(page.id)?[{page,number:index+1}]:[]));
    }}>Crop selected pages…</button>}
    {!!adapter.renderPagePlan&&<button className="button" disabled={disabled||!count} onClick={()=>{
     if(pending.current)return;
     cancelDrag();setNumberTargets(frame.document.pages.flatMap((page,index)=>selected.has(page.id)?[{page,number:index+1}]:[]));
    }}>Add page numbers…</button>}
    <button className="button" disabled={disabled||!count||frame.document.pages.length+count>10000} onClick={()=>run({type:"duplicate",ids:frame.selection.ids.map(()=>uniqueId("page"))})}>Duplicate selected</button><button className="button" disabled={disabled||!count||count===frame.document.pages.length} onClick={()=>run({type:"delete"})}>Delete selected</button>
    <button className="button" disabled={disabled||!count} onClick={()=>run({type:"move",boundary:0})}>Move to start</button><button className="button" disabled={disabled||!count} onClick={()=>run({type:"move",boundary:frame.document.pages.length})}>Move to end</button>
    <label>Move before page <input type="number" min="1" max={frame.document.pages.length+1} disabled={disabled} value={moveBefore} onChange={e=>setMoveBefore(e.target.value)} aria-invalid={!validMove}/></label><button className="button" disabled={disabled||!count||!validMove} onClick={()=>run({type:"move",boundary:moveTarget-1})}>Move</button>
   </div>
   <div className="organizer-selection"><span role="status">{count} of {frame.document.pages.length} pages selected</span><button className="button" disabled={busy} onClick={all}>Select all</button><button className="button" disabled={busy||!count} onClick={()=>{const h=state.current;install({...h,present:{...h.present,selection:{...h.present.selection,ids:[]}}});}}>Clear selection</button></div>
   <div className="organizer-selection">
    <label className="organizer-range">Pages to select <input ref={rangeInput} value={range} placeholder={PAGE_RANGE_EXAMPLE} disabled={busy}
      aria-invalid={!!rangeError} aria-describedby={rangeError?rangeErrorId:undefined}
      onChange={event=>{setRange(event.target.value);setRangeError(null);}}
      onKeyDown={event=>{if(event.key==="Enter"&&!event.nativeEvent.isComposing){event.preventDefault();chooseRange();}}}/></label>
    <button className="button" disabled={busy||!range.trim()} onClick={chooseRange}>Select page range</button>
    {!!adapter.renderPagePlan&&<button className="button" disabled={busy} onClick={()=>{
     if(pending.current)return;
     const focused=state.current.present,index=focused.document.pages.findIndex(page=>page.id===focused.selection.focusId);
     if(index>=0){cancelDrag();setPreviewIndex(index);}
    }}>Preview page</button>}
    {rangeError&&<p className="error-note organizer-range-error" id={rangeErrorId} role="alert">{rangeError}</p>}
   </div>
   <p className="organizer-help" id={helpId}>Ctrl-click toggles pages. Shift-click selects a range. Arrow keys move through the grid. Shift extends selection. Drag selected pages to reorder. Move before page {frame.document.pages.length+1} places them at the end.</p>
   <div ref={grid} className="organizer-grid" role="listbox" aria-label="Pages to organize" aria-multiselectable="true" aria-describedby={helpId} onDragOver={e=>{if(disabled||!drag.current)return;e.preventDefault();e.dataTransfer.dropEffect="move";const box=e.currentTarget.getBoundingClientRect();if(e.clientY<box.top+28)e.currentTarget.scrollTop-=16;else if(e.clientY>box.bottom-28)e.currentTarget.scrollTop+=16;}}>
    <div className="organizer-grid-content" style={{position:"relative",height:windowed.totalHeight}}>
    {windowed.indices.map(index=>{const page=frame.document.pages[index],labelId=`${helpId}-label-${index}`;return <button key={page.id} style={windowed.style(index)} aria-posinset={index+1} aria-setsize={frame.document.pages.length} ref={page.id===document.selectedPageId?initialFocus:undefined} type="button" role="option" aria-selected={selected.has(page.id)} aria-label={`Page ${index+1} of ${frame.document.pages.length}`} aria-describedby={page.pageLabel?labelId:undefined} data-page-id={page.id} data-page-index={page.pageIndex} tabIndex={page.id===frame.selection.focusId?0:-1} disabled={busy} draggable={!disabled} className={`organizer-page${selected.has(page.id)?" selected":""}${dragged.includes(page.id)?" dragging":""}${dropTarget?.id===page.id?` drop-${dropTarget.side}`:""}`}
     onClick={e=>choose(page.id,{toggle:e.ctrlKey||e.metaKey,range:e.shiftKey})} onKeyDown={e=>key(e,page.id)}
     onDragStart={e=>{if(disabled||!e.dataTransfer){e.preventDefault();return;}const h=state.current;const f=h.present.selection.ids.includes(page.id)?h.present:selectOrganizer(h.present,page.id,{});install({...h,present:f});drag.current={ids:f.selection.ids,pages:f.document.pages};setDragged(f.selection.ids);setDragOrigin(page.id);e.dataTransfer.setData("text/plain",page.id);e.dataTransfer.effectAllowed="move";}}
     onDragEnd={cancelDrag} onDragOver={e=>{if(disabled||!drag.current||drag.current.ids.includes(page.id))return;e.preventDefault();e.dataTransfer.dropEffect="move";setDropTarget({id:page.id,side:side(e)});}}
     onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setDropTarget(null);}}
     onDrop={e=>{e.preventDefault();const owned=drag.current;cancelDrag();if(disabled||!owned||owned.pages!==state.current.present.document.pages||owned.ids.includes(page.id))return;const at=state.current.present.document.pages.findIndex(p=>p.id===page.id);if(at<0)return;const h=state.current;install({...h,present:{...h.present,selection:{...h.present.selection,ids:owned.ids}}});run({type:"move",boundary:at+(side(e)==="after"?1:0)});}}>
     <span className="organizer-page-preview"><Thumbnail adapter={adapter} page={page}/></span>
     <span className="organizer-page-caption"><span className="organizer-page-number">Page {index+1}{selected.has(page.id)?" ✓":""}</span>
      {page.pageLabel&&<span className="page-source-label organizer-page-label" id={labelId} title={page.pageLabel}>Page label: <bdi>{page.pageLabel}</bdi></span>}
     </span>
     <span className="organizer-page-rotation">{page.rotation?`${page.rotation}° rotation`:"Original rotation"}</span>
    </button>;})}
    </div>
   </div>
  </div>
  <div className="organizer-feedback">{failure&&<p className="error-note" role="alert">{failure}</p>}{notice&&<p role="status">{notice}</p>}{activity&&<p role="status">{activity==="import"?"Opening PDF…":"Saving selected pages… Finish or cancel the native Save dialog to continue."}</p>}</div>
  <div className="dialog-actions" onKeyDownCapture={localKey}><button className="button" disabled={disabled||!count||adapter.kind!=="native"} onClick={()=>void extract()}>Extract selected…</button>{adapter.kind==="native"&&<button className="button" disabled={disabled||!count} onClick={split}>Split selected pages…</button>}<span className="organizer-footer-spacer"/><button className="button" disabled={busy} onClick={close}>Cancel</button><button className="button primary" disabled={disabled||!changed} onClick={apply}>Apply arrangement</button></div>
 </Modal>
 {pdfRequest&&<OrganizerInsertPdfDialog source={pdfRequest.source} adapter={adapter} replacement={pdfRequest.replacement}
  pageCapacity={10000-frame.document.pages.length+(pdfRequest.replacement?.count??0)}
  bookmarkCapacity={MAX_BOOKMARKS-(pdfRequest.replacement?.retainedBookmarks??frame.document.bookmarks?.length??0)}
  onClose={()=>{retainImports(state.current);closePdf();}}
  onInsert={(insertion,position)=>{commitAction(pdfRequest.replacement?{type:"replace",insertion}:{type:"insert",insertion,position});closePdf();}}/>}
 {previewIndex!==null&&<OrganizerPagePreview adapter={adapter} pages={frame.document.pages} initialIndex={previewIndex}
  onClose={pageId=>{choose(pageId,{focusOnly:true},true);setPreviewIndex(null);}}/>}
 {creation==="blank"&&<BlankPageDialog inserting organizing onClose={closeCreation}
  onCreate={({width,height,position})=>createPages(position,1,source=>source.createBlankDocument!(width,height))}/>}
 {creation==="images"&&<ImagePagesDialog inserting organizing onClose={closeCreation} onPick={()=>adapter.pickImages!()}
  onCreate={(paths,options,position)=>createPages(position,paths.length,source=>source.createImageDocument!(paths,options))}/>}
 {cropTargets&&<CropPageDialog adapter={adapter} batch={cropTargets}
  page={(cropTargets.find(target=>target.page.id===frame.selection.focusId)??cropTargets[0]).page}
  onCancel={()=>setCropTargets(null)} onApply={margins=>{run({type:"crop",margins});setCropTargets(null);}}/>}
 {numberTargets&&<PageNumberDialog adapter={adapter} targets={numberTargets} pageCount={frame.document.pages.length} focusedPageId={frame.selection.focusId}
  onClose={()=>{focusRequested.current=true;setNumberTargets(null);}}
  onRemove={()=>{run({type:"removeNumbers"},true);setNumberTargets(null);}}
  onApply={(options,batchId)=>{run({type:"number",options,batchId},true);setNumberTargets(null);}}/>}
 {splitDraft&&<SplitPdfDialog pages={splitDraft.pages} draftPageNumbers={splitDraft.draftPageNumbers}
  bookmarks={splitDraft.document.bookmarks&&filterBookmarks(splitDraft.document.bookmarks,splitDraft.pages)}
  bookmarkError={splitDraft.document.bookmarkError} metadata={splitDraft.document.metadata}
  onBusyChange={value=>{pending.current=value;onSplitBusyChange?.(value);}} onClose={()=>setSplitDraft(null)}
  onComplete={result=>{
   setSplitDraft(null);
   setNotice(`Split ${splitDraft.pages.length} selected ${splitDraft.pages.length===1?"page":"pages"} into ${result.count} PDF${result.count===1?"":"s"} in ${result.folder}. The arrangement has not been applied.`);
  }}/>}
 </>;
}
