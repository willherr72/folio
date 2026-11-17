import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {PageView,clearRenderCache} from '../src/components/PageView';
import {createDemoAdapter} from '../src/editor/adapter';
import type {PageLink,PagePlan} from '../src/editor/types';

const owner:PagePlan={id:'link-page',sourceId:'link-view-source',pageIndex:0,width:600,height:800,rotation:0,overlays:[]};
const link:PageLink={annotationIndex:0,regions:[[{x:70,y:50},{x:320,y:50},{x:320,y:90},{x:70,y:90}]],target:{pageIndex:1,point:{x:72,y:72}}};
const rect=(left=0,top=0,width=600,height=800):DOMRect=>({left,top,width,height,right:left+width,bottom:top+height,x:left,y:top,toJSON(){}});
let bounds:DOMRect;
class TestPointerEvent extends MouseEvent {
 readonly pointerId:number;readonly pointerType:string;readonly isPrimary:boolean;
 constructor(type:string,options:PointerEventInit={}){super(type,options);this.pointerId=options.pointerId??1;this.pointerType=options.pointerType??'mouse';this.isPrimary=options.isPrimary??true;}
}
beforeEach(()=>{
 bounds=rect();vi.stubGlobal('PointerEvent',TestPointerEvent);
 vi.spyOn(SVGElement.prototype,'getBoundingClientRect').mockImplementation(()=>bounds);
 Object.defineProperty(SVGElement.prototype,'setPointerCapture',{configurable:true,value:vi.fn()});
 Object.defineProperty(SVGElement.prototype,'releasePointerCapture',{configurable:true,value:vi.fn()});
 vi.spyOn(document,'getSelection').mockReturnValue({isCollapsed:true}as Selection);
});
afterEach(()=>{cleanup();clearRenderCache(['link-view-source']);vi.unstubAllGlobals();vi.restoreAllMocks();Reflect.deleteProperty(SVGElement.prototype,'setPointerCapture');Reflect.deleteProperty(SVGElement.prototype,'releasePointerCapture');});
function props(){
 const provider={...createDemoAdapter(),renderPage:vi.fn().mockResolvedValue('data:image/png;base64,'),getPageText:vi.fn().mockResolvedValue({characters:[]}),listPageLinks:vi.fn().mockResolvedValue({links:[link],unsupportedCount:0,hiddenCount:0})};
 return{adapter:provider,page:owner,pageNumber:1,zoom:100,tool:'select'as const,selectedOverlayId:null,pendingSignature:null,onSelectOverlay:vi.fn(),onAddText:vi.fn(),onPlaceSignature:vi.fn(),onMoveOverlay:vi.fn(),onFollowPageLink:vi.fn(),linkDestinationPageNumber:()=>2};
}
function click(target:Element,x=100,y=70,extra:Record<string,unknown>={}){
 fireEvent.pointerDown(target,{button:0,buttons:1,clientX:x,clientY:y,...extra});fireEvent.pointerUp(target,{button:0,clientX:x,clientY:y,...extra});fireEvent.click(target,{button:0,detail:1,clientX:x,clientY:y,...extra});
}
it('follows a plain reading click and keyboard activation exactly once, using source geometry',async()=>{
 const p=props(),view=render(<PageView {...p}/>);const target=await screen.findByRole('link',{name:'Go to page 2'});const svg=view.container.querySelector('.page-canvas')!;
 click(svg);expect(p.onFollowPageLink).toHaveBeenCalledTimes(1);expect(p.onFollowPageLink).toHaveBeenLastCalledWith(expect.objectContaining({id:owner.id,sourceId:owner.sourceId,pageIndex:0}),link);
 fireEvent.keyDown(target,{key:'Enter'});expect(p.onFollowPageLink).toHaveBeenCalledTimes(2);
 fireEvent.click(svg,{detail:0,clientX:100,clientY:70});expect(p.onFollowPageLink).toHaveBeenCalledTimes(2);
});
it('preserves selection drags even when they end collapsed, and preserves noncollapsed selection',async()=>{
 const p=props(),view=render(<PageView {...p}/>);await screen.findByRole('link');const svg=view.container.querySelector('.page-canvas')!;
 fireEvent.pointerDown(svg,{button:0,buttons:1,clientX:100,clientY:70});fireEvent.pointerMove(svg,{buttons:1,clientX:200,clientY:70});fireEvent.pointerUp(svg,{button:0,clientX:100,clientY:70});fireEvent.click(svg,{detail:1,clientX:100,clientY:70});expect(p.onFollowPageLink).not.toHaveBeenCalled();
 vi.mocked(document.getSelection).mockReturnValue({isCollapsed:false}as Selection);click(svg);expect(p.onFollowPageLink).not.toHaveBeenCalled();
});
it('does not follow modifiers, secondary buttons, cancelled gestures or a scrolled frame',async()=>{
 const p=props(),view=render(<PageView {...p}/>);await screen.findByRole('link');const svg=view.container.querySelector('.page-canvas')!;
 for(const key of ['ctrlKey','metaKey','shiftKey','altKey'])click(svg,100,70,{[key]:true});click(svg,100,70,{button:2});
 fireEvent.pointerDown(svg,{button:0,clientX:100,clientY:70});fireEvent.pointerCancel(svg);fireEvent.pointerUp(svg,{button:0,clientX:100,clientY:70});fireEvent.click(svg,{detail:1,clientX:100,clientY:70});
 fireEvent.pointerDown(svg,{button:0,clientX:100,clientY:70});bounds=rect(0,-5);fireEvent.pointerUp(svg,{button:0,clientX:100,clientY:70});fireEvent.click(svg,{detail:1,clientX:100,clientY:70});
 expect(p.onFollowPageLink).not.toHaveBeenCalled();bounds=rect();click(svg);expect(p.onFollowPageLink).toHaveBeenCalledTimes(1);
});
it('leaves overlay selection to its existing handler',async()=>{
 const p=props(),page={...owner,overlays:[{type:'text'as const,id:'note',x:80,y:50,text:'Added note',fontSize:12,color:'#000000'}]};render(<PageView {...p} page={page}/>);await screen.findByRole('link');
 click(screen.getByRole('button',{name:'Text: Added note'}));expect(p.onSelectOverlay).toHaveBeenCalledWith('note');expect(p.onFollowPageLink).not.toHaveBeenCalled();
});
it('keeps coordinate-owned highlighted links selected without pointer navigation or hover',async()=>{
 const p=props(),page:PagePlan={...owner,overlays:[{type:'highlight',id:'highlight-link',rects:[{x:80,y:50,width:160,height:40}],color:'#ffff00'}]};
 const view=render(<PageView {...p} page={page}/>);const keyboard=await screen.findByRole('link');const svg=view.container.querySelector('.page-canvas')!;
 fireEvent.pointerMove(svg,{clientX:100,clientY:70});
 click(svg);expect(p.onSelectOverlay).toHaveBeenCalledWith('highlight-link');expect(p.onFollowPageLink).not.toHaveBeenCalled();
 expect((svg as SVGElement).style.cursor).not.toBe('pointer');
 // Explicit keyboard link activation remains available over highlighted text.
 fireEvent.keyDown(keyboard,{key:'Enter'});expect(p.onFollowPageLink).toHaveBeenCalledTimes(1);
});
it('keeps composited highlighted links owned by the existing overlay handler',async()=>{
 const p=props(),page:PagePlan={...owner,rotation:90,overlays:[{type:'highlight',id:'highlight-link',rects:[{x:80,y:50,width:160,height:40}],color:'#ffff00'}]};
 const adapter={...p.adapter,kind:'native'as const,renderPagePlan:vi.fn().mockResolvedValue('data:image/png;base64,')};
 render(<PageView {...p} adapter={adapter} page={page}/>);await screen.findByRole('link');
 click(screen.getByRole('button',{name:'Highlight'}));expect(p.onSelectOverlay).toHaveBeenCalledWith('highlight-link');expect(p.onFollowPageLink).not.toHaveBeenCalled();
});
it('does not inspect or expose links during tools, editor sessions, modal blocking or dirty forms',async()=>{
 const p=props(),view=render(<PageView {...p}/>);await screen.findByRole('link');expect(p.adapter.listPageLinks).toHaveBeenCalledTimes(1);
 for(const extra of [{interactionDisabled:true},{formDirty:true},{paragraphEditingActive:true},{imageEditingActive:true},{tool:'edit'as const},{tool:'highlight'as const}]){
  view.rerender(<PageView {...p} {...extra}/>);await waitFor(()=>expect(screen.queryByRole('link')).not.toBeInTheDocument());
 }
 expect(p.adapter.listPageLinks).toHaveBeenCalledTimes(1);view.rerender(<PageView {...p}/>);await screen.findByRole('link');expect(p.adapter.listPageLinks).toHaveBeenCalledTimes(2);
});
it('maps cropped and rotated pointer coordinates back to physical source points',async()=>{
 const p=props(),page={...owner,rotation:90 as const,crop:{x:80,y:50,width:200,height:100}};bounds=rect(0,0,100,200);
 const view=render(<PageView {...p} page={page}/>);await screen.findByRole('link');const svg=view.container.querySelector('.page-canvas')!;
 click(svg,80,20);expect(p.onFollowPageLink).toHaveBeenCalledTimes(1);click(svg,10,170);expect(p.onFollowPageLink).toHaveBeenCalledTimes(1);
});
it('allows internal navigation while source copying and editing are denied',async()=>{
 const p=props(),page={...owner,protection:{documentId:'protected-links',owner:false,revision:4,permissions:{print:false,printHighQuality:false,copyContent:false,editContent:false,annotate:false,fillForms:false,assemble:false}}};
 const view=render(<PageView {...p} page={page}/>);await screen.findByRole('link');click(view.container.querySelector('.page-canvas')!);expect(p.onFollowPageLink).toHaveBeenCalledTimes(1);expect(p.adapter.getPageText).not.toHaveBeenCalled();
});
