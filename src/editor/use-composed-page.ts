import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import type {FolioAdapter} from "./adapter";
import type {PagePlan} from "./types";
import {pageRenderQueue,type PageImagePriority,type PageRenderTicket} from "./page-render-queue";
interface Request {adapter:FolioAdapter;plan:PagePlan;width:number;source:string;mode:"page"|"print"}
interface Raster {request:Request;url:string;imageId:number}
interface State {request?:Request;image?:Raster;loaded?:boolean;error?:string}
const dispose=(url?:string)=>{if(url?.startsWith("blob:"))URL.revokeObjectURL(url);};
function canShowPrevious(previous:Request, next:Request):boolean {
  return previous.mode==="page"&&next.mode==="page"&&previous.adapter===next.adapter&&
    previous.source===next.source&&previous.plan.id===next.plan.id;
}

/** At most one render per mounted preview, with only the latest pending plan.
 * Native composition keeps color, transparency and annotation layering identical
 * to save/print; SVG above it supplies interaction without painting edits twice.
 */
export function useComposedPage(adapter:FolioAdapter,page:PagePlan,width:number,enabled:boolean,renderRotation=false,mode:"page"|"print"="page",priority:PageImagePriority="selected") {
  const [revision,setRevision]=useState(0);
  const retry=useCallback(()=>setRevision(value=>value+1),[]);
  const rotation=renderRotation?page.rotation:0;
  const request=useMemo<Request|null>(()=>enabled?{adapter,plan:{...page,rotation},width,mode,
    source:`${page.sourceId}:${page.pageIndex}:${page.width}:${page.height}:${rotation}:${JSON.stringify(page.crop)}`} : null,
    [adapter,page.id,page.sourceId,page.pageIndex,page.width,page.height,page.crop,page.overlays,rotation,width,enabled,revision,mode]);
  const latest=useRef<Request|null>(null),alive=useRef(false),scheduled=useRef<PageRenderTicket>();
  const currentImage=useRef<Raster>(),displayedUrl=useRef<string>();
  const latestPriority=useRef(priority);
  latestPriority.current=priority;
  const nextImageId=useRef(0);
  const [state,setState]=useState<State>({});
  const replaceImage=useCallback((image?:Raster)=>{
    const previous=currentImage.current;
    currentImage.current=image;
    // A blob still present in the committed DOM is released by the layout effect.
    if(previous&&previous.url!==image?.url&&previous.url!==displayedUrl.current)dispose(previous.url);
  },[]);
  const pump=useCallback(function run() {
    const job=latest.current;if(!alive.current||scheduled.current||!job)return;
    const ticket=pageRenderQueue.enqueue(()=>{
      const render=job.mode==="print"?job.adapter.renderPrintPage:job.adapter.renderPagePlan;
      if(!render)throw new Error("Image previews require the desktop PDF service.");
      return render.call(job.adapter,job.plan,job.width);
    },latestPriority.current);
    scheduled.current=ticket;
    void ticket.request.then(result=>{
      if(alive.current&&latest.current===job){
        const image={request:job,url:result,imageId:++nextImageId.current};
        replaceImage(image);
        setState({request:job,image});
      }
      else dispose(result);
    }).catch(error=>{
      if(alive.current&&latest.current===job){
        const previous=currentImage.current;
        const image=previous&&canShowPrevious(previous.request,job)&&previous.request.plan.overlays===job.plan.overlays
          ?previous:undefined;
        replaceImage(image);
        setState({request:job,image,error:(error instanceof Error?error.message:String(error))||"The page render did not complete."});
      }
    }).finally(()=>{scheduled.current=undefined;if(alive.current&&latest.current&&latest.current!==job)run();});
  },[replaceImage]);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;latest.current=null;scheduled.current?.cancelQueued();replaceImage();};},[replaceImage]);
  useEffect(()=>{
    if(latest.current!==request)scheduled.current?.cancelQueued();
    latest.current=request;
    const previous=currentImage.current;
    if(previous&&(!request||!canShowPrevious(previous.request,request)))replaceImage();
    if(request)pump();else setState({});
  },[request,pump,replaceImage]);
  useEffect(()=>{scheduled.current?.setPriority(priority);},[priority]);
  const visible=request&&state.image&&(request===state.image.request||canShowPrevious(state.image.request,request))
    ?state.image:undefined;
  const visibleUrl=visible?.url;
  useLayoutEffect(()=>{
    displayedUrl.current=visibleUrl;
    return ()=>{
      displayedUrl.current=undefined;
      if(visibleUrl!==currentImage.current?.url)dispose(visibleUrl);
    };
  },[visibleUrl]);
  const onImageLoad=()=>{
    if(!request||request!==latest.current||!visible||visible.request!==request||visible!==currentImage.current)return;
    setState(value=>value.image===visible&&!value.loaded?{...value,loaded:true}:value);
  };
  const onImageError=()=>{
    if(!request||request!==latest.current||!visible||visible!==currentImage.current)return;
    replaceImage();
    setState(value=>value.image===visible?{...value,image:undefined,loaded:false,
      error:value.error??(value.request===request?"The preview image could not be displayed.":undefined)}:value);
  };
  return {url:visibleUrl,imageId:visible?.imageId,
    loaded:!!visible&&request===visible.request&&!!state.loaded,
    error:request===state.request?state.error:undefined,loading:!!request&&request!==state.request,retry,onImageLoad,onImageError};
}
