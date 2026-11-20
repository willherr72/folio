import type {FolioAdapter} from "./adapter";
import type {AnnotationRect,Overlay} from "./types";

export const NO_PARAGRAPH_OVERLAYS:Overlay[]=[];
export const MAX_PARAGRAPH_PIECES=64;
export function validParagraphBounds(bounds:AnnotationRect,pageWidth:number,pageHeight:number,crop?:Readonly<AnnotationRect>):boolean {
 return [bounds.x,bounds.y,bounds.width,bounds.height,pageWidth,pageHeight].every(Number.isFinite)
  && pageWidth>0&&pageHeight>0&&bounds.x>=0&&bounds.y>=0&&bounds.width>0&&bounds.height>0
  && bounds.x+bounds.width<=pageWidth&&bounds.y+bounds.height<=pageHeight
  && (!crop||(validParagraphBounds(crop,pageWidth,pageHeight)&&bounds.x>=crop.x&&bounds.y>=crop.y
   &&bounds.x+bounds.width<=crop.x+crop.width&&bounds.y+bounds.height<=crop.y+crop.height));
}
/** The native fitter needs a starting frame fully within the retained page. */
export function paragraphFitSeed(bounds:AnnotationRect,pageWidth:number,pageHeight:number,crop?:Readonly<AnnotationRect>):AnnotationRect|null {
 if(!validParagraphBounds(bounds,pageWidth,pageHeight))return null;
 if(!crop||validParagraphBounds(bounds,pageWidth,pageHeight,crop))return bounds;
 const x=Math.max(bounds.x,crop.x),y=Math.max(bounds.y,crop.y);
 const inside={x,y,width:Math.min(bounds.x+bounds.width,crop.x+crop.width)-x,
  height:Math.min(bounds.y+bounds.height,crop.y+crop.height)-y};
 return validParagraphBounds(inside,pageWidth,pageHeight,crop)?inside:null;
}
export function paragraphMovementFrame(bounds:AnnotationRect,pageWidth:number,pageHeight:number,crop?:Readonly<AnnotationRect>):Readonly<AnnotationRect> {
 // Keep a previously clipped area movable so the user can bring it back into view.
 return crop&&validParagraphBounds(bounds,pageWidth,pageHeight,crop)?crop:{x:0,y:0,width:pageWidth,height:pageHeight};
}
export function moveParagraphBounds(bounds:AnnotationRect,x:number,y:number,pageWidth:number,pageHeight:number,crop?:Readonly<AnnotationRect>):AnnotationRect|null {
 if(!validParagraphBounds(bounds,pageWidth,pageHeight)||![x,y].every(Number.isFinite))return null;
 const frame=paragraphMovementFrame(bounds,pageWidth,pageHeight,crop);
 return {...bounds,x:Math.max(frame.x,Math.min(x,frame.x+frame.width-bounds.width)),y:Math.max(frame.y,Math.min(y,frame.y+frame.height-bounds.height))};
}
/** Preview in source axes so text bounds and selection targets remain aligned. */
export function renderParagraphPage(adapter:FolioAdapter,sourceId:string,pageIndex:number,width:number,height:number,overlays:Overlay[],pixelWidth=1600):Promise<string> {
 if(!overlays.length)return adapter.renderPage(sourceId,pageIndex,pixelWidth);
 if(!adapter.renderPagePlan)return Promise.reject(new Error("Annotated paragraph previews are unavailable in this adapter."));
 return adapter.renderPagePlan({id:"paragraph-preview",sourceId,pageIndex,width,height,rotation:0,overlays},pixelWidth);
}
