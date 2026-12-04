import {useCallback,useEffect,useRef,useState,type PointerEvent} from 'react';
import {TextRemovalWorkflow,type RemovalRequest} from '../editor/text-removal-workflow';
import type {AnnotationRect,DocumentInfo} from '../editor/types';
import type {Point} from '../editor/geometry';
import {isContentRemoval,type TextRemovalMark,type RemovalPreview,type TextRemovalSource} from '../editor/text-removal';
import {useSourceRaster} from '../editor/use-source-raster';
import {useContentRemovalRaster} from '../editor/use-content-removal-raster';
import {Modal} from './Modal';
import {TextRemovalGlyphMask} from './TextRemovalGlyphMask';
import './text-removal.css';
export interface TextRemovalDialogProps {request:RemovalRequest;isCurrent():boolean;isBorrowed(id:string):boolean;onApply(info:DocumentInfo,preview:RemovalPreview):boolean;onCancel():void}
const message=(error:unknown)=>{const value=error instanceof Error?error.message:String(error);return value.includes('This PDF is outside the private structural redaction subset.')?'These selections cannot yet be removed safely from this PDF. No changes were applied.':value;};
const labels={x:'Left (pt)',y:'Top (pt)',width:'Width (pt)',height:'Height (pt)'};
type Fields=Record<keyof typeof labels,string>;
type MarkGesture=Point&{id:number;original:AnnotationRect|null;resize:boolean};
const fieldsFor=({x,y,width,height}:AnnotationRect):Fields=>({x:String(x),y:String(y),width:String(width),height:String(height)});
const backLabels={replace:'Back to Replace','text-edit':'Back to Edit text','text-group':'Back to Edit together','text-paragraph':'Back to Edit paragraph'};
type ComparisonImage='source'|'candidate'|'disclosure';
type ImageReadiness=Partial<Record<ComparisonImage,{key:string;loaded:boolean}>>;

export function TextRemovalDialog(props:TextRemovalDialogProps){
 const combined=props.request.mode==='content';
 const latest=useRef(props);latest.current=props;
 const flow=useRef<TextRemovalWorkflow|null>(null);
 const [workflow,setWorkflow]=useState<TextRemovalWorkflow|null>(null),[refresh,setRefresh]=useState(0);
 const [source,setSource]=useState<TextRemovalSource|null>(null),[preview,setPreview]=useState<RemovalPreview|null>(null);
 const [expansionAck,setExpansionAck]=useState(false);
 const [reviewed,setReviewed]=useState<Set<string>>(()=>new Set());
 const [marks,setMarks]=useState<TextRemovalMark[]>(()=>[...(props.request.initialMarks??[])]);
 const [addFields,setAddFields]=useState<Fields>({x:'20',y:'40',width:'60',height:'20'});
 const [editing,setEditing]=useState<number|null>(null);
 const [adjustmentFields,setAdjustmentFields]=useState<Fields>(addFields);
 const fields=editing===null?addFields:adjustmentFields;
 const setFields=editing===null?setAddFields:setAdjustmentFields;
 const firstField=useRef<HTMLInputElement>(null);
 const editButton=useRef<HTMLButtonElement|null>(null);
 const draftMark=useRef<SVGRectElement>(null);
 const resizeHandle=useRef<SVGCircleElement>(null);
 const comparison=useRef<HTMLDivElement>(null);
 const [pageIndex,setPageIndex]=useState(()=>props.request.initialMarks?.[0]?.pageIndex??Math.max(0,props.request.document.pages.findIndex(p=>p.id===props.request.document.selectedPageId)));
 const [pageInput,setPageInput]=useState(String(pageIndex+1));
 const [busy,setBusy]=useState<'prepare'|'preview'|'apply'|null>('prepare'),[error,setError]=useState<string|null>(null);
 const [closed,setClosed]=useState(false),[applied,setApplied]=useState(false),[ack,setAck]=useState(false),[expired,setExpired]=useState(false);
 const [rasterRevision,setRasterRevision]=useState(0);
 const [images,setImages]=useState<ImageReadiness>({});
 const [mask,setMask]=useState<{key:string;ready:boolean;error?:string}>({key:'',ready:false});
 const gesture=useRef<MarkGesture|null>(null);
 const [drag,setDrag]=useState<AnnotationRect|null>(null);
 useEffect(()=>{
  let next:TextRemovalWorkflow;
  try{next=new TextRemovalWorkflow(props.request,{isCurrent:()=>latest.current.isCurrent(),isBorrowed:id=>latest.current.isBorrowed(id),onPreviewFailure:cause=>{if(flow.current===next){setPreview(null);setAck(false);setError(cause);}}});}catch(cause){setError(message(cause));setBusy(null);return;}
  flow.current=next;setWorkflow(next);setSource(null);setPreview(null);setAck(false);setError(null);setBusy('prepare');setImages({});
  void next.prepare().then(value=>{if(flow.current===next){setSource(value);setBusy(null);}}).catch(cause=>{if(flow.current===next){setError(message(cause));setBusy(null);}});
  return()=>{if(flow.current===next)flow.current=null;next.dispose();};
 },[props.request,refresh]);
 useEffect(()=>{setExpired(false);if(!preview)return;const timer=setTimeout(()=>setExpired(true),preview.expiresInSeconds*1000);return()=>clearTimeout(timer);},[preview]);
 const dimensions=source?.document.pages[pageIndex]??{width:500,height:300};
 const legacyOriginal=useSourceRaster(props.request.adapter,combined?null:source?.document??null,pageIndex,rasterRevision);
 const legacyResult=useSourceRaster(props.request.adapter,combined?null:preview?.candidate??null,pageIndex,rasterRevision);
 const paired=useContentRemovalRaster(combined?workflow:null,combined?source:null,preview,pageIndex,rasterRevision);
 const viewStyle={aspectRatio:`${dimensions.width}/${dimensions.height}`,...(combined?{maxWidth:`${720*dimensions.width/dimensions.height}px`}:{})};
 const original=combined?{key:paired.source,url:paired.source,error:paired.error,loading:paired.loading}:legacyOriginal;
 const result=combined?{key:paired.candidate,url:paired.candidate,error:undefined,loading:!!preview&&paired.loading}:legacyResult;
 const maskKey=preview?`${preview.previewId}:${pageIndex}`:'';
 const maskReady=useCallback((ready:boolean,cause?:string)=>{setMask({key:maskKey,ready,error:cause});if(cause){flow.current?.invalidate();setPreview(null);setAck(false);setError(cause);}},[maskKey]);
 const imageReady=(image:ComparisonImage,key?:string)=>!!key&&images[image]?.key===key&&images[image]?.loaded===true;
 const imageFailed=(image:ComparisonImage,key?:string)=>!!key&&images[image]?.key===key&&images[image]?.loaded===false;
 const sourceReady=imageReady('source',original.key);
 const candidateReady=imageReady('candidate',result.key);
 const disclosureReady=imageReady('disclosure',paired.disclosure);
 const rasterError=original.error||result.error||(
  imageFailed('source',original.key)?'The current page image could not be displayed.':
  imageFailed('candidate',result.key)?'The removal preview image could not be displayed.':
  imageFailed('disclosure',paired.disclosure)?'The removal bounds image could not be displayed.':null
 );
 const recordImage=(image:ComparisonImage,key:string,loaded:boolean)=>{
  setImages(previous=>previous[image]?.key===key&&!previous[image]?.loaded?previous:{...previous,[image]:{key,loaded}});
  if(!loaded&&maskKey)setReviewed(previous=>{
   if(!previous.has(maskKey))return previous;
   const next=new Set(previous);next.delete(maskKey);return next;
  });
 };
 useEffect(()=>{
  if(!workflow||!preview||!sourceReady||!candidateReady||!preview.pages.some(page=>page.pageIndex===pageIndex))return;
  if(combined){
   if(!paired.raster||!disclosureReady)return;
   try{workflow.reviewRaster(paired.raster);}
   catch(cause){setError(message(cause));workflow.invalidate();setPreview(null);return;}
  }else if(mask.key!==maskKey||!mask.ready||mask.error)return;
  setReviewed(previous=>previous.has(maskKey)?previous:new Set([...previous,maskKey]));
 },[combined,workflow,preview,paired.raster,sourceReady,candidateReady,disclosureReady,pageIndex,mask,maskKey]);
 useEffect(()=>{setExpansionAck(false);setReviewed(new Set());},[preview]);
 const locked=!!busy||closed||applied;
 const editingPage=editing===null?null:marks[editing].pageIndex;
 const fieldsReady=!locked&&sourceReady&&(editingPage===null||pageIndex===editingPage);
 useEffect(()=>{
  if(editing!==null){if(fieldsReady)firstField.current?.focus();}
  else if(editButton.current){editButton.current.focus();editButton.current=null;}
 },[editing,fieldsReady]);
 const draft={x:Number(fields.x),y:Number(fields.y),width:Number(fields.width),height:Number(fields.height)};
 const validDraft=Object.values(fields).every(v=>v.trim()!=='')&&Object.values(draft).every(Number.isFinite)&&draft.x>=0&&draft.y>=0&&draft.width>0&&draft.height>0&&draft.x+draft.width<=dimensions.width&&draft.y+draft.height<=dimensions.height;
 const draftRect=editing!==null&&pageIndex===editingPage?(drag??(validDraft?draft:marks[editing].rect)):null;
 const invalidate=()=>{flow.current?.invalidate();setPreview(null);setAck(false);setError(null);};
 const changeMarks=(next:TextRemovalMark[])=>{invalidate();setMarks(next);};
 const saveSelection=()=>{
  if(!fieldsReady||!validDraft||gesture.current)return;
  if(editing===null){
   if(marks.length<64)changeMarks([...marks,{pageIndex,rect:draft}]);
  }else{
   const current=marks[editing].rect;
   if(draft.x!==current.x||draft.y!==current.y||draft.width!==current.width||draft.height!==current.height){
    changeMarks(marks.map((mark,index)=>index===editing?{...mark,rect:draft}:mark));
   }
   setEditing(null);
  }
 };
 const clearGesture=()=>{gesture.current=null;setDrag(null);};
 const cancelAdjustment=()=>{clearGesture();setEditing(null);};
 const navigate=(index:number)=>{if(!locked&&source&&Number.isSafeInteger(index)&&index>=0&&index<source.document.pages.length){clearGesture();setPageIndex(index);setPageInput(String(index+1));}};
 const showReviewPage=(index:number)=>{navigate(index);comparison.current?.focus();};
 const editSelection=(index:number)=>{
  const {pageIndex,rect}=marks[index];
  navigate(pageIndex);
  setAdjustmentFields(fieldsFor(rect));
  setEditing(index);
 };
 const cancel=()=>{setClosed(true);const current=flow.current;flow.current=null;current?.dispose();latest.current.onCancel();};
 const position=(event:PointerEvent<SVGSVGElement>)=>{const bounds=event.currentTarget.getBoundingClientRect();return {x:Math.max(0,Math.min(dimensions.width,(event.clientX-bounds.left)*dimensions.width/bounds.width)),y:Math.max(0,Math.min(dimensions.height,(event.clientY-bounds.top)*dimensions.height/bounds.height))};};
 const gestureRect=(start:MarkGesture,end:Point):AnnotationRect=>{
  const original=start.original;
  if(!original)return {x:Math.min(start.x,end.x),y:Math.min(start.y,end.y),width:Math.abs(start.x-end.x),height:Math.abs(start.y-end.y)};
  const dx=end.x-start.x,dy=end.y-start.y;
  if(start.resize)return {...original,
   width:Math.max(Math.min(1,original.width),Math.min(dimensions.width-original.x,original.width+dx)),
   height:Math.max(Math.min(1,original.height),Math.min(dimensions.height-original.y,original.height+dy)),
  };
  return {...original,
   x:Math.max(0,Math.min(dimensions.width-original.width,original.x+dx)),
   y:Math.max(0,Math.min(dimensions.height-original.height,original.y+dy)),
  };
 };
 const beginDrag=(event:PointerEvent<SVGSVGElement>)=>{
  if(event.button!==0||gesture.current||locked||!sourceReady)return;
  const adjusting=editing!==null;
  const resize=event.target===resizeHandle.current;
  if(adjusting?(!fieldsReady||!validDraft||(!resize&&event.target!==draftMark.current)):marks.length>=64)return;
  const point=position(event);
  if(!Object.values(point).every(Number.isFinite))return;
  event.preventDefault();
  const start={id:event.pointerId,...point,original:adjusting?draft:null,resize};
  gesture.current=start;
  setDrag(gestureRect(start,point));
  try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* Synthetic pointers may not own capture. */}
 };
 const moveDrag=(event:PointerEvent<SVGSVGElement>)=>{
  const start=gesture.current;if(!start||start.id!==event.pointerId)return;
  const end=position(event);
  if(Object.values(end).every(Number.isFinite))setDrag(gestureRect(start,end));
 };
 const finish=(event:PointerEvent<SVGSVGElement>,cancelled=false)=>{
  const start=gesture.current;if(!start||start.id!==event.pointerId)return;clearGesture();
  try{event.currentTarget.releasePointerCapture(event.pointerId);}catch{/* Synthetic pointers may not own capture. */}
  if(cancelled||locked)return;
  const rect=gestureRect(start,position(event));
  if(rect.width<=0||rect.height<=0||!Object.values(rect).every(Number.isFinite))return;
  setFields(fieldsFor(rect));
  if(!start.original&&marks.length<64)changeMarks([...marks,{pageIndex,rect}]);
 };
 const preparePreview=async()=>{
  const current=flow.current;if(!current||locked||editing!==null||!sourceReady||!marks.length)return;
  setBusy('preview');setError(null);setPreview(null);setAck(false);
  try{
   const value=await current.preview(marks);
   if(flow.current!==current)return;
   const affected=value.pages.find(page=>page.pageIndex===pageIndex)??value.pages[0];
   if(isContentRemoval(value)||affected.pageIndex!==pageIndex)showReviewPage(affected.pageIndex);
   setPreview(value);
  }catch(cause){if(flow.current===current)setError(message(cause));}finally{if(flow.current===current)setBusy(null);}
 };
 const contentPreview=preview&&isContentRemoval(preview)?preview:null;
 const awaitingReview=preview?.pages.filter(page=>!reviewed.has(`${preview.previewId}:${page.pageIndex}`))??[];
 const nextReview=awaitingReview.find(page=>page.pageIndex>pageIndex)??awaitingReview[0];
 const expanded=contentPreview?.pages.some(p=>p.extendsBeyondMarks);
 const reviewReady=awaitingReview.length===0&&(contentPreview?disclosureReady:mask.key===maskKey&&mask.ready&&!mask.error);
 const canApply=!!preview&&!locked&&!drag&&editing===null&&!expired&&sourceReady&&candidateReady&&reviewReady&&(!expanded||expansionAck)&&(!preview.omittedMetadata.length||ack);
 const retryRaster=()=>{clearGesture();comparison.current?.focus();setRasterRevision(value=>value+1);};
 const apply=async()=>{
  const current=flow.current;if(!current||!preview||!canApply)return;setBusy('apply');setError(null);
  try{await current.apply(preview,(info,p)=>latest.current.onApply(info,p));if(flow.current===current)setApplied(true);}catch(cause){if(flow.current===current){setError(message(cause));setPreview(null);setAck(false);}}finally{if(flow.current===current)setBusy(null);}
 };
 return <Modal title={combined?'Remove content':'Remove text'} className="text-removal-dialog" description={combined?'Remove text, graphics and image content in selected areas. Whole graphics and JPEG blocks may extend beyond your marks. Review each affected page before applying. Unselected copies elsewhere remain. You can Undo before saving a copy.':'Removes selected text from the PDF. Other content is not redacted. Unsupported PDFs are left unchanged. You can Undo before saving a copy.'} onClose={cancel} onEscape={editing===null?cancel:cancelAdjustment}>
  <div className="text-removal-navigation">
   <button className="button" disabled={locked||!source||pageIndex===0} onClick={()=>navigate(pageIndex-1)}>Previous page</button>
   <label>Page<input aria-label="Removal page" type="number" min="1" max={source?.document.pages.length??1} value={pageInput} disabled={locked||!source} onChange={event=>{const value=event.target.value;setPageInput(value);if(value.trim()!=='')navigate(Number(value)-1);}} onBlur={()=>setPageInput(String(pageIndex+1))}/></label>
   <span>of {source?.document.pages.length??props.request.document.pages.length}</span>
   <button className="button" disabled={locked||!source||pageIndex+1>=source.document.pages.length} onClick={()=>navigate(pageIndex+1)}>Next page</button>
   <button className="button" disabled={locked} onClick={()=>{clearGesture();flow.current?.dispose();setRefresh(value=>value+1);}}>Refresh working copy</button>
  </div>
  {busy&&<p role="status">{busy==='prepare'?'Preparing your current edits…':busy==='preview'?'Preparing removal preview…':'Applying removal…'}</p>}
  {props.request.initialMarks&&<p>Check the highlighted glyphs on each affected page before applying.</p>}
  {error&&<p role="alert" className="error-note">{error==='content-removal-subsampled-jpeg'
   ?'This JPEG shares color samples across neighboring pixels. Folio cannot verify removal from the selected area. No changes were applied.'
   :`${error} Refresh the working copy if it has expired.`}</p>}
  <div ref={comparison} role="group" aria-label="Removal page comparison" tabIndex={-1} className="text-removal-views">
   <figure><figcaption>{editing===null?`Current page · drag to select ${combined?'content':'text'}`:'Current page · drag the selection to move it or drag its corner to resize'}</figcaption><div className="text-removal-page" style={viewStyle}>
    {original.key&&original.url&&<img key={original.key} src={original.url} alt="Current edited page" onLoad={()=>recordImage('source',original.key!,true)} onError={()=>recordImage('source',original.key!,false)}/>}
    {combined?paired.disclosure&&<img key={paired.disclosure} className="text-removal-disclosure" src={paired.disclosure} alt="Removal bounds and rendering influence" onLoad={()=>recordImage('disclosure',paired.disclosure!,true)} onError={()=>recordImage('disclosure',paired.disclosure!,false)}/>:<TextRemovalGlyphMask key={maskKey} workflow={workflow} preview={preview&&!isContentRemoval(preview)?preview:null} pageIndex={pageIndex} width={dimensions.width} height={dimensions.height} onReady={maskReady}/>}
    <svg aria-label={combined?'Select content to remove':'Select text to remove'} viewBox={`0 0 ${dimensions.width} ${dimensions.height}`} onPointerDown={beginDrag} onPointerMove={moveDrag} onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)} onLostPointerCapture={event=>finish(event,true)}>
     {marks.map((mark,index)=>mark.pageIndex===pageIndex&&editing!==index?<rect key={index} {...mark.rect} className="text-removal-mark"/>:null)}
     {draftRect&&<rect ref={draftMark} {...draftRect}
      className={`text-removal-mark${fieldsReady&&validDraft?' text-removal-draft':''}`} strokeDasharray="4 3" data-testid="removal-selection-draft"/>}
     {draftRect&&fieldsReady&&validDraft&&<circle ref={resizeHandle} cx={draftRect.x+draftRect.width} cy={draftRect.y+draftRect.height} r={0.5}
      className="text-removal-resize" data-testid="removal-resize-handle" aria-hidden="true"/>}
     {drag&&editing===null&&<rect {...drag} className="text-removal-mark" strokeDasharray="4 3" data-testid="removal-drag"/>}
    </svg>
   </div>{original.loading&&<p role="status">Rendering current page…</p>}</figure>
   <figure><figcaption>After removal</figcaption>{preview?<div className="text-removal-page" style={viewStyle}>{result.key&&result.url&&<img key={result.key} src={result.url} alt={combined?'Page after content removal':'Page after text removal'} onLoad={()=>recordImage('candidate',result.key!,true)} onError={()=>recordImage('candidate',result.key!,false)}/>}</div>:<p>Add selections and preview the result.</p>}{result.loading&&<p role="status">Rendering removal preview…</p>}</figure>
  </div>
  {rasterError&&<div><p role="alert" className="error-note">{rasterError}</p><button className="button" disabled={locked} onClick={retryRaster}>Retry page comparison</button></div>}
  <fieldset disabled={!fieldsReady}>
   <legend>{editingPage===null?'Add a selection in page points':`Adjust selection on page ${editingPage+1}`}</legend>
   <div className="text-removal-fields">{(Object.keys(labels) as (keyof Fields)[]).map(key=><label key={key}>{labels[key]}<input ref={key==='x'?firstField:undefined} type="number" min="0" step="any" readOnly={!!drag} value={fields[key]} onChange={event=>setFields({...fields,[key]:event.target.value})}/></label>)}
    <button className="button" disabled={!!drag||!validDraft||(editing===null&&marks.length>=64)} onClick={saveSelection}>{editing===null?'Add selection':'Update selection'}</button>
   </div>
  </fieldset>
  {editingPage!==null&&<div className="text-removal-navigation">
   {pageIndex!==editingPage&&<button className="button" disabled={locked} onClick={()=>navigate(editingPage)}>Return to page {editingPage+1}</button>}
   <button className="button" disabled={locked} onClick={cancelAdjustment}>Cancel adjustment</button>
  </div>}
  <div className="text-removal-selections"><p>{marks.length} of 64 selections</p><ol>{marks.map((mark,index)=><li key={index}>
   Page {mark.pageIndex+1} · {mark.rect.width.toFixed(1)} × {mark.rect.height.toFixed(1)} pt{' '}
   <button className="button" aria-label={`Edit selection ${index+1}`} disabled={locked||!!drag||editing!==null} onClick={event=>{editButton.current=event.currentTarget;editSelection(index);}}>Edit</button>{' '}
   <button className="button" aria-label={`Remove selection ${index+1}`} disabled={locked||editing!==null} onClick={()=>changeMarks(marks.filter((_,i)=>i!==index))}>Remove</button>
  </li>)}</ol><button className="button" disabled={locked||editing!==null||!marks.length} onClick={()=>changeMarks([])}>Clear selections</button></div>
  {preview&&<section aria-label="Removal summary">{isContentRemoval(preview)?<>
   <p>{preview.removedCharacters} characters, {preview.removedPaths} graphic{preview.removedPaths===1?'':'s'} and {preview.affectedImages} image occurrence{preview.affectedImages===1?'':'s'} affected on {preview.pages.length} page{preview.pages.length===1?'':'s'}.</p>
   <p>Red shading shows conservative removal bounds. Amber shading shows additional rendering influence, including image resampling; it does not select more source content.</p>
   {expanded&&<label className="text-removal-ack"><input type="checkbox" checked={expansionAck} disabled={locked} onChange={event=>setExpansionAck(event.target.checked)}/>I understand that removal extends beyond the drawn marks.</label>}
  </>:<p>{preview.removedCharacters} characters removed on {preview.pages.length} page{preview.pages.length===1?'':'s'}: {preview.pages.map(p=>p.pageIndex+1).join(', ')}. Red shading shows the selected glyphs.</p>}
   {(contentPreview||preview.pages.length>1)&&<div className="text-removal-review-pages">
    <span role="status">{preview.pages.length-awaitingReview.length} of {preview.pages.length} affected pages reviewed</span>
    {preview.pages.length>1&&<button className="button" disabled={locked||expired||!nextReview||nextReview.pageIndex===pageIndex}
     onClick={()=>{if(nextReview)showReviewPage(nextReview.pageIndex);}}>Review next page</button>}
    {preview.pages.map(p=><button key={p.pageIndex} className="button" disabled={locked} onClick={()=>showReviewPage(p.pageIndex)}>Page {p.pageIndex+1} · {reviewed.has(`${preview.previewId}:${p.pageIndex}`)?'Reviewed':'Review required'}</button>)}
   </div>}
   {mask.key===maskKey&&mask.error&&<p role="alert" className="error-note">{mask.error}</p>}{expired&&<p role="alert">This preview expired. Preview the selections again, or refresh the working copy.</p>}{preview.omittedMetadata.length>0&&<><p>The resulting copy also omits:</p><ul>{preview.omittedMetadata.map(item=><li key={item}>{item}</li>)}</ul><label className="text-removal-ack"><input type="checkbox" checked={ack} disabled={locked} onChange={event=>setAck(event.target.checked)}/>I understand that the listed information will be omitted.</label></>}</section>}
  <div className="dialog-actions"><button className="button" onClick={cancel}>{(props.request.origin&&backLabels[props.request.origin])??'Cancel'}</button><button className="button" disabled={locked||!!drag||editing!==null||!sourceReady||!marks.length} onClick={()=>void preparePreview()}>Preview removal</button><button className="button primary" disabled={!canApply} onClick={()=>void apply()}>Apply removal</button></div>
 </Modal>;
}
