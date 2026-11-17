import type {AnnotationRect,InkPoint,PageLink,PageLinks,PageLinkTarget,PagePlan} from './types';
import type {ReadingLocation} from './navigation-history';

export interface LinkNavigation {pageId:string;point?:InkPoint;rect?:AnnotationRect}
export type LinkOwner=Pick<PagePlan,'id'|'sourceId'|'pageIndex'>;
const RESPONSE_LIMIT=256*1024;
const fail=():never=>{throw new Error('Internal PDF link data is invalid.');};
function object(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function finite(v:unknown):v is number{return typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=3.4028234663852886e38;}
function index(v:unknown,limit:number):number{return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<limit?v:fail();}
function scalar(v:unknown):number{return finite(v)?v:fail();}
function readPoint(v:unknown):InkPoint{const p=object(v);return{x:scalar(p.x),y:scalar(p.y)};}
function readRect(v:unknown):AnnotationRect{
 const r=object(v),rect={x:scalar(r.x),y:scalar(r.y),width:scalar(r.width),height:scalar(r.height)};
 if(rect.width<=0||rect.height<=0)return fail();return rect;
}
function readTarget(v:unknown):PageLinkTarget{
 const t=object(v),result:PageLinkTarget={pageIndex:index(t.pageIndex,10_000)};
 if(t.point!==undefined&&t.rect!==undefined)return fail();
 if(t.point!==undefined){const p=object(t.point);result.point={x:p.x===null?null:scalar(p.x),y:p.y===null?null:scalar(p.y)};}
 if(t.rect!==undefined)result.rect=readRect(t.rect);return result;
}
const cross=(a:InkPoint,b:InkPoint,c:InkPoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function winding(points:readonly InkPoint[],strict=false):number{
 if(points.length<3||!points.every(p=>finite(p.x)&&finite(p.y)))return 0;
 let direction=0;
 for(let i=0;i<points.length;i++){
  const turn=cross(points[i],points[(i+1)%points.length],points[(i+2)%points.length]);
  if(!Number.isFinite(turn)||strict&&turn===0)return 0;
  if(turn!==0){const sign=Math.sign(turn);if(direction&&direction!==sign)return 0;direction=sign;}
 }
 return direction;
}
/** Own every consumed field immediately when this provider's promise settles. */
export function snapshotPageLinks(value:unknown):PageLinks{
 const raw=object(value);if(!Array.isArray(raw.links)||raw.links.length>1000)return fail();
 const unsupportedCount=index(raw.unsupportedCount,100_001),hiddenCount=index(raw.hiddenCount,100_001);
 if(raw.links.length+unsupportedCount+hiddenCount>100_000)return fail();
 const links:PageLink[]=[],seen=new Set<number>();let bytes=0;
 for(const item of raw.links){
  const link=object(item),annotationIndex=index(link.annotationIndex,100_000);
  if(seen.has(annotationIndex)||!Array.isArray(link.regions)||link.regions.length<1||link.regions.length>32)return fail();seen.add(annotationIndex);
  const regions=link.regions.map(value=>{
   if(!Array.isArray(value)||value.length!==4)return fail();
   const points=value.map(readPoint)as PageLink['regions'][number];return winding(points,true)?points:fail();
  });
  const owned:PageLink={annotationIndex,regions,target:readTarget(link.target)};
  bytes+=JSON.stringify(owned).length+1;if(bytes>RESPONSE_LIMIT)return fail();links.push(owned);
 }
 links.sort((a,b)=>a.annotationIndex-b.annotationIndex);
 const result={links,unsupportedCount,hiddenCount};
 // All owned fields have fixed ASCII keys and numeric/null values; there is
 // no provider-owned toJSON or arbitrary string, so this equals UTF-8 bytes.
 if(JSON.stringify(result).length>RESPONSE_LIMIT)return fail();return result;
}
function visibleBounds(page:PagePlan):AnnotationRect|null{
 if(!finite(page.width)||!finite(page.height)||page.width<=0||page.height<=0)return null;
 let crop:AnnotationRect;try{crop=page.crop?readRect(page.crop):{x:0,y:0,width:page.width,height:page.height};}catch{return null;}
 const x=Math.max(0,crop.x),y=Math.max(0,crop.y),right=Math.min(page.width,crop.x+crop.width),bottom=Math.min(page.height,crop.y+crop.height);
 return right>x&&bottom>y?{x,y,width:right-x,height:bottom-y}:null;
}
const clamp=(point:InkPoint,box:AnnotationRect):InkPoint=>({x:Math.min(box.x+box.width,Math.max(box.x,point.x)),y:Math.min(box.y+box.height,Math.max(box.y,point.y))});
export function resolvePageLink(pages:readonly PagePlan[],owner:LinkOwner,link:PageLink,current?:ReadingLocation|null):LinkNavigation|null{
 const origin=pages.find(p=>p.id===owner.id&&p.sourceId===owner.sourceId&&p.pageIndex===owner.pageIndex);if(!origin)return null;
 let target:PageLinkTarget;try{target=readTarget(link.target);}catch{return null;}
 const destination=target.pageIndex===origin.pageIndex?origin:pages.find(p=>p.sourceId===origin.sourceId&&p.pageIndex===target.pageIndex);
 if(!destination)return null;const box=visibleBounds(destination);if(!box)return null;
 if(target.rect){
  const r=target.rect,x=Math.max(box.x,r.x),y=Math.max(box.y,r.y),right=Math.min(box.x+box.width,r.x+r.width),bottom=Math.min(box.y+box.height,r.y+r.height);
  return right>x&&bottom>y?{pageId:destination.id,rect:{x,y,width:right-x,height:bottom-y}}:{pageId:destination.id,point:clamp(r,box)};
 }
 if(!target.point)return{pageId:destination.id};
 const prior=current?.pageId===destination.id&&current.point&&finite(current.point.x)&&finite(current.point.y)?current.point:box;
 return{pageId:destination.id,point:clamp({x:target.point.x??prior.x,y:target.point.y??prior.y},box)};
}
function clip(points:InkPoint[],box:AnnotationRect):InkPoint[]{
 const edges:Array<{axis:'x'|'y';value:number;sign:number}>=[{axis:'x',value:box.x,sign:1},{axis:'x',value:box.x+box.width,sign:-1},{axis:'y',value:box.y,sign:1},{axis:'y',value:box.y+box.height,sign:-1}];
 let polygon=points;
 for(const edge of edges){
  if(!polygon.length)return[];const next:InkPoint[]=[];
  for(let i=0;i<polygon.length;i++){
   const a=polygon[i],b=polygon[(i+1)%polygon.length],da=(a[edge.axis]-edge.value)*edge.sign,db=(b[edge.axis]-edge.value)*edge.sign;
   if(da>=0)next.push({...a});
   if((da>=0)!==(db>=0)){
    const t=da/(da-db),point={x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)};point[edge.axis]=edge.value;next.push(point);
   }
  }
  polygon=next.filter((p,i)=>{const previous=next[(i+next.length-1)%next.length];return p.x!==previous.x||p.y!==previous.y;});
 }
 return winding(polygon)?polygon:[];
}
export function visibleLinkRegions(link:PageLink,page:PagePlan):InkPoint[][]{
 const box=visibleBounds(page);if(!box||!Array.isArray(link.regions)||link.regions.length>32)return[];
 const result:InkPoint[][]=[];
 for(const region of link.regions){if(!Array.isArray(region)||region.length!==4||!winding(region,true))continue;const polygon=clip(region,box);if(polygon.length)result.push(polygon);}return result;
}
function contains(polygon:InkPoint[],point:InkPoint):boolean{
 if(point.x<Math.min(...polygon.map(p=>p.x))||point.x>Math.max(...polygon.map(p=>p.x))||point.y<Math.min(...polygon.map(p=>p.y))||point.y>Math.max(...polygon.map(p=>p.y)))return false;
 const direction=winding(polygon);return !!direction&&polygon.every((a,i)=>cross(a,polygon[(i+1)%polygon.length],point)*direction>=0);
}
export function hitPageLink(links:readonly PageLink[],page:PagePlan,point:InkPoint):PageLink|null{
 if(!finite(point.x)||!finite(point.y))return null;
 return links.find(link=>visibleLinkRegions(link,page).some(region=>contains(region,point)))??null;
}
export function primaryLinkActivation(event:Pick<MouseEvent,'button'|'altKey'|'ctrlKey'|'metaKey'|'shiftKey'>,selectionCollapsed:boolean):boolean{
 return event.button===0&&selectionCollapsed&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey;
}
