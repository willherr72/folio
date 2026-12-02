import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {App} from '../src/App';
import {nativeAdapter} from '../src/editor/adapter';
import {clearRenderCache} from '../src/components/PageView';
import type {PageLinks} from '../src/editor/types';
const reply:PageLinks={links:[{annotationIndex:0,regions:[[{x:70,y:350},{x:320,y:350},{x:320,y:390},{x:70,y:390}]],target:{pageIndex:1,point:{x:72,y:650}}}],unsupportedCount:0,hiddenCount:0};
const empty:PageLinks={links:[],unsupportedCount:0,hiddenCount:0};
function rect(left:number,top:number,width:number,height:number):DOMRect{return{left,top,width,height,right:left+width,bottom:top+height,x:left,y:top,toJSON(){}};}
const originalByteRenderer = nativeAdapter.renderPageBytes;
beforeEach(()=>{
 // This suite supplies its own page image URLs.
 nativeAdapter.renderPageBytes = undefined;
 localStorage.clear();vi.spyOn(nativeAdapter,'openPdf').mockResolvedValue({id:'links-app-source',name:'Internal links.pdf',pages:Array.from({length:3},()=>({width:600,height:1000}))});
 vi.spyOn(nativeAdapter,'renderPage').mockResolvedValue('data:image/png;base64,');vi.spyOn(nativeAdapter,'closeDocument').mockResolvedValue();
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'getPageText').mockResolvedValue({characters:[]});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'listPageLinks').mockImplementation(async(source,index)=>source==='links-app-source'&&index===0?reply:empty);
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
  if(this.classList.contains('document-viewport'))return rect(0,0,500,400);
  if(this.classList.contains('document-page')){const host=this.closest('.document-viewport')!;let top=38;for(const slot of host.querySelectorAll<HTMLElement>('.document-page')){if(slot===this)break;top+=parseFloat(slot.style.height)+24;}return rect(42-host.scrollLeft,top-host.scrollTop,parseFloat(this.style.width),parseFloat(this.style.height));}
  return rect(0,0,0,0);
 });
});
afterEach(()=>{cleanup();clearRenderCache(['links-app-source','links-app-other']);vi.restoreAllMocks();nativeAdapter.renderPageBytes = originalByteRenderer;});
async function open(){render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole('button',{name:'Open a PDF'}));await screen.findByRole('tab',{name:'Internal links.pdf'});}
it('follows a source link with reading Back/Forward and retains clean edit history',async()=>{
 await open();const host=screen.getByRole('main',{name:'Document'});host.scrollTop=280;fireEvent.scroll(host);
 fireEvent.keyDown(await screen.findByRole('link',{name:'Go to page 2'}),{key:'Enter'});
 expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();expect(screen.getByRole('button',{name:'Back to previous view'})).toBeEnabled();expect(document.activeElement).toBe(screen.getByLabelText('Page 2 container'));
 expect(screen.getByRole('button',{name:'Undo'})).toBeDisabled();expect(screen.queryByLabelText('Unsaved changes')).not.toBeInTheDocument();
 fireEvent.keyDown(window,{key:'ArrowLeft',altKey:true});expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();expect(host.scrollTop).toBeCloseTo(280);expect(document.activeElement).toBe(screen.getByLabelText('Page 1 container'));
 fireEvent.click(screen.getByRole('button',{name:'Forward to next view'}));expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();expect(screen.getByRole('button',{name:'Undo'})).toBeDisabled();expect(screen.queryByLabelText('Unsaved changes')).not.toBeInTheDocument();
});
it('does not navigate another tab when an old page inspection finishes late',async()=>{
 let resolve!:(value:PageLinks)=>void;const pending=new Promise<PageLinks>(r=>resolve=r);vi.mocked(nativeAdapter.listPageLinks!).mockImplementation(async(source,index)=>source==='links-app-source'&&index===0?pending:empty);
 await open();await waitFor(()=>expect(nativeAdapter.listPageLinks).toHaveBeenCalledWith('links-app-source',0));
 vi.mocked(nativeAdapter.openPdf).mockResolvedValue({id:'links-app-other',name:'Other.pdf',pages:[{width:600,height:1000}]});fireEvent.click(screen.getByRole('button',{name:'Open'}));await screen.findByRole('tab',{name:'Other.pdf'});
 await act(async()=>resolve(reply));expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();expect(screen.queryByRole('link')).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'Back to previous view'})).toBeDisabled();
 fireEvent.click(screen.getByRole('tab',{name:'Internal links.pdf'}));fireEvent.keyDown(await screen.findByRole('link',{name:'Go to page 2'}),{key:'Enter'});expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('tab',{name:'Other.pdf'}));expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();expect(screen.getByRole('button',{name:'Back to previous view'})).toBeDisabled();
});
