import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {App} from '../src/App';
import {nativeAdapter} from '../src/editor/adapter';
import {pdfSaveApi,type PdfSaveProgress} from '../src/editor/pdf-save';
import {clearRenderCache} from '../src/components/PageView';
const recovery=vi.hoisted(()=>({checkpoint:vi.fn()}));
vi.mock('../src/editor/useWorkspaceRecovery',()=>({useWorkspaceRecovery:()=>({ready:true,checkpoint:recovery.checkpoint})}));
vi.mock('@tauri-apps/api/window',()=>({getCurrentWindow:()=>({onCloseRequested:async()=>()=>{}})}));
vi.mock('../src/components/DocumentViewport',()=>({DocumentViewport:()=>null}));
let resolve:(path:string|null)=>void,report:(value:PdfSaveProgress)=>void;
beforeEach(()=>{
 recovery.checkpoint.mockReset().mockResolvedValue(undefined);
 localStorage.clear();Object.defineProperty(window,'__TAURI_INTERNALS__',{value:{invoke:vi.fn().mockResolvedValue(0),transformCallback:()=>0},configurable:true});
 vi.spyOn(nativeAdapter,'openPdf').mockResolvedValue({id:'save-source',name:'Save.pdf',pages:[{width:300,height:400}]});
 vi.spyOn(nativeAdapter,'renderPage').mockResolvedValue('data:image/png;base64,AA');vi.spyOn(nativeAdapter,'closeDocument').mockResolvedValue();vi.spyOn(nativeAdapter,'exportPdf').mockResolvedValue('unused.pdf');
 vi.spyOn(pdfSaveApi,'register').mockResolvedValue('job');vi.spyOn(pdfSaveApi,'cancel').mockResolvedValue(true);
 vi.spyOn(pdfSaveApi,'start').mockImplementation((_id,_request,progress)=>{report=progress;return new Promise(done=>{resolve=done;});});
});
afterEach(()=>{cleanup();clearRenderCache(['save-source']);vi.restoreAllMocks();delete(window as any).__TAURI_INTERNALS__;});
async function open(){const view=render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole('button',{name:'Open a PDF'}));await screen.findByRole('tab',{name:'Save.pdf'});fireEvent.click(screen.getByRole('button',{name:'Rotate'}));return view;}
async function save(){fireEvent.keyDown(window,{key:'s',ctrlKey:true});await waitFor(()=>expect(pdfSaveApi.start).toHaveBeenCalledOnce());}
it('reports real page progress and marks editable work saved only after success',async()=>{
 await open();await save();expect(screen.getByRole('dialog',{name:'Saving PDF'})).toBeInTheDocument();expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();
 act(()=>report({jobId:'job',stage:'copying',completed:0,total:1}));expect(screen.getByRole('progressbar')).toHaveAttribute('value','0');expect(screen.getByText(/Copying pages: 0 of 1/)).toBeInTheDocument();
 fireEvent.keyDown(window,{key:'s',ctrlKey:true});expect(pdfSaveApi.start).toHaveBeenCalledOnce();
 await act(async()=>resolve('C:/Edited.pdf'));await screen.findByText('Saved a copy to C:/Edited.pdf');expect(screen.queryByRole('dialog')).toBeNull();expect(screen.queryByLabelText('Unsaved changes')).toBeNull();expect(nativeAdapter.exportPdf).not.toHaveBeenCalled();
});
it.each(['query','Match case checkbox'])('saves an editable copy while Find has focus on the %s',async control=>{
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Find'}));
 const query=screen.getByRole('searchbox',{name:'Find in document'});
 fireEvent.change(query,{target:{value:'keep this query'}});
 // The Find checkbox is focusable independently of the availability of results.
 const target=control==='query'?query:screen.getByRole('checkbox',{name:'Match case'});
 target.focus();
 fireEvent.keyDown(target,{key:'s',ctrlKey:true,isComposing:true});
 fireEvent.keyDown(target,{key:'s',ctrlKey:true,altKey:true});
 fireEvent.keyDown(target,{key:'s',ctrlKey:true,repeat:true});
 expect(pdfSaveApi.start).not.toHaveBeenCalled();
 expect(fireEvent.keyDown(target,{key:'s',ctrlKey:true})).toBe(false);
 await waitFor(()=>expect(pdfSaveApi.start).toHaveBeenCalledOnce());
 expect(vi.mocked(pdfSaveApi.start).mock.calls[0][1]).toMatchObject({documentName:'Save.pdf',pages:[{rotation:90}]});
 expect(vi.mocked(pdfSaveApi.start).mock.calls[0][1].flatten).toBeFalsy();
 await act(async()=>resolve(null));
 await screen.findByText('Save cancelled.');
 expect(query).toHaveValue('keep this query');
 expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();
});
it('keeps the dialog open while cancellation settles and preserves dirty work',async()=>{
 await open();await save();fireEvent.keyDown(screen.getByRole('dialog'),{key:'Escape'});await screen.findByText(/Cancelling…/);expect(screen.getByRole('button',{name:'Cancel save'})).toBeDisabled();
 expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();await act(async()=>resolve(null));await screen.findByText('Save cancelled.');expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();expect(screen.getByRole('button',{name:'Undo'})).toBeEnabled();
});
it('allows cancellation retry after an IPC error and accepts a late successful save',async()=>{
 vi.mocked(pdfSaveApi.cancel).mockRejectedValueOnce(Error('Connection interrupted')).mockResolvedValue(false);
 await open();await save();fireEvent.click(screen.getByRole('button',{name:'Cancel save'}));await screen.findByText(/Could not request cancellation/);expect(screen.getByRole('button',{name:'Cancel save'})).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'Cancel save'}));await screen.findByText(/Finishing save/);expect(screen.getByRole('button',{name:'Cancel save'})).toBeDisabled();
 await act(async()=>resolve('C:/Late.pdf'));await screen.findByText('Saved a copy to C:/Late.pdf');expect(screen.queryByLabelText('Unsaved changes')).toBeNull();
});
it('retains editable dirty state after flattening',async()=>{
 await open();fireEvent.click(screen.getByRole('button',{name:'Save options'}));fireEvent.click(screen.getByRole('menuitem',{name:'Flatten text, images, and ink'}));await waitFor(()=>expect(pdfSaveApi.start).toHaveBeenCalledOnce());
 expect(vi.mocked(pdfSaveApi.start).mock.calls[0][1]).toMatchObject({flatten:true,documentName:'Save.pdf',pages:[{rotation:90}]});await act(async()=>resolve('C:/Flat.pdf'));await screen.findByText(/Exported flattened text, images, and ink/);expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();
});
it('requests cancellation on unmount and ignores subsequent progress',async()=>{
 const view=await open();await save();view.unmount();await waitFor(()=>expect(pdfSaveApi.cancel).toHaveBeenCalledWith('job'));act(()=>report({jobId:'job',stage:'writing',completed:0,total:1}));await act(async()=>resolve(null));expect(screen.queryByRole('dialog')).toBeNull();
});
it('saves and closes a dirty inactive tab using that tab’s edited pages',async()=>{
 vi.mocked(nativeAdapter.openPdf).mockResolvedValueOnce({id:'save-source',name:'Save.pdf',pages:[{width:300,height:400}]})
  .mockResolvedValueOnce({id:'other-source',name:'Other.pdf',pages:[{width:500,height:700}]});
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Open'}));
 const other=await screen.findByRole('tab',{name:'Other.pdf'});
 expect(other).toHaveAttribute('aria-selected','true');
 fireEvent.click(screen.getByRole('button',{name:'Close Save.pdf'}));
 fireEvent.click(await screen.findByRole('button',{name:'Save a copy and close'}));
 await waitFor(()=>expect(pdfSaveApi.start).toHaveBeenCalledOnce());
 expect(pdfSaveApi.start).toHaveBeenCalledWith('job',expect.objectContaining({pages:[expect.objectContaining({sourceId:'save-source',rotation:90})]}),expect.any(Function));
 expect(screen.getByRole('dialog',{name:'Saving PDF'})).toBeVisible();
 expect(nativeAdapter.closeDocument).not.toHaveBeenCalled();
 await act(async()=>resolve('C:/Saved-from-tab.pdf'));
 expect(await screen.findByText('Saved a copy to C:/Saved-from-tab.pdf')).toBeVisible();
 expect(screen.queryByRole('tab',{name:'Save.pdf'})).toBeNull();
 expect(other).toHaveAttribute('aria-selected','true');
 await waitFor(()=>expect(vi.mocked(nativeAdapter.closeDocument).mock.calls).toEqual([['save-source']]));
});

it('keeps the tab dirty if save and close fails or is cancelled',async()=>{
 vi.mocked(pdfSaveApi.start).mockRejectedValueOnce(Error('Destination is locked'));
 await open();
 async function choose(){
  fireEvent.click(screen.getByRole('button',{name:'Close Save.pdf'}));
  fireEvent.click(await screen.findByRole('button',{name:'Save a copy and close'}));
 }
 await choose();
 expect(await screen.findByText(/Couldn’t export: Destination is locked/)).toBeVisible();
 expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();
 await choose();
 await waitFor(()=>expect(pdfSaveApi.start).toHaveBeenCalledTimes(2));
 await act(async()=>resolve(null));
 expect(await screen.findByText('Save cancelled.')).toBeVisible();
 expect(screen.getByRole('tab',{name:'Save.pdf'})).toBeInTheDocument();
 expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Undo'})).toBeEnabled();
 expect(nativeAdapter.closeDocument).not.toHaveBeenCalled();
});

it('keeps the saved tab open if the closing checkpoint fails',async()=>{
 await open();
 recovery.checkpoint.mockRejectedValueOnce(Error('Recovery storage is unavailable'));
 fireEvent.click(screen.getByRole('button',{name:'Close Save.pdf'}));
 fireEvent.click(await screen.findByRole('button',{name:'Save a copy and close'}));
 await waitFor(()=>expect(pdfSaveApi.start).toHaveBeenCalledOnce());
 await act(async()=>resolve('C:/Saved-before-close.pdf'));
 expect(await screen.findByText(/Couldn’t close document: Recovery storage is unavailable/)).toBeVisible();
 expect(screen.getByRole('tab',{name:'Save.pdf'})).toBeInTheDocument();
 expect(screen.queryByLabelText('Unsaved changes')).toBeNull();
 expect(nativeAdapter.closeDocument).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Close Save.pdf'}));
 await waitFor(()=>expect(screen.queryByRole('tab',{name:'Save.pdf'})).toBeNull());
 expect(pdfSaveApi.start).toHaveBeenCalledOnce();
});

it('reports a failed save without clearing dirty work and allows a retry',async()=>{
 vi.mocked(pdfSaveApi.start).mockRejectedValueOnce(Error('Destination is locked'));
 await open();fireEvent.keyDown(window,{key:'s',ctrlKey:true});await screen.findByText(/Couldn’t export: Destination is locked/);expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Retry saving copy'}));await waitFor(()=>expect(pdfSaveApi.start).toHaveBeenCalledTimes(2));await act(async()=>resolve('C:/Retry.pdf'));await screen.findByText('Saved a copy to C:/Retry.pdf');expect(screen.queryByLabelText('Unsaved changes')).toBeNull();
});

it('retries a flattened export with the same format and keeps the editable document dirty',async()=>{
 vi.mocked(pdfSaveApi.start).mockRejectedValueOnce(Error('Destination is locked'));
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Save options'}));
 fireEvent.click(screen.getByRole('menuitem',{name:'Flatten text, images, and ink'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Destination is locked');
 const retry=screen.getByRole('button',{name:'Retry flattened export'});
 expect(screen.queryByRole('button',{name:'Retry saving copy'})).not.toBeInTheDocument();
 fireEvent.click(retry);
 await waitFor(()=>expect(pdfSaveApi.start).toHaveBeenCalledTimes(2));
 const calls=vi.mocked(pdfSaveApi.start).mock.calls;
 expect(calls[0][1]).toMatchObject({flatten:true});
 expect(calls[1][1]).toEqual(calls[0][1]);
 await act(async()=>resolve('C:/Flat retry.pdf'));
 await screen.findByText(/Exported flattened text, images, and ink/);
 expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Retry flattened export'})).not.toBeInTheDocument();
});

it('drops the previous save retry as soon as the document revision changes',async()=>{
 vi.mocked(pdfSaveApi.start).mockRejectedValueOnce(Error('Destination is locked'));
 await open();
 await save();
 expect(await screen.findByRole('button',{name:'Retry saving copy'})).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'Undo'}));
 expect(screen.queryByRole('button',{name:'Retry saving copy'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Redo'}));
 expect(screen.queryByRole('button',{name:'Retry saving copy'})).not.toBeInTheDocument();
 expect(pdfSaveApi.start).toHaveBeenCalledOnce();
});
