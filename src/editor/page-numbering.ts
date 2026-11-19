import {fromDisplayPoint,pageVisibleRect} from "./geometry";
import {pageAllows} from "./protection";
import type {Overlay,PagePlan,Rotation} from "./types";

export interface PageNumberOptions {
 start:number;
 format:"number"|"page"|"total"|"bates";
 sequence?:"selected"|"draft";
 bates?:{prefix:string;suffix:string;digits:number};
 position:"header"|"footer";
 alignment:"left"|"center"|"right";
 margin:number;
 fontSize:number;
}

export interface PageNumberTarget {page:PagePlan;number:number}

// Recognize the saved IDs of numbering runs, including the non-UUID fallback.
const numberId=/^page-number-(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9]+-[0-9]+)-[0-9]+$/;
export function isPageNumber(overlay:Overlay):boolean{
 return overlay.type==="text"&&numberId.test(overlay.id);
}

export function withoutPageNumbers({page,number}:PageNumberTarget):PagePlan{
 const overlays=page.overlays.filter(overlay=>!isPageNumber(overlay));
 if(overlays.length===page.overlays.length)return page;
 if(!pageAllows(page,"annotate"))throw Error(`Page ${number} does not permit removing text.`);
 return {...page,overlays};
}

export function planPageNumbers(targets:readonly PageNumberTarget[],options:PageNumberOptions,batchId:string,pageCount:number):PagePlan[]{
 const {start,format,sequence,bates,position,alignment,margin,fontSize}=options;
 if(!targets.length)throw Error("Select pages to number.");
 const last=start+((sequence==="draft"?pageCount:targets.length)-1);
 if(!Number.isSafeInteger(start)||start<1||!Number.isSafeInteger(last))throw Error("Enter a positive whole starting number.");
 if(!Number.isFinite(fontSize)||fontSize<6||fontSize>72)throw Error("Use a font size from 6 to 72 pt.");
 if(!Number.isFinite(margin)||margin<0||margin>144)throw Error("Use a margin from 0 to 144 pt.");
 if(format==="bates"){
  if(!bates||!Number.isInteger(bates.digits)||bates.digits<1||bates.digits>12)throw Error("Use 1 to 12 digits for padding.");
  const affixes=bates.prefix+bates.suffix;
  if(affixes.length>40||/[^ -~]/.test(affixes))throw Error("Use up to 40 printable ASCII characters across the prefix and suffix.");
 }
 return targets.map((target,index)=>{
  const {number}=target;
  if(!pageAllows(target.page,"annotate"))throw Error(`Page ${number} does not permit adding text.`);
  const page=withoutPageNumbers(target);
  if(page.overlays.length>=10000)throw Error(`Page ${number} cannot hold another annotation.`);
  const box=pageVisibleRect(page),value=start+(sequence==="draft"?number-1:index);
  let text=String(value);
  if(format==="page")text=`Page ${text}`;
  if(format==="total")text=`Page ${text} of ${last}`;
  if(format==="bates"&&bates)text=bates.prefix+text.padStart(bates.digits,"0")+bates.suffix;
  // Courier has a fixed 600-unit advance for every character in these labels.
  const width=text.length*fontSize*.6,height=fontSize*1.2;
  if(width+2*margin>box.width||height+2*margin>box.height)throw Error(`Page ${number} is too small for this number, size, and margin.`);
  const x=box.x+(alignment==="left"?margin:alignment==="right"?box.width-margin-width:(box.width-width)/2);
  const y=box.y+(position==="header"?margin:box.height-margin-height);
  const anchor=fromDisplayPoint({x,y},page.width,page.height,page.rotation);
  return {...page,overlays:[...page.overlays,{type:"text",id:`${batchId}-${index}`,...anchor,text,fontSize,fontName:"Courier",color:"#202020",
   rotation:((360-page.rotation)%360) as Rotation}]};
 });
}
