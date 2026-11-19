import {useEffect,useLayoutEffect,useRef,useState,type MutableRefObject} from "react";
import {pageVisibleRect,rectVisibleOnPage,toDisplayPoint} from "../editor/geometry";
import type {AnnotationRect,PagePlan} from "../editor/types";
import "./existing-text.css";

export interface TextPagePreview {
  readonly url:string;
  renderOriginal?():Promise<string>;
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
  canLoadOriginal:boolean;
  onOriginalPendingChange(delta:1|-1):void;
}

export function TextPageComparison({candidate,previewPage,bounds,position,busy,canLoadOriginal,onOriginalPendingChange}:Props){
  const {url:previewUrl}=candidate;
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
  useLayoutEffect(()=>{
    alive.current=true;
    return ()=>{alive.current=false;discardOriginal();};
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
    if(!candidate.renderOriginal||loadingOriginal.current||originalUrl.current||busy||!canLoadOriginal)return;
    loadingOriginal.current=true;
    setOriginalError(false);setOriginalLoading(true);onOriginalPendingChange(1);
    try{
      const url=await candidate.renderOriginal();
      if(!alive.current){if(url?.startsWith('blob:'))URL.revokeObjectURL(url);return;}
      if(typeof url!=='string'||!url)throw new Error('Original page image is unavailable.');
      originalUrl.current=url;setBeforeUrl(url);
    }catch{
      if(alive.current)failOriginal();
    }finally{onOriginalPendingChange(-1);}
  };
  useEffect(()=>{
    if(showOriginal&&!beforeUrl)void loadOriginal();
  },[showOriginal,beforeUrl,busy,canLoadOriginal]);
  const toggleOriginal=()=>{
    if(busy||loadingOriginal.current)return;
    if(originalUrl.current)changeView(!showOriginal);
    else void loadOriginal();
  };
  return <section className="existing-text-page-preview" aria-label="Page preview">
    <p>Preview only. Apply changes to update your document.</p>
    {zoomAvailable&&<button type="button" className="button" aria-pressed={previewZoom} onClick={toggleZoom}>Zoom to edited text</button>}
    {candidate.renderOriginal&&<button type="button" className="button" aria-disabled={busy||originalLoading||(!originalUrl.current&&!canLoadOriginal)} onClick={()=>void toggleOriginal()}>
      {showOriginal?'Show edited page':'Show original page'}
    </button>}
    {(originalLoading||(showOriginal&&!beforeUrl))&&<p role="status">Loading original page…</p>}
    {originalError&&<p role="alert">The original page could not be displayed. Try showing it again.</p>}
    <div ref={previewPane} role="region" aria-label="PDF preview image" tabIndex={previewZoom?0:undefined} onScroll={event=>rememberPosition(event.currentTarget)}>
      <div className={`existing-text-preview-raster${previewZoom?' is-text-zoomed':''}`}>
        <img aria-hidden={showOriginal||undefined} src={previewUrl} alt="Rendered PDF page with replacement text" onLoad={restorePosition}/>
        {beforeUrl&&<img className="existing-text-preview-original" aria-hidden={!showOriginal||undefined} src={beforeUrl} alt="Original PDF page"
          onLoad={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current&&loadingOriginal.current){finishOriginal();changeView(true);}}}
          onError={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current)failOriginal();}}/>}
      </div>
    </div>
  </section>;
}
