import {useEffect,useLayoutEffect,useRef,useState,type MutableRefObject} from "react";
import {pageVisibleRect,rectVisibleOnPage,toDisplayPoint} from "../editor/geometry";
import type {AnnotationRect,PagePlan} from "../editor/types";
import "./existing-text.css";

export interface TextPagePreview {
  readonly url:string;
  renderOriginal?():Promise<string>;
  renderEdited?():Promise<string>;
  apply():void|Promise<void>;
  release():Promise<void>;
}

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
  onImagePendingChange(delta:1|-1):void;
  onEditedReady(ready:boolean):void;
  onStopPreview():void;
  onDiscardPreview():void;
}

export function TextPageComparison({candidate,previewPage,bounds,position,busy,canLoadImage,onImagePendingChange,onEditedReady,onStopPreview,onDiscardPreview}:Props){
  const [previewUrl,setPreviewUrl]=useState<string|null>(candidate.url);
  const retryUrl=useRef<string|null>(null),retrying=useRef(false);
  const [editedLoading,setEditedLoading]=useState(true),[editedError,setEditedError]=useState(false);
  const alive=useRef(false);
  const [zoomed,setZoomed]=useState(position.current.zoomed);
  const previewPane=useRef<HTMLDivElement>(null);
  const originalUrl=useRef<string|null>(null);
  const loadingOriginal=useRef(false);
  const [beforeUrl,setBeforeUrl]=useState<string|null>(null);
  const [originalLoading,setOriginalLoading]=useState(false);
  const [originalError,setOriginalError]=useState(false);
  const [showOriginal,setShowOriginal]=useState(()=>!!candidate.renderOriginal&&!!position.current.original);
  const changeView=(original:boolean)=>{
    position.current.original=original;
    setShowOriginal(original);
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
  const finishOriginal=()=>{
    loadingOriginal.current=false;
    setOriginalLoading(false);
  };
  const failOriginal=()=>{
    discardOriginal();setBeforeUrl(null);finishOriginal();changeView(false);setOriginalError(true);
  };
  const loadOriginal=async()=>{
    if(!candidate.renderOriginal||loadingOriginal.current||originalUrl.current||busy||!canLoadImage)return;
    loadingOriginal.current=true;
    setOriginalError(false);setOriginalLoading(true);onImagePendingChange(1);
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
    if(showOriginal&&!beforeUrl)void loadOriginal();
  },[showOriginal,beforeUrl,busy,canLoadImage]);
  const toggleOriginal=()=>{
    if(busy||loadingOriginal.current)return;
    if(originalUrl.current)changeView(!showOriginal);
    else void loadOriginal();
  };
  const failEdited=()=>{
    if(!alive.current)return;
    discardEditedRetry();setPreviewUrl(null);setEditedLoading(false);setEditedError(true);onEditedReady(false);
  };
  const retryEdited=async()=>{
    if(!candidate.renderEdited||retrying.current||busy||!canLoadImage)return;
    retrying.current=true;setEditedError(false);setEditedLoading(true);onImagePendingChange(1);
    try{
      const url=await candidate.renderEdited();
      if(!alive.current){if(url?.startsWith('blob:'))URL.revokeObjectURL(url);return;}
      if(typeof url!=='string'||!url)throw new Error('The edited page could not be displayed.');
      retryUrl.current=url;setPreviewUrl(url);
    }catch{failEdited();}
    finally{retrying.current=false;onImagePendingChange(-1);}
  };
  return <section className="existing-text-page-preview" aria-label="Page preview">
    <p>Preview only. Apply changes to update your document.</p>
    {zoomAvailable&&<button type="button" className="button" aria-pressed={previewZoom} onClick={toggleZoom}>Zoom to edited text</button>}
    {candidate.renderOriginal&&<button type="button" className="button" aria-disabled={busy||originalLoading||(!originalUrl.current&&!canLoadImage)} onClick={()=>void toggleOriginal()}>
      {showOriginal?'Show edited page':'Show original page'}
    </button>}
    {(originalLoading||(showOriginal&&!beforeUrl))&&<p role="status">Loading original page…</p>}
    {originalError&&<p role="alert">The original page could not be displayed. Try showing it again.</p>}
    {editedLoading&&<><p role="status">Loading edited page…</p>
      <button type="button" className="button" disabled={busy} onClick={onStopPreview}>Stop preview</button></>}
    {editedError&&<>
      <p role="alert">The edited page could not be displayed.</p>
      {candidate.renderEdited&&<button type="button" className="button" disabled={busy||!canLoadImage} onClick={()=>void retryEdited()}>Retry edited preview</button>}
      <button type="button" className="button" disabled={busy} onClick={onDiscardPreview}>Discard preview</button>
    </>}
    <div ref={previewPane} role="region" aria-label="PDF preview image" tabIndex={previewZoom?0:undefined} onScroll={event=>rememberPosition(event.currentTarget)}>
      <div className={`existing-text-preview-raster${previewZoom?' is-text-zoomed':''}`}>
        {previewUrl&&<img aria-hidden={showOriginal||undefined} src={previewUrl} alt="Rendered PDF page with replacement text"
          onLoad={()=>{if(alive.current){setEditedLoading(false);onEditedReady(true);restorePosition();}}} onError={failEdited}/>}
        {beforeUrl&&<img className={previewUrl?"existing-text-preview-original":undefined} aria-hidden={!showOriginal||undefined} src={beforeUrl} alt="Original PDF page"
          onLoad={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current&&loadingOriginal.current){finishOriginal();changeView(true);}}}
          onError={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current)failOriginal();}}/>}
      </div>
    </div>
  </section>;
}
