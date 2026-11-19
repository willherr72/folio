import {fromDisplayPoint,pageVisibleRect} from "./geometry";
import {pageAllows} from "./protection";
import type {PagePlan,Rotation,TextOverlay} from "./types";

export interface PageNumberOptions {
 start:number;
 format:"number"|"page";
 position:"header"|"footer";
 alignment:"left"|"center"|"right";
 margin:number;
 fontSize:number;
}

export interface PageNumberTarget {page:PagePlan;number:number}

export function planPageNumbers(targets:readonly PageNumberTarget[],options:PageNumberOptions,batchId:string):TextOverlay[]{
 const {start,format,position,alignment,margin,fontSize}=options;
 if(!targets.length)throw Error("Select pages to number.");
 if(!Number.isSafeInteger(start)||start<1||!Number.isSafeInteger(start+targets.length-1))throw Error("Enter a positive whole starting number.");
 if(!Number.isFinite(fontSize)||fontSize<6||fontSize>72)throw Error("Use a font size from 6 to 72 pt.");
 if(!Number.isFinite(margin)||margin<0||margin>144)throw Error("Use a margin from 0 to 144 pt.");
 return targets.map(({page,number},index)=>{
  if(!pageAllows(page,"annotate"))throw Error(`Page ${number} does not permit adding text.`);
  if(page.overlays.length>=10000)throw Error(`Page ${number} cannot hold another annotation.`);
  const box=pageVisibleRect(page),text=`${format==="page"?"Page ":""}${start+index}`;
  // Courier has a fixed 600-unit advance for every character in these labels.
  const width=text.length*fontSize*.6,height=fontSize*1.2;
  if(width+2*margin>box.width||height+2*margin>box.height)throw Error(`Page ${number} is too small for this number, size, and margin.`);
  const x=box.x+(alignment==="left"?margin:alignment==="right"?box.width-margin-width:(box.width-width)/2);
  const y=box.y+(position==="header"?margin:box.height-margin-height);
  const anchor=fromDisplayPoint({x,y},page.width,page.height,page.rotation);
  return {type:"text",id:`${batchId}-${index}`,...anchor,text,fontSize,fontName:"Courier",color:"#202020",
   rotation:((360-page.rotation)%360) as Rotation};
 });
}
