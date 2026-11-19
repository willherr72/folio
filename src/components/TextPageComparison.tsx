import {useLayoutEffect,useRef,useState} from "react";
import {pageVisibleRect,rectVisibleOnPage,toDisplayPoint} from "../editor/geometry";
import type {AnnotationRect,PagePlan} from "../editor/types";
import "./existing-text.css";

export interface TextPagePreview {
  readonly url:string;
  renderOriginal?():Promise<string>;
  apply():void|Promise<void>;
  release():Promise<void>;
}

interface Props {
  candidate:TextPagePreview;
  previewPage?:Pick<PagePlan,"width"|"height"|"rotation"|"crop">;
  bounds?:AnnotationRect;
  busy:boolean;
  canLoadOriginal:boolean;
  onOriginalPendingChange(delta:1|-1):void;
}

export function TextPageComparison({candidate,previewPage,bounds,busy,canLoadOriginal,onOriginalPendingChange}:Props){
  const {url:previewUrl}=candidate;
  const alive=useRef(false);
  const [previewZoom,setPreviewZoom]=useState(false);
  const previewPane=useRef<HTMLDivElement>(null);
  const originalUrl=useRef<string|null>(null);
  const [beforeUrl,setBeforeUrl]=useState<string|null>(null);
  const [originalLoading,setOriginalLoading]=useState(false);
  const [originalError,setOriginalError]=useState(false);
  const [showOriginal,setShowOriginal]=useState(false);
  const discardOriginal=()=>{
    if(originalUrl.current?.startsWith('blob:'))URL.revokeObjectURL(originalUrl.current);
    originalUrl.current=null;
  };
  useLayoutEffect(()=>{
    alive.current=true;
    return ()=>{alive.current=false;discardOriginal();};
  },[]);
  const zoomAvailable=!!previewPage&&!!bounds&&rectVisibleOnPage(bounds,previewPage);
  const centerPreview=()=>{
    const pane=previewPane.current;
    if(!pane)return;
    if(!previewZoom||!previewPage||!bounds){pane.scrollLeft=0;pane.scrollTop=0;return;}
    const visible=pageVisibleRect(previewPage);
    const {x,y,width,height}=bounds;
    const center=toDisplayPoint({x:x+width/2,y:y+height/2},previewPage.width,previewPage.height,previewPage.rotation);
    pane.scrollLeft=Math.min(pane.scrollWidth-pane.clientWidth,Math.max(0,(center.x-visible.x)/visible.width*pane.scrollWidth-pane.clientWidth/2));
    pane.scrollTop=Math.min(pane.scrollHeight-pane.clientHeight,Math.max(0,(center.y-visible.y)/visible.height*pane.scrollHeight-pane.clientHeight/2));
  };
  useLayoutEffect(centerPreview,[previewUrl,previewZoom,previewPage,bounds]);
  const toggleOriginal=async()=>{
    if(!candidate.renderOriginal||originalLoading||busy)return;
    if(originalUrl.current){setShowOriginal(value=>!value);return;}
    if(!canLoadOriginal)return;
    setOriginalError(false);setOriginalLoading(true);onOriginalPendingChange(1);
    try{
      const url=await candidate.renderOriginal();
      if(!alive.current){if(url?.startsWith('blob:'))URL.revokeObjectURL(url);return;}
      if(typeof url!=='string'||!url)throw new Error('Original page image is unavailable.');
      originalUrl.current=url;setBeforeUrl(url);
    }catch{
      if(alive.current){setOriginalError(true);setOriginalLoading(false);}
    }finally{onOriginalPendingChange(-1);}
  };
  return <section className="existing-text-page-preview" aria-label="Page preview">
    <p>Preview only. Apply changes to update your document.</p>
    {zoomAvailable&&<button type="button" className="button" aria-pressed={previewZoom} onClick={()=>setPreviewZoom(value=>!value)}>Zoom to edited text</button>}
    {candidate.renderOriginal&&<button type="button" className="button" aria-disabled={busy||originalLoading||(!originalUrl.current&&!canLoadOriginal)} onClick={()=>void toggleOriginal()}>
      {showOriginal?'Show edited page':'Show original page'}
    </button>}
    {originalLoading&&<p role="status">Loading original page…</p>}
    {originalError&&<p role="alert">The original page could not be displayed. Try showing it again.</p>}
    <div ref={previewPane} role="region" aria-label="PDF preview image" tabIndex={previewZoom?0:undefined}>
      <div className={`existing-text-preview-raster${previewZoom?' is-text-zoomed':''}`}>
        <img aria-hidden={showOriginal||undefined} src={previewUrl} alt="Rendered PDF page with replacement text" onLoad={centerPreview}/>
        {beforeUrl&&<img className="existing-text-preview-original" aria-hidden={!showOriginal||undefined} src={beforeUrl} alt="Original PDF page"
          onLoad={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current&&originalLoading){setOriginalLoading(false);setShowOriginal(true);}}}
          onError={event=>{if(event.currentTarget.getAttribute('src')===originalUrl.current){discardOriginal();setBeforeUrl(null);setOriginalLoading(false);setShowOriginal(false);setOriginalError(true);}}}/>}
      </div>
    </div>
  </section>;
}
