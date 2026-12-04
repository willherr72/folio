import {previewPng as png} from './fixtures/content-removal-preview-png';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {TextRemovalDialog} from '../src/components/TextRemovalDialog';
import {captureTextRemoval} from '../src/editor/text-removal-workflow';
import {createSession} from '../src/editor/workspace';
import {createDemoAdapter} from '../src/editor/adapter';
const size={width:500,height:300},rect={x:20,y:40,width:60,height:20};
let urls=0;
beforeEach(()=>{urls=0;vi.stubGlobal('URL',class extends URL {static createObjectURL=vi.fn(()=>`blob:content-preview-${++urls}`);static revokeObjectURL=vi.fn();});});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
function fixture(pageCount=2){
 const pages=Array.from({length:pageCount},()=>({...size}));
 const adapter=createDemoAdapter(),candidate={id:'candidate',name:'Removed.pdf',pages,bookmarks:[]};
 Object.assign(adapter,{beginTextRemovalSession:vi.fn().mockResolvedValue('session'),prepareTextRemovalSource:vi.fn().mockResolvedValue({document:{...candidate,id:'working'},omittedMetadata:[]}),
  previewSourceTextRemoval:vi.fn(),textRemovalPreviewBounds:vi.fn(),previewSourceContentRemoval:vi.fn().mockResolvedValue({previewId:'preview',sourceId:'working',candidate,removedCharacters:0,removedPaths:1,affectedImages:1,expiresInSeconds:900,omittedMetadata:[],
   pages:[{pageIndex:0,...size,removedCharacters:0,removedPaths:1,affectedImages:0,removedImagePixels:0,extent:rect,extendsBeyondMarks:true},{pageIndex:1,...size,removedCharacters:0,removedPaths:0,affectedImages:1,removedImagePixels:256,extent:rect,extendsBeyondMarks:true}]}),
  renderContentRemoval:vi.fn().mockImplementation(async(_session,sourceId,previewId,pageIndex)=>({sourceId,previewId,candidateId:previewId?'candidate':null,pageIndex,pageWidth:500,pageHeight:300,width:900,height:540,sourcePng:png,candidatePng:previewId?png:null,disclosurePng:previewId?png:null})),
  applyTextRemovalPreview:vi.fn().mockResolvedValue(candidate),discardTextRemovalPreview:vi.fn().mockResolvedValue(undefined),releaseTextRemovalSession:vi.fn().mockResolvedValue(undefined),closeDocument:vi.fn(),renderPage:vi.fn().mockResolvedValue('data:image/png;base64,AA')});
 const tab=createSession({id:'original',name:'Original.pdf',pages},adapter,100);
 return {adapter:adapter as any,props:{request:captureTextRemoval(tab,'content'),isCurrent:()=>true,isBorrowed:(id:string)=>id==='original',onApply:vi.fn(()=>true),onCancel:vi.fn()}};
}
async function loadPage(after=false){
 if(after)await screen.findByAltText('Page after content removal');
 fireEvent.load(await screen.findByAltText('Current edited page'));
 if(after){fireEvent.load(await screen.findByAltText('Page after content removal'));fireEvent.load(await screen.findByAltText('Removal bounds and rendering influence'));}
}
async function prepare(){
 await loadPage();fireEvent.click(screen.getByRole('button',{name:'Add selection'}));
 fireEvent.click(screen.getByRole('button',{name:'Next page'}));await loadPage();fireEvent.click(screen.getByRole('button',{name:'Add selection'}));
 fireEvent.click(screen.getByRole('button',{name:'Preview removal'}));await loadPage(true);
}
it('explains a verified subsampled JPEG refusal and keeps Apply disabled',async()=>{
 const {adapter,props}=fixture(1);
 adapter.previewSourceContentRemoval.mockRejectedValue('content-removal-subsampled-jpeg');
 render(<TextRemovalDialog {...props}/>);
 await loadPage();
 fireEvent.click(screen.getByRole('button',{name:'Add selection'}));
 fireEvent.click(screen.getByRole('button',{name:'Preview removal'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('This JPEG shares color samples across neighboring pixels. Folio cannot verify removal from the selected area. No changes were applied.');
 expect(screen.getByRole('button',{name:'Apply removal'})).toBeDisabled();
 expect(screen.queryByAltText('Page after content removal')).toBeNull();
 expect(adapter.applyTextRemovalPreview).not.toHaveBeenCalled();
});
it('discloses whole-content expansion and waits for all affected pages to load',async()=>{
 const {adapter,props}=fixture();render(<TextRemovalDialog {...props}/>);
 expect(screen.getByRole('dialog')).toHaveAccessibleName('Remove content');await prepare();
 expect(screen.getByRole('button',{name:'Apply removal'})).toBeDisabled();
 expect(screen.getByText(/1 graphic.*1 image/i)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('checkbox',{name:/beyond/i}));
 fireEvent.click(screen.getByRole('button',{name:'Previous page'}));
 // A new page response must replace the old images before its load events count.
 await waitFor(()=>expect(adapter.renderContentRemoval).toHaveBeenLastCalledWith('session','working','preview',0,900));
 await waitFor(()=>expect(screen.getByAltText('Current edited page').getAttribute('src')).toMatch(/^blob:/));await loadPage(true);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Apply removal'})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Apply removal'}));await waitFor(()=>expect(props.onApply).toHaveBeenCalledTimes(1));
 expect(adapter.previewSourceTextRemoval).not.toHaveBeenCalled();expect(adapter.renderPage).not.toHaveBeenCalled();
});
it('opens on an affected page and advances only to a page that still needs review',async()=>{
 const {adapter,props}=fixture(3);render(<TextRemovalDialog {...props}/>);
 await loadPage();fireEvent.click(screen.getByRole('button',{name:'Add selection'}));
 const nextPage=screen.getByRole('button',{name:'Next page'});
 fireEvent.click(nextPage);await loadPage();fireEvent.click(screen.getByRole('button',{name:'Add selection'}));
 fireEvent.click(nextPage);await loadPage();
 expect(screen.getByRole('spinbutton',{name:'Removal page'})).toHaveValue(3);
 fireEvent.click(screen.getByRole('button',{name:'Preview removal'}));
 await waitFor(()=>expect(screen.getByRole('spinbutton',{name:'Removal page'})).toHaveValue(1));
 expect(adapter.renderContentRemoval).not.toHaveBeenCalledWith('session','working','preview',2,900);
 const comparison=screen.getByRole('group',{name:'Removal page comparison'});
 expect(comparison).toHaveFocus();
 await loadPage(true);
 expect(await screen.findByRole('button',{name:'Page 1 · Reviewed'})).toBeVisible();
 expect(screen.getByText('1 of 2 affected pages reviewed')).toBeVisible();
 fireEvent.click(screen.getByRole('checkbox',{name:/beyond/i}));
 const nextReview=screen.getByRole('button',{name:'Review next page'});
 fireEvent.click(nextReview);
 expect(comparison).toHaveFocus();
 expect(screen.getByRole('spinbutton',{name:'Removal page'})).toHaveValue(2);
 expect(nextReview).toBeDisabled();
 expect(screen.getByRole('button',{name:'Apply removal'})).toBeDisabled();
 await loadPage(true);
 expect(await screen.findByRole('button',{name:'Page 2 · Reviewed'})).toBeVisible();
 expect(screen.getByText('2 of 2 affected pages reviewed')).toBeVisible();
 expect(screen.getByRole('button',{name:'Apply removal'})).toBeEnabled();
 expect(adapter.applyTextRemovalPreview).not.toHaveBeenCalled();
});
it('adjusts the original selection on its owning page and requires another preview',async()=>{
 const {adapter,props}=fixture();render(<TextRemovalDialog {...props}/>);await prepare();
 const apply=screen.getByRole('button',{name:'Apply removal'});
 const preview=screen.getByRole('button',{name:'Preview removal'});
 fireEvent.click(screen.getByRole('checkbox',{name:/beyond/i}));
 const left=screen.getByRole('spinbutton',{name:'Left (pt)'});
 fireEvent.change(left,{target:{value:'90'}});
 const editFirst=screen.getByRole('button',{name:'Edit selection 1'});
 fireEvent.click(editFirst);
 expect(screen.getByRole('spinbutton',{name:'Removal page'})).toHaveValue(1);
 await waitFor(()=>expect(adapter.renderContentRemoval).toHaveBeenLastCalledWith('session','working','preview',0,900));
 await loadPage(true);
 await waitFor(()=>expect(left).toHaveFocus());
 expect(left).toHaveValue(20);
 fireEvent.change(left,{target:{value:'45'}});
 expect(preview).toBeDisabled();expect(apply).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Next page'}));
 expect(screen.getByRole('button',{name:'Update selection'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Return to page 1'}));
 await loadPage(true);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Update selection'})).toBeEnabled());
 expect(left).toHaveValue(45);
 fireEvent.click(screen.getByRole('button',{name:'Cancel adjustment'}));
 await waitFor(()=>expect(apply).toBeEnabled());
 expect(left).toHaveValue(90);
 expect(editFirst).toHaveFocus();
 expect(adapter.discardTextRemovalPreview).not.toHaveBeenCalled();

 fireEvent.click(editFirst);
 expect(left).toHaveValue(20);
 fireEvent.change(left,{target:{value:'470'}});
 const update=screen.getByRole('button',{name:'Update selection'});
 expect(update).toBeDisabled();
 fireEvent.change(left,{target:{value:'45'}});
 fireEvent.click(update);
 await waitFor(()=>expect(adapter.discardTextRemovalPreview).toHaveBeenCalledWith('session','preview'));
 expect(left).toHaveValue(90);
 expect(apply).toBeDisabled();
 expect(screen.queryByRole('region',{name:'Removal summary'})).not.toBeInTheDocument();
 expect(screen.getByText('2 of 64 selections')).toBeVisible();

 adapter.previewSourceContentRemoval.mockRejectedValueOnce(new Error('Verify revised request'));
 await loadPage();
 fireEvent.click(preview);
 await waitFor(()=>expect(adapter.previewSourceContentRemoval).toHaveBeenCalledTimes(2));
 expect(adapter.previewSourceContentRemoval).toHaveBeenLastCalledWith('session','working',[
  {pageIndex:0,rect:{...rect,x:45}},{pageIndex:1,rect},
 ]);
 expect(apply).toBeDisabled();expect(adapter.applyTextRemovalPreview).not.toHaveBeenCalled();
});
it('keeps Apply disabled when a disclosure image fails and releases every owned URL on Cancel',async()=>{
 const {adapter,props}=fixture();const view=render(<TextRemovalDialog {...props}/>);await prepare();
 fireEvent.error(screen.getByAltText('Removal bounds and rendering influence'));
 expect(screen.getByRole('button',{name:'Apply removal'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Cancel'}));view.unmount();
 await waitFor(()=>expect(adapter.releaseTextRemovalSession).toHaveBeenCalledWith('session'));
 expect(adapter.applyTextRemovalPreview).not.toHaveBeenCalled();
 const created=vi.mocked(URL.createObjectURL).mock.results.map(r=>r.value);
 expect(new Set(vi.mocked(URL.revokeObjectURL).mock.calls.map(c=>c[0]))).toEqual(new Set(created));
});
it('retries all three comparison images without discarding the content removal preview',async()=>{
 const {adapter,props}=fixture();render(<TextRemovalDialog {...props}/>);await prepare();
 fireEvent.click(screen.getByRole('checkbox',{name:/beyond/i}));
 fireEvent.click(screen.getByRole('button',{name:'Previous page'}));await loadPage(true);
 const apply=screen.getByRole('button',{name:'Apply removal'});
 await waitFor(()=>expect(apply).toBeEnabled());
 const broken=screen.getByAltText('Removal bounds and rendering influence');
 fireEvent.error(broken);expect(apply).toBeDisabled();
 fireEvent.click(await screen.findByRole('button',{name:'Retry page comparison'}));
 const source=await screen.findByAltText('Current edited page'),candidate=await screen.findByAltText('Page after content removal');
 const disclosure=await screen.findByAltText('Removal bounds and rendering influence');
 expect(disclosure).not.toBe(broken);
 fireEvent.load(broken);fireEvent.load(source);fireEvent.load(candidate);expect(apply).toBeDisabled();
 fireEvent.load(disclosure);await waitFor(()=>expect(apply).toBeEnabled());
 expect(adapter.previewSourceContentRemoval).toHaveBeenCalledTimes(1);
 expect(adapter.discardTextRemovalPreview).not.toHaveBeenCalled();
 expect(screen.getByText('2 of 64 selections')).toBeInTheDocument();
});
it('restores the add fields on Escape and closes the dialog only on a second Escape',async()=>{
 const {props}=fixture();render(<TextRemovalDialog {...props}/>);await loadPage();
 fireEvent.click(screen.getByRole('button',{name:'Add selection'}));
 const left=screen.getByRole('spinbutton',{name:'Left (pt)'});
 fireEvent.change(left,{target:{value:'90'}});
 const edit=screen.getByRole('button',{name:'Edit selection 1'});
 fireEvent.click(edit);
 expect(left).toHaveValue(20);
 fireEvent.change(left,{target:{value:'45'}});
 fireEvent.keyDown(left,{key:'Escape'});
 expect(props.onCancel).not.toHaveBeenCalled();
 expect(left).toHaveValue(90);
 expect(edit).toHaveFocus();
 expect(screen.getByText('1 of 64 selections')).toBeVisible();
 fireEvent.keyDown(edit,{key:'Escape'});
 expect(props.onCancel).toHaveBeenCalledTimes(1);
});
it('keeps the reviewed preview and restores the add fields after an unchanged adjustment',async()=>{
 const {adapter,props}=fixture();render(<TextRemovalDialog {...props}/>);await prepare();
 fireEvent.click(screen.getByRole('checkbox',{name:/beyond/i}));
 fireEvent.click(screen.getByRole('button',{name:'Previous page'}));await loadPage(true);
 const apply=screen.getByRole('button',{name:'Apply removal'});
 await waitFor(()=>expect(apply).toBeEnabled());
 const left=screen.getByRole('spinbutton',{name:'Left (pt)'});
 fireEvent.change(left,{target:{value:'90'}});
 fireEvent.click(screen.getByRole('button',{name:'Edit selection 1'}));
 expect(apply).toBeDisabled();
 fireEvent.change(left,{target:{value:'20.0'}});
 fireEvent.click(screen.getByRole('button',{name:'Update selection'}));
 expect(left).toHaveValue(90);
 expect(apply).toBeEnabled();
 expect(screen.getByText('2 of 2 affected pages reviewed')).toBeVisible();
 expect(adapter.discardTextRemovalPreview).not.toHaveBeenCalled();
});
it('requires the newly returned image to load even when refreshed transport identifiers repeat',async()=>{
 const {props}=fixture();render(<TextRemovalDialog {...props}/>);await loadPage();
 const old=screen.getByAltText('Current edited page').getAttribute('src');
 expect(screen.getByRole('button',{name:'Add selection'})).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'Refresh working copy'}));
 await waitFor(()=>expect(screen.getByAltText('Current edited page').getAttribute('src')).not.toBe(old));
 expect(screen.getByRole('button',{name:'Add selection'})).toBeDisabled();
 await loadPage();expect(screen.getByRole('button',{name:'Add selection'})).toBeEnabled();
});
