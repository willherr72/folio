import {useEffect,useId,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import {Modal} from './Modal';
import type {WorkspaceReplacementRequest,WorkspaceReplacementResult} from '../editor/workspace-replacement';
import {uniqueReplacementMatches,WorkspaceReplacementWorkflow,type CheckedWorkspaceReplacementPreview} from '../editor/workspace-replacement-workflow';
import type {ReplacementMatchIdentity,ReplacementPageRefusal,ReplacementParagraphSpan,ReplacementResultView,RetainedReplacementMatches,WorkspaceReplacementDraft,WorkspaceReplacementIntent,WorkspaceReplacementMatch,WorkspaceReplacementPlan,WorkspaceReplacementProgress} from '../editor/workspace-replacement-transport';
import type {MatchRemovalArea} from '../editor/text-removal-workflow';
import {normalizeSearchQuery} from '../editor/search-matching';
import {normalizeParagraphLineBreaks} from '../editor/styled-paragraph';
import {PAGE_RANGE_EXAMPLE,selectPages} from '../editor/page-selection';
import {searchNavigationRect,type SearchMatch,type SearchRect} from '../editor/search';
import {pageVisibleRect} from '../editor/geometry';
import type {PagePlan} from '../editor/types';
import './workspace-replacement.css';

interface Props {request:WorkspaceReplacementRequest;query:string;initialReplacement?:string;initialPreserveCase?:boolean;initialSelection?:WorkspaceReplacementIntent['selected'];initialFindMatch?:SearchMatch;currentPageId?:string;initialScopePageId?:string;initialPageRange?:string;initialResultView?:ReplacementResultView;initialPageRefusal?:ReplacementPageRefusal;initialRetainedMatches?:RetainedReplacementMatches;editedPageId?:string;recheckOnOpen?:boolean;paragraphSetupAtCapacity?:boolean;options:WorkspaceReplacementIntent['options'];isCurrent():boolean;borrowedIds():Iterable<string>;onApply(result:WorkspaceReplacementResult,draft:WorkspaceReplacementDraft,checkRemaining:boolean):boolean;onCancel(draft?:WorkspaceReplacementDraft):void;onLocate?(pageId:string,rect:SearchRect,draft:WorkspaceReplacementDraft):boolean;onReviewRemoval?(areas:readonly MatchRemovalArea[],draft:WorkspaceReplacementDraft):boolean;onEditParagraph?(pageId:string,matches:readonly (readonly ReplacementParagraphSpan[])[],draft:WorkspaceReplacementDraft,isCurrent:()=>boolean,scope:'anchor-paragraph'|undefined,identities:readonly ReplacementMatchIdentity[]):Promise<boolean>}
const message=(error:unknown)=>error instanceof Error?error.message:String(error);
const wholePieceRemoval='This replacement would remove an entire PDF text piece.';
function verifiedFindMatch(plan:WorkspaceReplacementPlan,seed:SearchMatch){
 const close=(a:number,b:number)=>Math.abs(a-b)<=0.01;
 const matches=plan.pages.find(page=>page.pageId===seed.pageId)?.matches??[];
 const [match,other]=matches.filter(row=>row.overlayId===(seed.overlayId??null)&&row.rects.length===seed.rects.length&&seed.rects.length>0
  &&row.rects.every((rect,index)=>{
   const expected=seed.rects[index];
   return close(rect.x,expected.x)&&close(rect.y,expected.y)&&close(rect.width,expected.width)&&close(rect.height,expected.height);
  }));
 return other?undefined:match;
}
function fontRecoverySpans(match:WorkspaceReplacementMatch):ReplacementParagraphSpan[]|undefined {
 const spans=match.paragraphSpans;
 if(match.blockerCode==='missingFontCharacter'&&match.selected&&spans?.length===1){
  return spans;
 }
}
const revoke=(url:string)=>{if(url.startsWith('blob:'))URL.revokeObjectURL(url);};
const MATCHES_PER_PAGE=100;
const RECENT_COMPARISON_PAGES=2;
const PREVIEW_VIEWS={both:'Both',before:'Before',after:'After'} as const;
const EMPTY_RASTER={key:'',before:'',after:'',beforeLoaded:false,afterLoaded:false,error:null};
type ComparisonImages=Pick<typeof EMPTY_RASTER,'before'|'after'>;
function removeComparison(cache:Map<string,ComparisonImages>,pageId:string){
 const images=cache.get(pageId);
 if(!images)return;
 cache.delete(pageId);
 revoke(images.before);
 if(images.after!==images.before)revoke(images.after);
}
type MatchFilter=ReplacementResultView['filter'];
type ReplacementTextField='query'|'replacement';
type RevisedSelection={
 selected:NonNullable<WorkspaceReplacementIntent['selected']>;
 review?:{pageId:string;index:number};
};
export function WorkspaceReplacementDialog(props:Props){
 const latest=useRef(props);latest.current=props;const input=useRef<HTMLInputElement>(null);
 const checkButton=useRef<HTMLButtonElement>(null);
 const applyButton=useRef<HTMLButtonElement>(null);
 const matchResults=useRef<HTMLElement>(null);
 const matchList=useRef<HTMLDivElement>(null);
 const matchFilterPicker=useRef<HTMLSelectElement>(null);
 const matchPageInput=useRef<HTMLInputElement>(null);
 const previewPicker=useRef<HTMLSelectElement>(null);
 const previewViewGroup=useId();
 const flow=useRef<WorkspaceReplacementWorkflow|null>(null),version=useRef(0);
 const paragraphSetup=useRef<number|null>(null);
 const retainedMatches=useRef(props.initialRetainedMatches);
 const findMatch=useRef(props.initialFindMatch);
 const findRowToReveal=useRef<number|null>(null);
 const [intent,setIntent]=useState<WorkspaceReplacementIntent>(()=>({query:props.query,replacement:normalizeParagraphLineBreaks(props.initialReplacement??''),options:{...props.options},...(props.initialPreserveCase&&!props.options.matchCase?{preserveCase:true}:{}),selected:props.initialFindMatch?[]:props.initialSelection??null,scopePageId:props.initialScopePageId}));
 const composingField=useRef<ReplacementTextField|null>(null);
 const [composition,setComposition]=useState<{field:ReplacementTextField;text:string}|null>(null);
 const [pageRange,setPageRange]=useState(props.initialPageRange);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState<string|null>('Preparing document…'),[error,setError]=useState<string|null>(null);
 const [connectionError,setConnectionError]=useState<string|null>(null);
 const [openingAttempt,setOpeningAttempt]=useState(0);
 const [progress,setProgress]=useState<WorkspaceReplacementProgress|null>(null);
 const [plan,setPlan]=useState<WorkspaceReplacementPlan|null>(null),[preview,setPreview]=useState<CheckedWorkspaceReplacementPreview|null>(null);
 const [previewFailure,setPreviewFailure]=useState<{message:string;pageId?:string;matchIndices?:number[]}|null>(null);
 const [pageId,setPageId]=useState('');
 const [detailIndex,setDetailIndex]=useState<number|null>(null);
 const [markMatches,setMarkMatches]=useState(true);
 const [previewView,setPreviewView]=useState<keyof typeof PREVIEW_VIEWS>('both');
 const [rasterAttempt,setRasterAttempt]=useState(0);
 const [expired,setExpired]=useState(false);
 const [matchPage,setMatchPage]=useState(0),[recheckReason,setRecheckReason]=useState<'selection'|'replacement'|'preview-stopped'|'preview-discarded'|null>(null);
 const pageNumbers=useMemo(()=>new Map(props.request.document.pages.map((page,index)=>[page.id,index+1])),[props.request]);
 const [matchFilter,setMatchFilter]=useState<MatchFilter>(props.initialResultView?.filter??'all');
 const [matchPageNumber,setMatchPageNumber]=useState(()=>{
  const number=pageNumbers.get(props.initialResultView?.pageId??'');
  return number===undefined?'':String(number);
 });
 const currentPageNumber=props.currentPageId? pageNumbers.get(props.currentPageId):undefined;
 const range=useMemo(()=>{
  if(pageRange===undefined)return {ids:undefined,error:null};
  try{return {ids:selectPages(props.request.document.pages,'range',null,pageRange).map(page=>page.id),error:null};}
  catch(cause){return {ids:undefined,error:message(cause)};}
 },[props.request,pageRange]);
 const [raster,setRaster]=useState<{key:string;before:string;after:string;beforeLoaded:boolean;afterLoaded:boolean;error:string|null}>(EMPTY_RASTER);
 const comparisons=useRef(new Map<string,ComparisonImages>());
 useEffect(()=>{
  let value:WorkspaceReplacementWorkflow;
  try{value=new WorkspaceReplacementWorkflow(props.request,{isCurrent:()=>latest.current.isCurrent(),borrowedIds:()=>latest.current.borrowedIds()});}
  catch(cause){setError(message(cause));setBusy(null);return;}
  flow.current=value;
  const openingVersion=version.current;
  void value.begin().then(()=>{
   if(flow.current!==value)return;
   setReady(true);
   setConnectionError(null);
   if(openingAttempt===0&&props.recheckOnOpen&&version.current===openingVersion)void prepare(false,undefined,props.initialPageRefusal);
   else setBusy(null);
  }).catch(cause=>{if(flow.current===value){setConnectionError(message(cause));setBusy(null);}});
  return()=>{flow.current=null;version.current++;paragraphSetup.current=null;value.dispose();};
 },[props.request,openingAttempt]);
 const replaceFailed=(value:WorkspaceReplacementWorkflow,cause:unknown)=>{
  if(!value.disposed){setError(message(cause));return;}
  setReady(false);
  setConnectionError(message(cause));
  setPreviewFailure(null);
  setRecheckReason('selection');
 };
 const reconnect=()=>{
  if(busy||!connectionError||!latest.current.isCurrent())return;
  setError(null);setConnectionError(null);setBusy('Preparing document…');
  input.current?.focus();
  setOpeningAttempt(attempt=>attempt+1);
 };
 useEffect(()=>{if(!props.isCurrent()){flow.current?.dispose();props.onCancel();}},[props.isCurrent,props.onCancel]);
 const cancel=()=>{version.current++;flow.current?.dispose();props.onCancel(draft());};
 const stopCheck=()=>{
  version.current++;
  flow.current?.invalidate();
  setProgress(null);
  setBusy('Stopping check…');
  input.current?.focus();
 };
 const stopPreview=()=>{
  version.current++;
  flow.current?.invalidate();
  setProgress(null);
  setRecheckReason(value=>value==='replacement'?value:'preview-stopped');
  setBusy('Stopping preview…');
  input.current?.focus();
 };
 const stopParagraphSetup=()=>{
  paragraphSetup.current=null;
  version.current++;
  setBusy(null);
  input.current?.focus();
 };
 const backToMatches=async()=>{
  const value=flow.current;
  if(!value||!preview||busy)return;
  const current=++version.current;
  setPreview(null);setRaster(EMPTY_RASTER);setError(null);
  setBusy('Discarding preview…');
  matchResults.current?.focus();
  try{
   const reusable=await value.discardPreview(preview);
   if(flow.current===value&&version.current===current)setRecheckReason(reusable?null:'preview-discarded');
  }catch(cause){
   if(flow.current===value&&version.current===current){
    replaceFailed(value,cause);setRecheckReason('preview-discarded');
   }
  }finally{if(flow.current===value)setBusy(null);}
 };
 const escape=()=>{
  switch(busy){
   case 'Checking matches…': stopCheck();return;
   case 'Creating preview…': stopPreview();return;
   case 'Preparing paragraph…': stopParagraphSetup();return;
   case 'Stopping check…':
   case 'Stopping preview…':
   case 'Discarding preview…': return;
   default: if(preview&&!busy)void backToMatches();else cancel();
  }
 };
 const edit=(change:Partial<WorkspaceReplacementIntent>,resetSelection=true)=>{
  if(resetSelection){
   retainedMatches.current=undefined;
   findMatch.current=undefined;
  }
  if(paragraphSetup.current!==null){
   paragraphSetup.current=null;
   setBusy(null);
  }
  version.current++;flow.current?.invalidate();setPreview(null);setError(null);setProgress(null);setPreviewFailure(null);
  if(!resetSelection&&plan){
   setRecheckReason('replacement');
   if(matchFilter==='blocked'){setMatchFilter('all');setMatchPage(0);}
  }
  else{
   setPlan(null);setMatchPage(0);setMatchFilter('all');setMatchPageNumber('');setPageId('');setDetailIndex(null);setRecheckReason(null);
  }
  setIntent(value=>({...value,...change,...(resetSelection?{selected:props.initialFindMatch?[]:null}:{})}));
 };
 const commitText=(field:ReplacementTextField,text:string)=>{
  const value=field==='replacement'?normalizeParagraphLineBreaks(text):text;
  if(value!==intent[field])edit({[field]:value},field==='query');
 };
 const textField=(field:ReplacementTextField)=>{
  type TextInputEvent={currentTarget:HTMLInputElement|HTMLTextAreaElement};
  const finish=(event:TextInputEvent)=>{
   if(composingField.current!==field)return;
   composingField.current=null;
   setComposition(null);
   commitText(field,event.currentTarget.value);
  };
  return {
   value:composition?.field===field?composition.text:intent[field],
   onCompositionStart:(event:TextInputEvent)=>{
    composingField.current=field;
    setComposition({field,text:event.currentTarget.value});
   },
   onCompositionEnd:finish,
   onBlur:finish,
   onChange:(event:TextInputEvent)=>{
    const text=event.currentTarget.value;
    if(composingField.current===field)setComposition({field,text});
    else commitText(field,text);
   },
  };
 };
 const replacementChanged=recheckReason==='replacement';
 const needsRecheck=recheckReason==='selection'||recheckReason==='preview-discarded'||replacementChanged;
 async function prepare(wantPreview=false,revised?:RevisedSelection,restoredRefusal?:ReplacementPageRefusal){
  const value=flow.current;
  if(!value||value.disposed||composingField.current!==null||range.error||(wantPreview&&!(revised?revised.selected.length>0:canPreview)))return;
  const current=++version.current;
  const isCurrent=()=>flow.current===value&&version.current===current;
  const report=(event:WorkspaceReplacementProgress)=>{if(isCurrent())setProgress(event);};
  let creating=false;
  setError(null);setPreview(null);setPreviewFailure(null);
  setProgress(null);
  let checkedPlan=plan;
  try{
   if(!wantPreview||needsRecheck||revised){
    setBusy('Checking matches…');
    if(!needsRecheck&&!revised){setPlan(null);setRecheckReason(null);}
    const selection={...intent,selected:revised?.selected??intent.selected,scopePageIds:range.ids};
    const retained=retainedMatches.current;
    if(retained&&selection.selected&&!revised){
     // Discover only the edited page. New ordinals must come from the new
     // document, and the full Check below binds them to the real transaction.
     const discovery=await value.check({...selection,selected:[],scopePageId:retained.pageId,scopePageIds:undefined});
     if(!isCurrent())return;
     const byKey=uniqueReplacementMatches(discovery.pages[0]?.matches??[]);
     selection.selected=[...selection.selected,...retained.keys.flatMap(key=>{
      const row=byKey.get(key);
      return row?[{pageId:retained.pageId,matchIndex:row.matchIndex}]:[];
     })];
    }
    const seed=revised?undefined:findMatch.current;
    if(seed){
     const discovery=await value.check({...selection,selected:[]},report);
     if(!isCurrent())return;
     checkedPlan=discovery;
     const match=verifiedFindMatch(discovery,seed);
     if(match){
      const selected=[{pageId:seed.pageId,matchIndex:match.matchIndex}];
      const confirmed=await value.check({...selection,selected},report);
      if(!isCurrent())return;
      if(verifiedFindMatch(confirmed,seed)?.matchIndex===match.matchIndex){
       checkedPlan=confirmed;selection.selected=selected;
       findRowToReveal.current=match.matchIndex;
       setMatchPage(Math.floor(match.matchIndex/MATCHES_PER_PAGE));
      }
     }
     if(checkedPlan===discovery)setError('Folio couldn’t uniquely identify the highlighted match. Choose the match manually.');
     findMatch.current=undefined;
    }else checkedPlan=await value.check(selection,report);
    if(!isCurrent())return;
    if(retained||seed){retainedMatches.current=undefined;setIntent(previous=>({...previous,selected:selection.selected}));}
    setPlan(checkedPlan);
    setRecheckReason(null);
    if(restoredRefusal&&intent.selected?.length===checkedPlan.selectedCount&&checkedPlan.canApply&&checkedPlan.affectedPageIds.includes(restoredRefusal.pageId)){
     setPreviewFailure(restoredRefusal);
    }
   }
   if(!wantPreview)return;
   if(!checkedPlan?.canApply){matchResults.current?.focus();return;}
   creating=true;
   setBusy('Creating preview…');setProgress(null);
   const result=await value.preview(checkedPlan,report);
   if(isCurrent()){
    const target=revised?.review??(detailIndex===null?undefined:{pageId,index:detailIndex});
    const preferred=[target?.pageId,pageId,props.request.document.selectedPageId].find(id=>id&&result.affectedPageIds.includes(id))??result.affectedPageIds[0];
    const page=result.before.find(page=>page.id===preferred);
    const match=target&&preferred===target.pageId&&checkedPlan.pages.find(page=>page.pageId===preferred)
     ?.matches.find(match=>match.selected&&!match.unchanged&&match.matchIndex===target.index);
    setPreview(result);setPageId(preferred);
    setDetailIndex(page&&match&&searchNavigationRect(page,match)?match.matchIndex:null);
   }
  }
  catch(cause){
   if(isCurrent()){
    const detail=message(cause);
    replaceFailed(value,cause);
    if(!value.disposed&&creating){
     // Only the native workspace text-batch diagnostic identifies a page.
     const pageNumber=Number(/^invalid request: Could not replace text on page ([1-9][0-9]{0,4})\. /.exec(detail)?.[1]);
     const failedPage=props.request.document.pages[pageNumber-1];
     const pageId=failedPage&&checkedPlan?.affectedPageIds.includes(failedPage.id)?failedPage.id:undefined;
     const single=/ \(Checked match ([1-9][0-9]{0,3})\.\)$/.exec(detail)?.[1];
     const group=/ \(Checked matches ([1-9][0-9]{0,3}(?:, [1-9][0-9]{0,3}){1,999})\.\)$/.exec(detail)?.[1];
     const matchIndices=(single??group)?.split(', ').map(index=>Number(index)-1);
     setPreviewFailure({message:detail,pageId,matchIndices});
    }
   }
  }
  finally{if(flow.current===value){setBusy(null);setProgress(null);}}
 }
 const rasterKey=preview?JSON.stringify([preview.previewId,pageId,rasterAttempt]):'';
 const previewIndex=preview?.affectedPageIds.indexOf(pageId)??-1;
 const previewPage=preview?.before.find(page=>page.id===pageId);
 const previewRect=previewPage&&pageVisibleRect(previewPage);
 const reviewTargets=useMemo(()=>{
  if(!preview||!plan)return [];
  const originalPages=new Map(preview.before.map(page=>[page.id,page]));
  const matchesByPage=new Map(plan.pages.map(page=>[page.pageId,page.matches]));
  return preview.affectedPageIds.flatMap((id,pageOrder)=>{
   const page=originalPages.get(id);
   const matches=matchesByPage.get(id);
   if(!page||!matches)return [];
   return matches.flatMap(match=>{
    if(!match.selected||match.unchanged)return [];
    const rect=searchNavigationRect(page,match);
    return rect?[{pageId:id,pageOrder,index:match.matchIndex,rect:pageVisibleRect({...page,crop:rect})}]:[];
   });
  });
 },[plan,preview]);
 const previewMarkers=useMemo(()=>reviewTargets.filter(marker=>marker.pageId===pageId),[reviewTargets,pageId]);
 const activeReview=reviewTargets.findIndex(marker=>marker.pageId===pageId&&marker.index===detailIndex);
 const detailMatch=reviewTargets[activeReview]?.rect;
 const firstOnOrAfterPage=reviewTargets.findIndex(marker=>marker.pageOrder>=previewIndex);
 const nextReview=activeReview>=0?activeReview+1:firstOnOrAfterPage;
 const previousReview=activeReview>=0?activeReview-1:(firstOnOrAfterPage<0?reviewTargets.length:firstOnOrAfterPage)-1;
 let previewArea=previewRect;
 let detailImage:CSSProperties|undefined;
 if(previewRect&&detailMatch){
  const width=Math.min(previewRect.width,Math.max(previewRect.width/2,detailMatch.width+48));
  const height=Math.min(previewRect.height,Math.max(previewRect.height/4,detailMatch.height+48));
  const x=Math.max(previewRect.x,Math.min(detailMatch.x+(detailMatch.width-width)/2,previewRect.x+previewRect.width-width));
  const y=Math.max(previewRect.y,Math.min(detailMatch.y+(detailMatch.height-height)/2,previewRect.y+previewRect.height-height));
  previewArea={x,y,width,height};
  detailImage={
   left:`${100*(previewRect.x-x)/width}%`,top:`${100*(previewRect.y-y)/height}%`,
   width:`${100*previewRect.width/width}%`,height:`${100*previewRect.height/height}%`,
  };
 }
 const previewAspect=previewArea?`${previewArea.width} / ${previewArea.height}`:undefined;
 useLayoutEffect(()=>{if(preview)previewPicker.current?.focus();},[preview]);
 function stepPreview(direction:-1|1){
  if(!preview||busy)return;
  const nextIndex=previewIndex+direction;
  const nextPage=preview.affectedPageIds[nextIndex];
  if(!nextPage)return;
  setPageId(nextPage);
  setDetailIndex(null);
  if(nextIndex===(direction<0?0:preview.affectedPageIds.length-1))previewPicker.current?.focus();
 }
 function showReview(index:number,direction:-1|1){
  const target=reviewTargets[index];
  if(!target||busy)return;
  setPageId(target.pageId);
  setDetailIndex(target.index);
  if(index===(direction<0?0:reviewTargets.length-1))previewPicker.current?.focus();
 }
 useEffect(()=>{
  setExpired(false);if(!preview)return;
  const remaining=preview.expiresAt-Date.now();if(remaining<=0){setExpired(true);return;}
  const timer=window.setTimeout(()=>setExpired(true),remaining);return()=>window.clearTimeout(timer);
 },[preview]);
 useEffect(()=>{
  const cache=comparisons.current;
  return()=>{for(const id of cache.keys())removeComparison(cache,id);};
 },[preview,props.request]);
 useEffect(()=>{
  if(!preview||!pageId)return;let active=true;const urls:string[]=[];const key=rasterKey;
  const cache=comparisons.current;
  const cached=cache.get(pageId);
  if(cached){
   cache.delete(pageId);cache.set(pageId,cached);
   setRaster({...EMPTY_RASTER,key,...cached});
   return;
  }
  const before=preview.before.find(p=>p.id===pageId),after=preview.after.find(p=>p.id===pageId);
  setRaster({...EMPTY_RASTER,key});
  if(!before||!after)return;
  const render=(page:typeof before)=>Promise.resolve().then(()=>{
   if(!active)throw new DOMException('Preview discarded.','AbortError');
   return props.request.adapter.renderPagePlan!(page,900);
  }).then(url=>{if(typeof url!=='string')throw new Error('Invalid page preview.');if(active)urls.push(url);else revoke(url);return url;});
  void Promise.allSettled([render(before),render(after)]).then(results=>{
   if(!active)return;
   if(results[0].status==='fulfilled'&&results[1].status==='fulfilled'){
    const images={before:results[0].value,after:results[1].value};
    urls.length=0;
    cache.set(pageId,images);
    const oldest=cache.keys().next().value;
    if(cache.size>RECENT_COMPARISON_PAGES&&oldest!==undefined)removeComparison(cache,oldest);
    setRaster({...EMPTY_RASTER,key,...images});
   }else{urls.splice(0).forEach(revoke);setRaster({...EMPTY_RASTER,key,error:'The page preview could not be rendered.'});}
  });
  return()=>{active=false;urls.splice(0).forEach(revoke);};
 },[preview,pageId,rasterKey,props.request]);
 const rasterError=raster.key===rasterKey?raster.error:null;
 const comparisonDecodeFailed=()=>{
  const cache=comparisons.current;
  const current=cache.get(pageId);
  if(current?.before===raster.before&&current.after===raster.after)removeComparison(cache,pageId);
  setRaster(value=>value.key===rasterKey?{...value,error:'The page preview could not be displayed.'}:value);
 };
 const imagesLoaded=raster.key===rasterKey&&raster.beforeLoaded&&raster.afterLoaded&&!rasterError;
 const imagesReady=!!preview&&!expired&&imagesLoaded&&!composition;
 async function apply(checkRemaining=false){
  const value=flow.current;if(!value||!preview||!imagesReady||busy||composingField.current!==null)return;const current=++version.current;setBusy('Applying replacements…');setError(null);
  try{await value.apply(preview,result=>latest.current.onApply(result,draft(),checkRemaining));}
  catch(cause){if(flow.current===value&&version.current===current){replaceFailed(value,cause);setPreview(null);}}
  finally{if(flow.current===value)setBusy(null);}
 }
 let validQuery=false,queryError:string|null=null;try{validQuery=!!normalizeSearchQuery(intent.query,intent.options);}catch(cause){queryError=message(cause);}
 const total=plan?.pages.reduce((n,p)=>n+p.matches.length,0)??0;
 const listed=plan?.pages.flatMap(page=>page.matches.map(match=>({pageId:page.pageId,match})))??[];
 const checked=listed.filter(row=>row.match.selected);
 const checkedEdits=checked.filter(row=>!row.match.unchanged);
 const onlyUnchanged=!replacementChanged&&checked.length>0&&checkedEdits.length===0;
 const canReviewRemoval=(match:WorkspaceReplacementMatch)=>props.onReviewRemoval&&!recheckReason&&match.selected
  &&!match.overlayId&&match.blocker===wholePieceRemoval&&match.rects.length>0&&match.rects.length<=64;
 const canReviewRemovalBatch=checked.length>1&&checked.every(({match})=>canReviewRemoval(match))
  &&checked.reduce((count,{match})=>count+match.rects.length,0)<=64;
 const refusedPageId=previewFailure?.pageId;
 const refusedPageNumber=refusedPageId===undefined?undefined:pageNumbers.get(refusedPageId);
 const remainingAfterRefusal=refusedPageId===undefined?[]:checked.filter(row=>row.pageId!==refusedPageId);
 const checkedOnRefusedPage=refusedPageId===undefined?[]:checked.filter(row=>row.pageId===refusedPageId);
 const retryAfterRefusal=remainingAfterRefusal.find(row=>!row.match.unchanged);
 const editsOnRefusedPage=checkedOnRefusedPage.filter(row=>!row.match.unchanged);
 const reportedIndices=new Set(previewFailure?.matchIndices);
 const reportedCandidates=checkedOnRefusedPage.filter(({match})=>match.overlayId===null&&reportedIndices.has(match.matchIndex));
 const reported=reportedCandidates.length===previewFailure?.matchIndices?.length&&reportedCandidates.length===reportedIndices.size
  ?reportedCandidates:[];
 const reportedCount=reported.length;
 const isReported=(pageId:string,match:WorkspaceReplacementMatch)=>
  reportedCount>0&&pageId===refusedPageId&&reportedIndices.has(match.matchIndex);
 const isBlocked=(pageId:string,match:WorkspaceReplacementMatch)=>match.blocker!==null||isReported(pageId,match);
 const blockedCount=(plan?.blockedCount??0)+reported.filter(({match})=>match.blocker===null).length;
 const canPreview=needsRecheck?(replacementChanged?checked.length:checkedEdits.length)>0:!recheckReason&&!!plan?.canApply&&reportedCount===0;
 const reportedPosition=checkedOnRefusedPage.indexOf(reported[0]);
 const reportedSpans=reportedCount&&reported.every(row=>row.match.paragraphSpans)?reported.map(row=>row.match.paragraphSpans!):null;
 const reportedLabel=reportedCount===1?`reported match ${reported[0].match.matchIndex+1}`:`${reportedCount} reported matches`;
 const reportedParagraph=props.onEditParagraph&&reportedSpans&&refusedPageId!==undefined&&!recheckReason
  ?{pageId:refusedPageId,anchor:reportedSpans[0]}:null;
 const editedPageNumber=props.editedPageId&&plan?.pages.find(page=>page.pageId===props.editedPageId)?.matches.some(match=>!match.selected)
  ?pageNumbers.get(props.editedPageId):undefined;
 const pageFilterId=props.request.document.pages[Number(matchPageNumber)-1]?.id;
 function draft():WorkspaceReplacementDraft {
  const pageRefusal=previewFailure?.pageId?{...previewFailure,pageId:previewFailure.pageId}:undefined;
  const selected=pageRefusal?checked.map(({pageId,match})=>({pageId,matchIndex:match.matchIndex})):intent.selected;
  return {...intent,selected,pageRange,resultView:{filter:matchFilter,pageId:pageFilterId},pageRefusal,retainedMatches:retainedMatches.current};
 }
 const pageMatches=matchPageNumber===''?listed:listed.filter(row=>row.pageId===pageFilterId);
 const filtered=matchFilter==='all'?pageMatches:pageMatches.filter(({pageId,match})=>match.selected&&(matchFilter==='checked'||isBlocked(pageId,match)));
 const lastMatchPage=Math.max(0,Math.ceil(filtered.length/MATCHES_PER_PAGE)-1);
 const visibleMatchPage=Math.min(matchPage,lastMatchPage);
 const firstMatch=visibleMatchPage*MATCHES_PER_PAGE;
 useLayoutEffect(()=>{
  if(matchList.current)matchList.current.scrollTop=0;
  if(matchPage!==visibleMatchPage)setMatchPage(visibleMatchPage);
 },[matchFilter,matchPage,matchPageNumber,visibleMatchPage]);
 useLayoutEffect(()=>{
  const index=findRowToReveal.current;
  if(index===null)return;
  findRowToReveal.current=null;
  matchList.current?.children[index-firstMatch]?.scrollIntoView?.({block:'nearest'});
 },[plan,firstMatch]);
 const checkedSpansByPage=new Map<string,ReplacementParagraphSpan[][]>();
 const fontSpansByPage=new Map<string,{pageId:string;spans:ReplacementParagraphSpan[][];pieces:Set<number>}>();
 if(props.onEditParagraph&&!recheckReason){
  for(const {pageId,match} of checked){
   if(!match.paragraphSpans)continue;
   const spans=checkedSpansByPage.get(pageId);
   if(spans)spans.push(match.paragraphSpans);
   else checkedSpansByPage.set(pageId,[match.paragraphSpans]);
   const fontSpans=fontRecoverySpans(match);
   if(fontSpans){
    const pageSpans=fontSpansByPage.get(pageId);
    const index=fontSpans[0].objectIndex;
    if(pageSpans){pageSpans.spans.push(fontSpans);pageSpans.pieces.add(index);}
    else fontSpansByPage.set(pageId,{pageId,spans:[fontSpans],pieces:new Set([index])});
   }
  }
 }
 let smallerBatchSize=0;
 // With no blocked rows, a batch blocker means the selection exceeded a size limit.
 if(!recheckReason&&plan?.batchBlocker&&plan.blockedCount===0&&checkedEdits.length>1){
  const firstPages=new Set([...new Set(checkedEdits.map(row=>row.pageId))].slice(0,32));
  const withinCounts=Math.min(64,checkedEdits.filter(row=>firstPages.has(row.pageId)).length);
  // Text bytes can exceed the limit even when both counts fit.
  smallerBatchSize=withinCounts<checkedEdits.length?withinCounts:Math.ceil(checkedEdits.length/2);
 }
 const checkedPage=checked[0]?.pageId;
 const checkedPageSpans=checkedSpansByPage.get(checkedPage);
 const needsMultilineParagraph=!canPreview&&intent.replacement.includes('\n');
 const offerParagraphForChecked=!recheckReason&&(needsMultilineParagraph||previewFailure!==null||props.recheckOnOpen||(!preview&&plan?.canApply));
 const allCheckedMapped=checkedPageSpans?.length===checked.length;
 const visibleFontPages=[...fontSpansByPage.values()]
  .filter(page=>matchPageNumber===''||page.pageId===pageFilterId)
  .sort((a,b)=>pageNumbers.get(a.pageId)!-pageNumbers.get(b.pageId)!);
 const fontParagraph=visibleFontPages[0];
 const canEditChecked=allCheckedMapped&&checked.length>1&&fontParagraph?.spans.length!==checked.length
  &&(offerParagraphForChecked||checked.some(row=>row.match.blocker));
 const multilineParagraph=needsMultilineParagraph&&allCheckedMapped?checkedPageSpans:undefined;
 const multilinePage=needsMultilineParagraph&&checked.length>1
  ?(matchPageNumber===''?checkedSpansByPage.keys().next().value:pageFilterId):undefined;
 const multilinePageSpans=multilinePage===undefined?undefined:checkedSpansByPage.get(multilinePage);
 const splitParagraph=!canPreview&&!needsMultilineParagraph
  ? [...checkedSpansByPage].filter(([pageId,spans])=>
    (matchPageNumber===''||pageId===pageFilterId)&&spans.some(match=>match.length>1))
    .sort(([a],[b])=>pageNumbers.get(a)!-pageNumbers.get(b)!)[0]
  : undefined;
 function chooseMatches(selected:WorkspaceReplacementIntent['selected']){
  retainedMatches.current=undefined;
  version.current++;flow.current?.invalidate();setPreview(null);setError(null);setIntent(value=>({...value,selected}));
  setRecheckReason(value=>value==='replacement'?value:'selection');setPreviewFailure(null);
  setPlan(value=>{
   if(!value)return value;const chosen=selected==null?null:new Set(selected.map(s=>JSON.stringify([s.pageId,s.matchIndex])));
   const pages=value.pages.map(page=>({...page,matches:page.matches.map(match=>({...match,selected:chosen===null||chosen.has(JSON.stringify([page.pageId,match.matchIndex]))}))}));
   const matches=pages.flatMap(page=>page.matches);return {...value,pages,selectedCount:matches.filter(m=>m.selected).length,blockedCount:matches.filter(m=>m.selected&&m.blocker!==null).length,canApply:false,affectedPageIds:[],batchBlocker:null};
  });
 }
 function selectMatch(pageId:string,index:number,checked:boolean){
  if(!plan)return;const chosen=plan.pages.flatMap(p=>p.matches.filter(m=>m.selected).map(m=>({pageId:p.pageId,matchIndex:m.matchIndex}))).filter(m=>m.pageId!==pageId||m.matchIndex!==index);
  if(!checked&&matchFilter!=='all')matchFilterPicker.current?.focus();
  if(checked)chosen.push({pageId,matchIndex:index});chooseMatches(chosen);
 }
 function selectPageMatches(selected:boolean){
  if(!pageFilterId)return;
  chooseMatches(listed.filter(({pageId,match})=>pageId===pageFilterId?selected:match.selected)
   .map(({pageId,match})=>({pageId,matchIndex:match.matchIndex})));
  matchPageInput.current?.focus();
 }
 function reviewPageMatches(number:number,filter:MatchFilter,position=0){
  setMatchFilter(filter);
  setMatchPageNumber(String(number));
  setMatchPage(Math.floor(Math.max(0,position)/MATCHES_PER_PAGE));
  (matchPageInput.current??matchFilterPicker.current)?.focus();
 }
 function previewSelection(selected:RevisedSelection['selected'],review?:RevisedSelection['review']){
  chooseMatches(selected);
  matchResults.current?.focus();
  if(selected.length>0)void prepare(true,{selected,review});
 }
 function unblockedSelection(){
  return checked.filter(({pageId,match})=>!isBlocked(pageId,match))
   .map(({pageId,match})=>({pageId,matchIndex:match.matchIndex}));
 }
 function uncheckBlockedMatches(){
  chooseMatches(unblockedSelection());
  if(matchFilter==='blocked'){
   setMatchFilter('checked');
   setMatchPageNumber('');
   setMatchPage(0);
  }
  checkButton.current?.focus();
 }
 function skipRefusedPage(){
  setMatchFilter('checked');setMatchPageNumber('');setMatchPage(0);
  previewSelection(remainingAfterRefusal.map(({pageId,match})=>({pageId,matchIndex:match.matchIndex})));
 }
 function withoutMatches(pageId:string,indices:ReadonlySet<number>){
  return checked.filter(row=>row.pageId!==pageId||!indices.has(row.match.matchIndex))
   .map(({pageId,match})=>({pageId,matchIndex:match.matchIndex}));
 }
 function skipRefusedMatches(pageId:string,indices:ReadonlySet<number>){
  if(busy||!indices.size)return;
  const last=Math.max(...indices);
  const remaining=editsOnRefusedPage.filter(row=>!indices.has(row.match.matchIndex));
  const next=remaining.find(row=>row.match.matchIndex>last)
   ??remaining[0]
   ??retryAfterRefusal;
  if(!next)return;
  previewSelection(withoutMatches(pageId,indices),{pageId:next.pageId,index:next.match.matchIndex});
 }
 function uncheckReviewedMatch(){
  const current=reviewTargets[activeReview];
  if(!current||busy)return;
  const review=reviewTargets[activeReview+1]??reviewTargets[activeReview-1];
  previewSelection(withoutMatches(current.pageId,new Set([current.index])),review);
 }
 const locate=(pageId:string,rect:SearchRect)=>{
  if(busy||!props.isCurrent())return;
  if(props.onLocate?.(pageId,rect,draft()))flow.current?.dispose();
 };
 const reviewRemoval=(areas:readonly MatchRemovalArea[])=>{
  if(busy||recheckReason||!props.isCurrent())return;
  const saved=draft();
  const selected=checked.map(({pageId,match})=>({pageId,matchIndex:match.matchIndex}));
  try{
   if(props.onReviewRemoval?.(areas,{...saved,selected}))flow.current?.dispose();
  }catch(cause){setError(message(cause));}
 };
 const paragraphActionDisabled=!!busy||!!props.paragraphSetupAtCapacity||!!composition;
 const editParagraph=async(pageId:string,matches:readonly (readonly ReplacementParagraphSpan[])[],scope?:'anchor-paragraph')=>{
  const value=flow.current,edit=props.onEditParagraph;
  if(!value||paragraphActionDisabled||paragraphSetup.current!==null||!edit||!props.isCurrent())return;
  const token=++version.current;
  paragraphSetup.current=token;
  const current=()=>flow.current===value&&version.current===token&&latest.current.isCurrent();
  const savedDraft=draft();
  const selected=savedDraft.selected??checked.map(({pageId,match})=>({pageId,matchIndex:match.matchIndex}));
  setBusy('Preparing paragraph…');setError(null);
  const identities=recheckReason?[]:[...uniqueReplacementMatches(plan?.pages.find(page=>page.pageId===pageId)?.matches??[]).values()]
   .flatMap(row=>row?.selected&&row.matchIdentity?[row.matchIdentity]:[]);
  try{if(await edit(pageId,matches,{...savedDraft,selected},current,scope,identities)&&current())value.dispose();}
  catch(cause){if(current())setError(message(cause));}
  finally{
   if(paragraphSetup.current===token){
    paragraphSetup.current=null;
    if(flow.current===value)setBusy(null);
   }
  }
 };
 const previewing=busy==='Creating preview…';
 const canCheck=ready&&!busy&&!composition&&validQuery&&!range.error;
 const editCheckedParagraph=(pageId:string,anchor:ReplacementParagraphSpan[],spans:ReplacementParagraphSpan[][])=>
  void editParagraph(pageId,[anchor,...spans.filter(match=>match!==anchor)],'anchor-paragraph');
 const editReportedParagraph=()=>{
  if(reportedParagraph){
   const {pageId,anchor}=reportedParagraph;
   const spans=checkedSpansByPage.get(pageId);
   if(spans)editCheckedParagraph(pageId,anchor,spans);
  }
 };
 const editFontParagraph=(pageId:string,anchor:ReplacementParagraphSpan[])=>{
  const pageSpans=checkedSpansByPage.get(pageId);
  if(pageSpans)editCheckedParagraph(pageId,anchor,pageSpans);
 };
 const editSplitParagraph=()=>{
  if(splitParagraph){
   const [pageId,spans]=splitParagraph;
   const anchor=spans.find(match=>match.length>1);
   if(anchor)editCheckedParagraph(pageId,anchor,spans);
  }
 };
 const checkOrPreviewFromField=(event:KeyboardEvent<HTMLInputElement|HTMLTextAreaElement>)=>{
  const multiline=event.currentTarget.tagName==='TEXTAREA';
  if(event.defaultPrevented||event.key!=='Enter'||event.ctrlKey!==multiline||event.altKey||event.metaKey||event.shiftKey
    ||event.nativeEvent.isComposing||event.nativeEvent.keyCode===229)return;
  event.preventDefault();
  if(event.repeat||!canCheck)return;
  if(preview){
   if(expired&&canPreview)void prepare(true);
   return;
  }
  if(!plan||recheckReason)void prepare();
  else if(multiline&&reportedParagraph)editReportedParagraph();
  else if(multiline&&fontParagraph)editFontParagraph(fontParagraph.pageId,fontParagraph.spans[0]);
  else if(canPreview)void prepare(true);
  else if(multiline&&multilinePage!==undefined&&multilinePageSpans)void editParagraph(multilinePage,multilinePageSpans,'anchor-paragraph');
  else if(multiline&&multilineParagraph)void editParagraph(checkedPage,multilineParagraph);
  else if(multiline&&splitParagraph)editSplitParagraph();
  else matchResults.current?.focus();
 };
 const applyFromKeyboard=(event:KeyboardEvent<HTMLElement>)=>{
  if(event.defaultPrevented||event.key!=='Enter'||!event.ctrlKey||!event.shiftKey||event.altKey||event.metaKey)return;
  event.preventDefault();
  if(!event.repeat)applyButton.current?.click();
 };
 return <Modal title="Replace text" onClose={cancel} onEscape={escape} onKeyDown={applyFromKeyboard} initialFocusRef={input} className="workspace-replacement-dialog" description="Use Enter in Find text or Ctrl+Enter in Replace with to check or preview. Use Ctrl+Shift+Enter to apply a ready preview as one Undo action.">
  <div className="replacement-fields">
   <label>Find text<input ref={input} {...textField('query')} aria-keyshortcuts="Enter" onKeyDown={checkOrPreviewFromField}/></label>
   <label>Replace with<textarea rows={2} {...textField('replacement')} aria-keyshortcuts="Control+Enter" onKeyDown={checkOrPreviewFromField}/></label>
  </div>
  <div className="replacement-options">
   <label><input type="checkbox" checked={intent.options.matchCase} onChange={event=>edit({options:{...intent.options,matchCase:event.target.checked},preserveCase:undefined})}/>Match case</label>
   <label><input type="checkbox" checked={intent.options.wholeWords} onChange={event=>edit({options:{...intent.options,wholeWords:event.target.checked}})}/>Whole words</label>
   <label><input type="checkbox" checked={!!intent.preserveCase} disabled={intent.options.matchCase} onChange={event=>edit({preserveCase:event.target.checked||undefined},false)}/>Preserve case</label>
   {pageNumbers.size>1&&<label>Search in<select value={pageRange!==undefined?'range':intent.scopePageId?'current':'all'} onChange={event=>{
    const mode=event.target.value;
    setPageRange(mode==='range'?'':undefined);edit({scopePageId:mode==='current'?props.currentPageId:undefined});
   }}>
    <option value="all">Entire document</option>{currentPageNumber!==undefined&&<option value="current">Current page ({currentPageNumber})</option>}
    <option value="range">Page range</option>
   </select></label>}
   {pageRange!==undefined&&<label>Page range<input value={pageRange} placeholder={PAGE_RANGE_EXAMPLE} aria-invalid={!!range.error} aria-keyshortcuts="Enter" onKeyDown={checkOrPreviewFromField} onChange={event=>{setPageRange(event.target.value);edit({});}}/></label>}
   <button ref={checkButton} onClick={()=>void prepare()} disabled={!canCheck}>Check matches</button>
   {busy==='Checking matches…'&&<button type="button" aria-keyshortcuts="Escape" onClick={stopCheck}>Stop checking</button>}
  </div>
  {busy&&<p role="status">{progress?(previewing?`Prepared ${progress.completed} of ${progress.total} PDF text edit${progress.total===1?'':'s'}`:`Checked ${progress.completed} of ${progress.total} pages`):busy}</p>}
  {busy&&progress&&<progress aria-label={previewing?'PDF text edits prepared':'Pages checked'} max={progress.total} value={progress.completed}/>}
  {error&&<p role="alert" className="replacement-error">{error}</p>}
  {connectionError&&<div className="replacement-options">
   <p role="alert" className="replacement-error">{connectionError}</p>
   <button type="button" disabled={!!busy} onClick={reconnect}>Reconnect Replace</button>
  </div>}
  {refusedPageNumber!==undefined&&previewFailure?.message!==error&&<p className="replacement-error">{previewFailure?.message}</p>}
  {refusedPageNumber!==undefined&&<div className="replacement-options">
   {reportedParagraph&&<button type="button" title="Ctrl+Enter in Replace with" disabled={paragraphActionDisabled} onClick={editReportedParagraph}>
    Edit first paragraph reported on page {refusedPageNumber}…
   </button>}
   {reportedCount>0&&checkedEdits.length>reportedCount&&refusedPageId&&<button type="button" disabled={!!busy}
    onClick={()=>skipRefusedMatches(refusedPageId,reportedIndices)}>
    Skip {reportedLabel} on page {refusedPageNumber} and preview remaining matches
   </button>}
   <button type="button" disabled={!!busy} onClick={()=>reviewPageMatches(refusedPageNumber,'checked',reportedPosition)}>
    Review checked matches on page {refusedPageNumber}
   </button>
   {retryAfterRefusal&&<button type="button" disabled={!!busy} onClick={skipRefusedPage}>
    Skip page {refusedPageNumber} and preview remaining matches
   </button>}
  </div>}
  {queryError&&<p role="alert" className="replacement-error">{queryError}</p>}
  {range.error&&<p role={pageRange?.trim()?'alert':undefined} className="replacement-error">{range.error}</p>}
  {plan&&<section ref={matchResults} tabIndex={-1} aria-label="Replacement matches">
   <p role="status">{total} match{total===1?'':'es'} · {plan.selectedCount} selected{!replacementChanged&&` · ${blockedCount} blocked`}</p>
   {!busy&&!recheckReason&&total===0&&<p role="status">No matches found in the search scope.</p>}
   {!busy&&(onlyUnchanged||(!recheckReason&&plan.selectedCount>0&&plan.blockedCount===0&&!plan.canApply&&!plan.batchBlocker))&&
    <p role="status">The selected matches already contain the replacement text.</p>}
   <div className="replacement-options">
    <label>Show matches<select ref={matchFilterPicker} value={matchFilter} onChange={event=>{
     setMatchFilter(event.target.value as MatchFilter);
     setMatchPage(0);
    }}>
     <option value="all">All matches</option>
     <option value="checked">Checked matches</option>
     <option value="blocked" disabled={replacementChanged}>Checked with blockers</option>
    </select></label>
    {pageNumbers.size>1&&<label>Match page<input ref={matchPageInput} className="replacement-match-page" type="number"
     min={1} max={pageNumbers.size} step={1} placeholder="All" value={matchPageNumber}
     aria-invalid={matchPageNumber!==''&&!pageFilterId} onChange={event=>{
      setMatchPageNumber(event.target.value);
      setMatchPage(0);
     }}/></label>}
    <button disabled={!!busy} onClick={()=>chooseMatches(null)}>Select all matches</button>
    <button disabled={!!busy} onClick={()=>chooseMatches([])}>Clear selection</button>
    {editedPageNumber!==undefined&&<button type="button" disabled={!!busy} onClick={()=>reviewPageMatches(editedPageNumber,'all')}>
     Review remaining matches on edited page {editedPageNumber}
    </button>}
    {!recheckReason&&blockedCount>0&&plan.selectedCount>blockedCount&&<>
     <button type="button" disabled={!!busy} onClick={uncheckBlockedMatches}>Uncheck blocked matches</button>
     {plan.blockedCount>0&&checkedEdits.some(({pageId,match})=>!isBlocked(pageId,match))&&<button type="button" disabled={!!busy} onClick={()=>previewSelection(unblockedSelection())}>Preview unblocked matches</button>}
    </>}
    {smallerBatchSize>0&&<button disabled={!!busy} onClick={()=>{
     const kept=new Set(checkedEdits.slice(0,smallerBatchSize));
     chooseMatches(checked.filter(row=>row.match.unchanged||kept.has(row)).map(({pageId,match})=>({pageId,matchIndex:match.matchIndex})));
     checkButton.current?.focus();
    }}>Keep first {smallerBatchSize} checked {smallerBatchSize===1?'edit':'edits'}</button>}
   </div>
   {matchPageNumber!==''&&!pageFilterId&&<p role="status">Enter a page number from 1 to {pageNumbers.size}, or clear the field to show all pages.</p>}
   {pageFilterId&&pageMatches.length>0&&<div className="replacement-options">
    <button type="button" disabled={!!busy||pageMatches.every(({match})=>match.selected)} onClick={()=>selectPageMatches(true)}>Check all on page {pageNumbers.get(pageFilterId)}</button>
    <button type="button" disabled={!!busy||pageMatches.every(({match})=>!match.selected)} onClick={()=>selectPageMatches(false)}>Uncheck all on page {pageNumbers.get(pageFilterId)}</button>
   </div>}
   {canEditChecked&&checkedPageSpans&&<button type="button" disabled={paragraphActionDisabled} onClick={()=>void editParagraph(checkedPage,checkedPageSpans)}>Edit selected in paragraph…</button>}
   {multilinePage!==undefined&&multilinePageSpans&&<button type="button" disabled={paragraphActionDisabled} title="Ctrl+Enter in Replace with"
    onClick={()=>void editParagraph(multilinePage,multilinePageSpans,'anchor-paragraph')}>
    Edit first checked paragraph on page {pageNumbers.get(multilinePage)}…
   </button>}
   {fontParagraph&&<button type="button" title="Ctrl+Enter in Replace with" disabled={paragraphActionDisabled}
    onClick={()=>editFontParagraph(fontParagraph.pageId,fontParagraph.spans[0])}>
    {fontParagraph.pieces.size>1||(checkedSpansByPage.get(fontParagraph.pageId)?.length??0)>fontParagraph.spans.length
     ? `Edit first paragraph with font blockers on page ${pageNumbers.get(fontParagraph.pageId)}…`
     : visibleFontPages.length>1
     ? `Edit first group blocked by the font on page ${pageNumbers.get(fontParagraph.pageId)}…`
     : `Edit ${fontParagraph.spans.length===1?'one match':`${fontParagraph.spans.length} matches`} blocked by the font on page ${pageNumbers.get(fontParagraph.pageId)} in paragraph…`}
   </button>}
   {splitParagraph&&<button type="button" disabled={paragraphActionDisabled} onClick={editSplitParagraph}>
    Edit first paragraph with matches spanning text pieces on page {pageNumbers.get(splitParagraph[0])}…
   </button>}
   {canReviewRemovalBatch&&<button type="button" disabled={!!busy} onClick={()=>reviewRemoval(checked.map(({pageId,match})=>({pageId,rects:match.rects})))}>
    Review removal of {checked.length} checked matches…
   </button>}
   {props.onEditParagraph&&props.paragraphSetupAtCapacity&&!busy&&<p role="status">Waiting for earlier paragraph checks to finish.</p>}
   {(reportedParagraph||fontParagraph||multilineParagraph||multilinePageSpans||splitParagraph)&&!paragraphActionDisabled&&<p role="status">Press Ctrl+Enter in Replace with to open the paragraph preview.</p>}
   {needsRecheck&&!onlyUnchanged&&<p role="status">{!canPreview?'Select a match to preview replacements.'
    :replacementChanged?'Replacement changed. Preview will check it again.'
    :recheckReason==='preview-discarded'?'Your checked matches are still selected. Preview will recheck them.'
    :'Selection changed. Preview will check the updated selection.'}</p>}
   {recheckReason==='preview-stopped'&&<p role="status">Preview stopped. Check matches again before previewing.</p>}
   {filtered.length>0?<div ref={matchList} className="replacement-match-list">{filtered.slice(firstMatch,firstMatch+MATCHES_PER_PAGE).map(({pageId,match})=>{
    const number=pageNumbers.get(pageId)!;
    const page=props.request.document.pages[number-1];
    const rect=searchNavigationRect(page,match);
    const spans=match.paragraphSpans;
    const checkedSpans=checkedSpansByPage.get(pageId);
    const blocker=replacementChanged?null:match.blocker;
    const canEditParagraph=props.onEditParagraph&&spans&&(blocker||(offerParagraphForChecked&&match.selected));
    const fontAnchor=fontRecoverySpans(match);
    const canReview=match.selected&&!match.unchanged&&rect&&preview?.affectedPageIds.includes(pageId);
    return <div className="replacement-match-row" key={JSON.stringify([pageId,match.matchIndex])}><label>
    <input type="checkbox" checked={match.selected} disabled={!!busy} onChange={event=>selectMatch(pageId,match.matchIndex,event.target.checked)}/>
    <span>Page {number}, match {match.matchIndex+1} · {match.overlayId?'added text':'PDF text'}
     {match.snippet&&<bdi className="replacement-match-snippet">{match.snippet.before}<mark>{match.snippet.matched}</mark>{match.snippet.after}</bdi>}
     {blocker&&<span className="replacement-error">{blocker}</span>}
     {!replacementChanged&&match.unchanged&&<span>Already matches replacement</span>}
     {isReported(pageId,match)&&<span className="replacement-error">Reported by preview</span>}
    </span>
   </label>
    <div className="replacement-match-actions">
     {canReview&&<button type="button" disabled={!!busy} aria-label={`Review change for match ${match.matchIndex+1} on page ${number}`} onClick={()=>{
      setPageId(pageId);
      setDetailIndex(match.matchIndex);
      previewPicker.current?.focus();
     }}>Review change</button>}
     {props.onLocate&&rect&&<button type="button" disabled={!!busy} aria-label={`Go to match ${match.matchIndex+1} on page ${number}`} onClick={()=>locate(pageId,rect)}>Go to match</button>}
     {canReviewRemoval(match)&&<button type="button" disabled={!!busy} aria-label={`Review removal of match ${match.matchIndex+1} on page ${number}`}
      onClick={()=>reviewRemoval([{pageId,rects:match.rects}])}>Review removal…</button>}
     {pageId===refusedPageId&&match.selected&&!match.unchanged&&editsOnRefusedPage.length>1&&<button type="button" disabled={!!busy}
      aria-label={`Skip match ${match.matchIndex+1} on page ${number} and preview remaining matches`}
      onClick={()=>skipRefusedMatches(pageId,new Set([match.matchIndex]))}>Skip this match and preview</button>}
     {canEditParagraph&&spans&&<button type="button" disabled={paragraphActionDisabled} aria-label={`Edit match ${match.matchIndex+1} on page ${number} in paragraph`} onClick={()=>void editParagraph(pageId,[spans])}>Edit in paragraph…</button>}
     {fontAnchor&&(fontSpansByPage.get(pageId)?.spans.length??0)>1&&<button type="button" disabled={paragraphActionDisabled}
      aria-label={`Recover font-blocked matches in paragraph of match ${match.matchIndex+1} on page ${number}`}
      onClick={()=>editFontParagraph(pageId,fontAnchor)}>Recover font-blocked paragraph…</button>}
     {canEditParagraph&&match.selected&&spans&&checkedSpans&&checkedSpans.length>1&&
      <button type="button" disabled={paragraphActionDisabled} aria-label={`Edit checked matches in paragraph of match ${match.matchIndex+1} on page ${number}`}
       onClick={()=>editCheckedParagraph(pageId,spans,checkedSpans)}>Edit checked in this paragraph…</button>}
    </div>
   </div>;
   })}</div>:pageFilterId&&pageMatches.length===0?<p role="status">No results for page {pageNumbers.get(pageFilterId)}.</p>
    :matchFilter!=='all'&&(matchPageNumber===''||pageFilterId)&&<p role="status">{matchFilter==='blocked'?'No checked matches with blockers.':'No checked matches.'}</p>}
   {lastMatchPage>0&&<div className="replacement-options"><button disabled={visibleMatchPage===0} onClick={()=>setMatchPage(visibleMatchPage-1)}>Previous matches</button><span>Matches {firstMatch+1}–{Math.min(firstMatch+MATCHES_PER_PAGE,filtered.length)} of {filtered.length}</span><button disabled={visibleMatchPage===lastMatchPage} onClick={()=>setMatchPage(visibleMatchPage+1)}>Next matches</button></div>}
   {!replacementChanged&&plan.batchBlocker&&<p className="replacement-error">{plan.batchBlocker}</p>}
  </section>}
  {preview&&<section aria-label="Replacement preview">
   {expired&&<p role="status">This preview expired. Preview replacements again before applying.</p>}
   <div className="replacement-options">
    {preview.affectedPageIds.length>1&&<button type="button" disabled={!!busy||previewIndex<=0} onClick={()=>stepPreview(-1)}>Previous changed page</button>}
    <label>Preview page<select ref={previewPicker} disabled={!!busy} value={pageId} onChange={event=>{setPageId(event.target.value);setDetailIndex(null);}}>
     {preview.affectedPageIds.map(id=><option key={id} value={id}>Page {pageNumbers.get(id)}</option>)}
    </select></label>
    {preview.affectedPageIds.length>1&&<>
     <button type="button" disabled={!!busy||previewIndex>=preview.affectedPageIds.length-1} onClick={()=>stepPreview(1)}>Next changed page</button>
     <span role="status">{previewIndex+1} of {preview.affectedPageIds.length}</span>
    </>}
    {previewMarkers.length>0&&<label><input type="checkbox" checked={markMatches} onChange={event=>setMarkMatches(event.target.checked)}/>Show match locations</label>}
    {previewMarkers.length>0&&<label>Preview area<select disabled={!!busy} value={detailIndex??''} onChange={event=>setDetailIndex(event.target.value===''?null:Number(event.target.value))}>
     <option value="">Full page</option>
     {previewMarkers.map(({index})=><option key={index} value={index}>Match {index+1} detail</option>)}
    </select></label>}
    {reviewTargets.length>1&&<>
     <button type="button" disabled={!!busy||previousReview<0} onClick={()=>showReview(previousReview,-1)}>Previous checked match</button>
     <button type="button" disabled={!!busy||!reviewTargets[nextReview]} onClick={()=>showReview(nextReview,1)}>Next checked match</button>
     {activeReview>=0&&<span role="status">Match {activeReview+1} of {reviewTargets.length}</span>}
    </>}
    {activeReview>=0&&<button type="button" disabled={!!busy} onClick={uncheckReviewedMatch}>
     {checkedEdits.length>1?'Uncheck this match and preview again':'Uncheck this match'}
    </button>}
   </div>
   <p>{preview.affectedPageIds.length} page{preview.affectedPageIds.length===1?'':'s'} will change.</p>
   {rasterError&&<>
    <p role="alert" className="replacement-error">{rasterError}</p>
    <button type="button" disabled={!!busy||expired} onClick={()=>{
     previewPicker.current?.focus();
     setRasterAttempt(attempt=>attempt+1);
    }}>Retry page preview</button>
   </>}
   <fieldset className="replacement-preview-views">
    <legend>Comparison view</legend>
    {(Object.keys(PREVIEW_VIEWS) as (keyof typeof PREVIEW_VIEWS)[]).map(view=><label key={view}>
     <input type="radio" name={previewViewGroup} checked={previewView===view} onChange={()=>setPreviewView(view)}/>
     {PREVIEW_VIEWS[view]}
    </label>)}
   </fieldset>
   <div className={`replacement-preview-pair${previewView==='both'?'':' replacement-preview-single'}`}>
    {(['before','after'] as const).map(side=><figure key={side} hidden={previewView!=='both'&&previewView!==side}>
    <figcaption>{PREVIEW_VIEWS[side]}</figcaption>
    <div className={`replacement-preview-frame${detailImage?' replacement-preview-detail':''}`} style={{aspectRatio:previewAspect}}>
     {side===(previewView==='after'?'after':'before')&&!imagesLoaded&&!rasterError&&<span role="status" className="replacement-preview-loading">Loading page preview…</span>}
     {raster.key===rasterKey&&raster[side]&&<img key={rasterKey+side} src={raster[side]} style={detailImage} alt={side==='before'?'Page before replacement':'Page after replacement'} onLoad={()=>setRaster(value=>value.key===rasterKey?{...value,[side==='before'?'beforeLoaded':'afterLoaded']:true}:value)} onError={comparisonDecodeFailed}/>}
     {side==='before'&&imagesLoaded&&markMatches&&previewArea&&previewMarkers.map(({index,rect})=>
      <span key={index} aria-hidden="true" className="replacement-preview-marker" data-testid="replacement-preview-marker" style={{
       left:`${100*(rect.x-previewArea.x)/previewArea.width}%`,top:`${100*(rect.y-previewArea.y)/previewArea.height}%`,
       width:`${100*rect.width/previewArea.width}%`,height:`${100*rect.height/previewArea.height}%`,
      }}/>)}
    </div>
   </figure>)}</div>
  </section>}
  <div className="dialog-actions">
   <button onClick={cancel}>Cancel</button>
   {previewing&&<button type="button" aria-keyshortcuts="Escape" onClick={stopPreview}>Stop preview</button>}
   {preview&&<button type="button" aria-keyshortcuts="Escape" disabled={!!busy} onClick={()=>void backToMatches()}>Back to matches</button>}
   {busy==='Preparing paragraph…'&&<button type="button" aria-keyshortcuts="Escape" onClick={stopParagraphSetup}>Stop paragraph setup</button>}
   <button onClick={()=>void prepare(true)} disabled={!ready||!!busy||!!composition||!canPreview}>Preview replacements</button>
   {preview&&<button type="button" onClick={()=>void apply(true)} disabled={!ready||!!busy||!imagesReady}>Apply and check remaining matches</button>}
   <button ref={applyButton} aria-keyshortcuts="Control+Shift+Enter" className="primary" onClick={()=>void apply()} disabled={!ready||!!busy||!imagesReady}>Apply replacements</button>
  </div>
 </Modal>;
}
