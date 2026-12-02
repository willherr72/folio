import {useEffect,useLayoutEffect,useRef,useState,type MutableRefObject,type Ref} from "react";
import {pageVisibleRect,rectVisibleOnPage,toDisplayPoint} from "../editor/geometry";
import type {AnnotationRect,PagePlan} from "../editor/types";
import "./existing-text.css";

interface TextPreviewCandidate {
  renderOriginal?():Promise<string>;
  renderEdited?():Promise<string>;
  apply():void|Promise<void>;
  release():Promise<void>;
}

export type TextPagePreview = TextPreviewCandidate & (
  | {readonly url:string; readonly renderError?:never}
  | {readonly url:null; readonly renderError:string; renderEdited():Promise<string>}
);

export interface TextPreviewPosition {
  zoomed:boolean;
  scrollX?:number;
  scrollY?:number;
  original?:boolean;
}

interface Props {
  candidate:TextPagePreview;
  previewPage?:Pick<PagePlan,"width"|"height"|"rotation"|"crop">;
  bounds?:AnnotationRect;
  position:MutableRefObject<TextPreviewPosition>;
  busy:boolean;
  canLoadImage:boolean;
  retryShortcut?:Ref<HTMLButtonElement>;
  onImagePendingChange(delta:1|-1):void;
  onEditedReady(ready:boolean):void;
  onStopPreview():void;
  onDiscardPreview():void;
}

export function TextPageComparison({candidate,previewPage,bounds,position,busy,canLoadImage,retryShortcut,onImagePendingChange,onEditedReady,onStopPreview,onDiscardPreview}:Props){
  const [previewUrl,setPreviewUrl]=useState<string|null>(candidate.url);
  const retryUrl=useRef<string|null>(null),retrying=useRef(false);
  const [editedLoading,setEditedLoading]=useState(!!candidate.url);
  const [editedError,setEditedError]=useState<string|null>(candidate.renderError??null);
  const alive=useRef(false);
  const [zoomed,setZoomed]=useState(position.current.zoomed);
  const previewPanel=useRef<HTMLElement>(null);
  const previewPane=useRef<HTMLDivElement>(null);
  const stopButton=useRef<HTMLButtonElement>(null);
  const originalUrl=useRef<string|null>(null);
  const loadingOriginal=useRef(false);
  const [beforeUrl,setBeforeUrl]=useState<string|null>(null);
  const [originalReady,setOriginalReady]=useState(false);
  const [originalError,setOriginalError]=useState(false);
  const [originalRequested,setOriginalRequested]=useState(()=>!!candidate.renderOriginal&&!!position.current.original);
  const showOriginal=originalRequested&&originalReady;
  const viewSwitchBlocked=busy||(!originalRequested&&!originalUrl.current&&!loadingOriginal.current&&!canLoadImage);
  const changeView=(original:boolean)=>{
    position.current.original=original;
    setOriginalRequested(original);
  };
  const discardOriginal=()=>{
    if(originalUrl.current?.startsWith('blob:'))URL.revokeObjectURL(originalUrl.current);
    originalUrl.current=null;
  };
  const discardEditedRetry=()=>{
    if(retryUrl.current?.startsWith('blob:'))URL.revokeObjectURL(retryUrl.current);
    retryUrl.current=null;
  };
  useLayoutEffect(()=>{
    alive.current=true;
    return ()=>{alive.current=false;discardOriginal();discardEditedRetry();};
  },[]);
  const zoomAvailable=!!previewPage&&!!bounds&&rectVisibleOnPage(bounds,previewPage);
  const previewZoom=zoomed&&zoomAvailable;
  const toggleZoom=()=>{
    position.current={zoomed:!previewZoom,original:position.current.original};
    setZoomed(!previewZoom);
  };
  const restorePosition=()=>{
    const pane=previewPane.current;
    if(!pane)return;
    if(!previewZoom||!previewPage||!bounds){pane.scrollLeft=0;pane.scrollTop=0;return;}
    const visible=pageVisibleRect(previewPage);
    const {x,y,width,height}=bounds;
    const center=toDisplayPoint({x:x+width/2,y:y+height/2},previewPage.width,previewPage.height,previewPage.rotation);
    const maxX=pane.scrollWidth-pane.clientWidth,maxY=pane.scrollHeight-pane.clientHeight;
    const {scrollX,scrollY}=position.current;
    pane.scrollLeft=scrollX===undefined?Math.min(maxX,Math.max(0,(center.x-visible.x)/visible.width*pane.scrollWidth-pane.clientWidth/2)):scrollX*maxX;
    pane.scrollTop=scrollY===undefined?Math.min(maxY,Math.max(0,(center.y-visible.y)/visible.height*pane.scrollHeight-pane.clientHeight/2)):scrollY*maxY;
  };
  useLayoutEffect(restorePosition,[previewUrl,previewZoom,previewPage,bounds]);
  const rememberPosition=(pane:HTMLDivElement)=>{
    if(!previewZoom)return;
    const maxX=pane.scrollWidth-pane.clientWidth,maxY=pane.scrollHeight-pane.clientHeight;
    if(maxX>0)position.current.scrollX=pane.scrollLeft/maxX;
    if(maxY>0)position.current.scrollY=pane.scrollTop/maxY;
  };
  const failOriginal=()=>{
    discardOriginal();setBeforeUrl(null);setOriginalReady(false);loadingOriginal.current=false;
    if(position.current.original){changeView(false);setOriginalError(true);}
  };
  const loadOriginal=async()=>{
    if(!candidate.renderOriginal||loadingOriginal.current||originalUrl.current||busy||!canLoadImage)return;
    loadingOriginal.current=true;
    setOriginalError(false);onImagePendingChange(1);
    try{
      const url=await candidate.renderOriginal();
      if(!alive.current){if(url?.startsWith('blob:'))URL.revokeObjectURL(url);return;}
      if(typeof url!=='string'||!url)throw new Error('Original page image is unavailable.');
      originalUrl.current=url;setBeforeUrl(url);
    }catch{
      if(alive.current)failOriginal();
    }finally{onImagePendingChange(-1);}
  };
  useEffect(()=>{
    if(originalRequested&&!beforeUrl)void loadOriginal();
  },[originalRequested,beforeUrl,busy,canLoadImage]);
  const toggleOriginal=()=>{
    if(!viewSwitchBlocked)changeView(!originalRequested);
  };
  const keepPreviewFocus=(control:HTMLButtonElement|null)=>{
    if(control&&document.activeElement===control)previewPanel.current?.focus({preventScroll:true});
  };
  const failEdited=()=>{
    if(!alive.current)return;
    keepPreviewFocus(stopButton.current);
    discardEditedRetry();setPreviewUrl(null);setEditedLoading(false);setEditedError("The edited page could not be displayed.");onEditedReady(false);
  };
  const retryEdited=async(button:HTMLButtonElement)=>{
    if(!candidate.renderEdited||retrying.current||busy||!canLoadImage)return;
    keepPreviewFocus(button);
    changeView(false);
    retrying.current=true;setEditedError(null);setEditedLoading(true);onImagePendingChange(1);
    try{
      const url=await candidate.renderEdited();
      if(!alive.current){if(url?.startsWith('blob:'))URL.revokeObjectURL(url);return;}
      if(typeof url!=='string'||!url)throw new Error('The edited page could not be displayed.');
      retryUrl.current=url;setPreviewUrl(url);
    }catch{failEdited();}
    finally{retrying.current=false;onImagePendingChange(-1);}
  };
  return <section ref={previewPanel} tabIndex={-1} className="existing-text-page-preview" aria-label="Page preview">
    <p>Preview only. Apply changes to update your document.</p>
    {zoomAvailable&&<button type="button" className="button" aria-pressed={previewZoom} onClick={toggleZoom}>Zoom to edited text</button>}
    {candidate.renderOriginal&&<button type="button" className="button" aria-disabled={viewSwitchBlocked} onClick={toggleOriginal}>
      {originalRequested?'Show edited page':'Show original page'}
    </button>}
    {originalRequested&&!originalReady&&<p role="status">Loading original page…</p>}
    {originalError&&<p role="alert">The original page could not be displayed. Try showing it again.</p>}
    {editedLoading&&<><p role="status">Loading edited page…</p>
      <button ref={stopButton} type="button" className="button" disabled={busy} onClick={onStopPreview}>Stop preview</button></>}
    {editedError&&<>
      <p role="alert">{editedError}</p>
      {candidate.renderEdited&&<button ref={retryShortcut} aria-keyshortcuts={retryShortcut?"Control+Enter":undefined} title={retryShortcut?"Ctrl+Enter":undefined}
        type="button" className="button" disabled={busy||!canLoadImage} onClick={event=>void retryEdited(event.currentTarget)}>Retry edited preview</button>}
      <button type="button" className="button" disabled={busy} onClick={onDiscardPreview}>Discard preview</button>
    </>}
    <div ref={previewPane} role="region" aria-label="PDF preview image" tabIndex={previewZoom?0:undefined} onScroll={event=>rememberPosition(event.currentTarget)}>
      <div className={`existing-text-preview-raster${previewZoom?' is-text-zoomed':''}`}>
        {previewUrl&&<img aria-hidden={showOriginal||undefined} src={previewUrl} alt="Rendered PDF page with replacement text"
          onLoad={()=>{if(alive.current){keepPreviewFocus(stopButton.current);setEditedLoading(false);onEditedReady(true);restorePosition();}}} onError={failEdited}/>}
        {beforeUrl&&<img className={previewUrl?"existing-text-preview-original":undefined} aria-hidden={!showOriginal||undefined} src={beforeUrl} alt="Original PDF page"
          onLoad={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current&&loadingOriginal.current){loadingOriginal.current=false;setOriginalReady(true);}}}
          onError={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current)failOriginal();}}/>}
      </div>
    </div>
  </section>;
}
