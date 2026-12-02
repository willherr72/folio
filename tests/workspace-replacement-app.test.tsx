import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {App} from '../src/App';
import {nativeAdapter} from '../src/editor/adapter';
import {clearSearchTextCache} from '../src/editor/search';
import type {WorkspaceReplacementIntent,WorkspaceReplacementPlan,WorkspaceReplacementProgress} from '../src/editor/workspace-replacement-transport';
import type {PagePlan} from '../src/editor/types';
import {styledEditorFixture} from './fixtures/styled-editor-data';

vi.mock('../src/editor/useWorkspaceRecovery',()=>({useWorkspaceRecovery:()=>({ready:true,checkpoint:vi.fn().mockResolvedValue(undefined)})}));
vi.mock('@tauri-apps/api/window',()=>({getCurrentWindow:()=>({onCloseRequested:vi.fn().mockResolvedValue(()=>{})})}));
vi.mock('../src/components/DocumentViewport',()=>({DocumentViewport:(props:any)=>{
 const raster=props.canvasParagraph?.editedRaster;
 return <><output data-testid="plans">{JSON.stringify(props.pages)}</output><output data-testid="navigation">{JSON.stringify(props.navigationRequest)}</output>
  {raster&&<img data-testid="edited-paragraph-raster" src={raster.url} onLoad={raster.onImageLoad} onError={raster.onImageError}/>}
 </>;
}}));
const names=['beginWorkspaceReplacement','planWorkspaceReplacement','previewWorkspaceReplacement','applyWorkspaceReplacement','discardWorkspaceReplacementPreview','cancelWorkspaceReplacement','releaseWorkspaceReplacement'] as const;
const size={width:300,height:400};let pages:PagePlan[]=[];
let originals:Map<string,PropertyDescriptor|undefined>;
let result:any;
const api:Record<string,ReturnType<typeof vi.fn>>={};
beforeEach(()=>{
 localStorage.clear();Object.defineProperty(window,'__TAURI_INTERNALS__',{configurable:true,value:{invoke:vi.fn().mockResolvedValue(0),transformCallback:()=>0}});
 vi.spyOn(nativeAdapter,'openPdf').mockResolvedValueOnce({id:'replacement-source',name:'Original.pdf',pages:[size,size]}).mockResolvedValue({id:'other-source',name:'Other.pdf',pages:[size]});
 vi.spyOn(nativeAdapter,'renderPage').mockResolvedValue('data:image/png;base64,AA');vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'renderPagePlan').mockResolvedValue('data:image/png;base64,AA');
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'getPageText').mockResolvedValue({characters:Array.from('Alpha',(text,i)=>({text,x:30+i*6,y:40,width:6,height:12}))});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'searchPage').mockResolvedValue({matches:[[{x:30,y:40,width:30,height:12}]],hasText:true,truncated:false});vi.spyOn(nativeAdapter,'closeDocument').mockResolvedValue();
 originals=new Map(names.map(name=>[name,Object.getOwnPropertyDescriptor(nativeAdapter,name)]));
 api.beginWorkspaceReplacement=vi.fn(async(value:PagePlan[])=>{pages=structuredClone(value);return 'replacement-session';});
 api.planWorkspaceReplacement=vi.fn(async(_session:string,intent:any)=>({planId:'replacement-plan',query:intent.query,replacement:intent.replacement,options:intent.options,pages:pages.map(p=>({pageId:p.id,matches:[{matchIndex:0,overlayId:null,rects:[{x:30,y:40,width:30,height:12}],selected:true,blocker:null}]})),selectedCount:pages.length,blockedCount:0,affectedPageIds:pages.map(p=>p.id),batchBlocker:null,canApply:true}));
 api.previewWorkspaceReplacement=vi.fn(async()=>{
  let count=2;const seen=new Set<number>();const pageIndices=pages.map(p=>{if(seen.has(p.pageIndex))return count++;seen.add(p.pageIndex);return p.pageIndex;});
  result={sources:[{sourceId:'replacement-source',document:{id:'replacement-candidate',name:'Native title',pages:Array.from({length:count},()=>({...size}))},pageIndices}],overlays:[]};
  return {previewId:'replacement-preview',result,affectedPageIds:pages.map(p=>p.id),expiresInSeconds:900};
 });
 api.applyWorkspaceReplacement=vi.fn(async()=>structuredClone(result));api.cancelWorkspaceReplacement=vi.fn().mockResolvedValue(undefined);api.releaseWorkspaceReplacement=vi.fn().mockResolvedValue(undefined);
 api.discardWorkspaceReplacementPreview=vi.fn().mockResolvedValue(undefined);
 Object.assign(nativeAdapter,api);
});
afterEach(()=>{
 cleanup();for(const name of names){const original=originals.get(name);if(original)Object.defineProperty(nativeAdapter,name,original);else delete(nativeAdapter as unknown as Record<string,unknown>)[name];}
 clearSearchTextCache(['replacement-source','replacement-candidate','other-source']);vi.restoreAllMocks();vi.unstubAllGlobals();delete(window as any).__TAURI_INTERNALS__;
});
const currentPages=()=>JSON.parse(screen.getByTestId('plans').textContent!);
async function open(){render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole('button',{name:'Open a PDF'}));await screen.findByRole('tab',{name:'Original.pdf'});}
async function enter(){fireEvent.click(screen.getByRole('button',{name:'Find'}));fireEvent.change(screen.getByRole('searchbox'),{target:{value:'Alpha'}});fireEvent.click(screen.getByRole('button',{name:'Replace text'}));return screen.findByRole('dialog',{name:'Replace text'});}
async function preview(){const dialog=await enter();fireEvent.change(within(dialog).getByLabelText('Replace with'),{target:{value:'New'}});fireEvent.click(within(dialog).getByRole('button',{name:'Check matches'}));await waitFor(()=>expect(within(dialog).getByRole('button',{name:'Preview replacements'})).toBeEnabled());fireEvent.click(within(dialog).getByRole('button',{name:'Preview replacements'}));fireEvent.load(await within(dialog).findByAltText('Page before replacement'));fireEvent.load(await within(dialog).findByAltText('Page after replacement'));await waitFor(()=>expect(within(dialog).getByRole('button',{name:'Apply replacements'})).toBeEnabled());return dialog;}
it.each([false,true])('carries only a uniquely identified Find result into Replace (ambiguous=%s)',async ambiguous=>{
 vi.mocked(nativeAdapter.getPageText!).mockResolvedValue({characters:[...Array.from('Alpha\nAlpha',(text,i)=>({
  text,x:30+6*(i%6),y:i<6?40:80,width:6,height:12,
 }))]});
 api.planWorkspaceReplacement.mockImplementation(async(_session:string,intent:WorkspaceReplacementIntent)=>{
  const pageId=intent.scopePageId!;
  const y=ambiguous?80:40;
  const matches=[y,80].map((top,matchIndex)=>({matchIndex,overlayId:null,
   rects:[{x:30,y:top,width:30,height:12}],selected:intent.selected?.some(match=>match.matchIndex===matchIndex)??true,blocker:null}));
  const count=matches.filter(match=>match.selected).length;
  return {planId:'verified-find-match',query:intent.query,replacement:intent.replacement,options:intent.options,
   pages:[{pageId,matches}],selectedCount:count,blockedCount:0,affectedPageIds:count?[pageId]:[],batchBlocker:null,canApply:count>0};
 });
 await open();
 const before=currentPages();
 fireEvent.click(screen.getByRole('button',{name:'Find'}));
 fireEvent.change(screen.getByRole('searchbox'),{target:{value:'Alpha'}});
 await screen.findByText('1 of 4');
 fireEvent.click(screen.getByRole('button',{name:'Next match'}));
 await screen.findByText('2 of 4');
 fireEvent.click(screen.getByRole('button',{name:'Replace this match'}));
 const dialog=within(await screen.findByRole('dialog',{name:'Replace text'}));
 const first=await dialog.findByRole('checkbox',{name:/Page 1, match 1/});
 const second=dialog.getByRole('checkbox',{name:/Page 1, match 2/});
 expect(first).not.toBeChecked();
 if(ambiguous){
  expect(second).not.toBeChecked();
  expect(dialog.getByText(/couldn’t uniquely identify the highlighted match/i)).toBeVisible();
  expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 }else{
  expect(second).toBeChecked();
  fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'New'}});
  fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
  await waitFor(()=>expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
  expect(api.planWorkspaceReplacement).toHaveBeenLastCalledWith('replacement-session',expect.objectContaining({
   replacement:'New',scopePageId:before[0].id,selected:[{pageId:before[0].id,matchIndex:1}],
  }),expect.any(Function));
 }
 expect(currentPages()).toEqual(before);
});
it('shows the verified Find occurrence even when it is beyond the first 100 replacement results',async()=>{
 const rects=Array.from({length:101},(_,index)=>({x:30,y:20+index*3,width:30,height:2}));
 vi.mocked(nativeAdapter.getPageText!).mockImplementation(async(_sourceId,pageIndex)=>({
  characters:pageIndex===0?rects.flatMap(rect=>Array.from('Alpha\n',(text,i)=>({
   text,x:rect.x+i*6,y:rect.y,width:6,height:rect.height,
  }))):[],
 }));
 api.planWorkspaceReplacement.mockImplementation(async(_session:string,intent:WorkspaceReplacementIntent)=>{
  const pageId=intent.scopePageId!;
  const matches=rects.map((rect,matchIndex)=>({matchIndex,overlayId:null,rects:[rect],
   selected:intent.selected?.some(row=>row.pageId===pageId&&row.matchIndex===matchIndex)??true,blocker:null}));
  const selectedCount=matches.filter(match=>match.selected).length;
  return {planId:'many-find-results',query:intent.query,replacement:intent.replacement,options:intent.options,
   pages:[{pageId,matches}],selectedCount,blockedCount:0,affectedPageIds:selectedCount?[pageId]:[],batchBlocker:null,canApply:selectedCount>0};
 });
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Find'}));
 fireEvent.change(screen.getByRole('searchbox'),{target:{value:'Alpha'}});
 await screen.findByText('1 of 101');
 fireEvent.click(screen.getByRole('button',{name:'Previous match'}));
 await screen.findByText('101 of 101');
 fireEvent.click(screen.getByRole('button',{name:'Replace this match'}));
 const dialog=within(await screen.findByRole('dialog',{name:'Replace text'}));
 expect(await dialog.findByText('101 matches · 1 selected · 0 blocked')).toBeVisible();
 expect(dialog.getByRole('checkbox',{name:/Page 1, match 101/})).toBeChecked();
 expect(dialog.getByText('Matches 101–101 of 101')).toBeVisible();
 fireEvent.click(dialog.getByRole('button',{name:'Previous matches'}));
 expect(dialog.getByRole('checkbox',{name:/^Page 1, match 1\b/})).not.toBeChecked();
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({selected:[{pageId:pages[0].id,matchIndex:100}]});
});
it('reconnects Replace after setup fails and checks the draft entered during the outage',async()=>{
 api.beginWorkspaceReplacement.mockRejectedValueOnce(new Error('Replacement service temporarily unavailable.'));
 await open();
 const before=currentPages(),dialog=within(await enter());
 expect(await dialog.findByRole('alert')).toHaveTextContent('Replacement service temporarily unavailable.');
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'Revised'}});
 expect(dialog.getByRole('button',{name:'Check matches'})).toBeDisabled();
 fireEvent.click(dialog.getByRole('button',{name:'Reconnect Replace'}));
 await waitFor(()=>expect(dialog.getByRole('button',{name:'Check matches'})).toBeEnabled());
 expect(dialog.getByLabelText('Replace with')).toHaveValue('Revised');
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 await dialog.findByRole('checkbox',{name:/Page 1, match 1/});
 expect(api.beginWorkspaceReplacement.mock.calls).toEqual([[before],[before]]);
 expect(api.planWorkspaceReplacement).toHaveBeenCalledWith('replacement-session',expect.objectContaining({query:'Alpha',replacement:'Revised'}),expect.any(Function));
 expect(currentPages()).toEqual(before);
});

it('reopens an unavailable native session when checking matches',async()=>{
 api.planWorkspaceReplacement.mockRejectedValueOnce('Workspace replacement session is unavailable. Reopen Replace and try again.');
 await open();
 const dialog=within(await enter());
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'New'}});
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 expect(await dialog.findByRole('alert')).toHaveTextContent('Workspace replacement session is unavailable.');
 fireEvent.click(dialog.getByRole('button',{name:'Reconnect Replace'}));
 await waitFor(()=>expect(dialog.getByRole('button',{name:'Check matches'})).toBeEnabled());
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 await dialog.findByRole('checkbox',{name:/Page 1, match 1/});
 expect(api.beginWorkspaceReplacement).toHaveBeenCalledTimes(2);
 expect(dialog.getByLabelText('Replace with')).toHaveValue('New');
});

it('reconnects after Apply fails and rechecks only the previously selected matches',async()=>{
 const makePlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementation(async (id:string,intent:WorkspaceReplacementIntent)=>{
  const original=await makePlan(id,intent);
  if(!intent.selected)return original;
  const selected=new Set(intent.selected.map(match=>match.pageId));
  return {...original,selectedCount:selected.size,affectedPageIds:[...selected],pages:original.pages.map((page:any)=>({...page,matches:page.matches.map((match:any)=>({...match,selected:selected.has(page.pageId)}))}))};
 });
 const makePreview=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementation(async (...args)=>({...await makePreview(...args),affectedPageIds:[pages[0].id]}));
 api.applyWorkspaceReplacement.mockRejectedValueOnce(new Error('Apply could not finish.'));
 await open();
 const before=currentPages(),dialog=within(await enter());
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'New'}});
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 fireEvent.click(await dialog.findByRole('checkbox',{name:/Page 2, match 1/}));
 fireEvent.click(dialog.getByRole('button',{name:'Preview replacements'}));
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 fireEvent.click(dialog.getByRole('button',{name:'Apply replacements'}));
 expect(await dialog.findByRole('alert')).toHaveTextContent('Apply could not finish.');
 expect(currentPages()).toEqual(before);
 fireEvent.click(dialog.getByRole('button',{name:'Reconnect Replace'}));
 await waitFor(()=>expect(dialog.getByRole('button',{name:'Check matches'})).toBeEnabled());
 expect(dialog.getByRole('checkbox',{name:/Page 2, match 1/})).not.toBeChecked();
 expect(dialog.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(api.planWorkspaceReplacement).toHaveBeenLastCalledWith('replacement-session',expect.objectContaining({
  replacement:'New',selected:[{pageId:before[0].id,matchIndex:0}],
 }),expect.any(Function));
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledOnce();
 expect(api.applyWorkspaceReplacement).toHaveBeenCalledOnce();
 await waitFor(()=>expect(api.releaseWorkspaceReplacement).toHaveBeenCalledWith('replacement-session'));
});

it.each(['single','batch','mixed'])('opens checked match areas for removal and restores the search on cancel (%s)',async mode=>{
 const rect={x:30,y:40,width:30,height:12};
 const batch=mode==='batch';
 const mixed=mode==='mixed';
 const selected:Array<{pageId:string;matchIndex:number}>=[];
 api.planWorkspaceReplacement.mockImplementation(async(_session:string,intent:WorkspaceReplacementIntent)=>{
  const targets=batch||mixed?pages:[pages[1]];
  selected.splice(0,selected.length,...targets.map(page=>({pageId:page.id,matchIndex:0})));
  return {planId:'remove-mapped-piece',query:intent.query,replacement:intent.replacement,options:intent.options,
   pages:targets.map((page,index)=>({pageId:page.id,matches:[{matchIndex:0,selected:true,overlayId:null,rects:[rect],
    blocker:mixed&&index===0?null:'This replacement would remove an entire PDF text piece.'}]})),selectedCount:targets.length,blockedCount:mixed?1:targets.length,
   affectedPageIds:[],batchBlocker:null,canApply:false};
 });
 const adapter=nativeAdapter as Required<typeof nativeAdapter>;
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({clearRect:vi.fn()} as unknown as CanvasRenderingContext2D);
 vi.spyOn(adapter,'beginTextRemovalSession').mockResolvedValue('removal-session');
 vi.spyOn(adapter,'prepareTextRemovalSource').mockResolvedValue({document:{id:'working',name:'Working.pdf',pages:[size,size]},omittedMetadata:[]});
 const preview=vi.spyOn(adapter,'previewSourceTextRemoval').mockRejectedValue(new Error('Stop after checking the removal area.'));
 vi.spyOn(adapter,'releaseTextRemovalSession').mockResolvedValue();
 await open();
 const before=currentPages();
 const replace=within(await enter());
 const check=replace.getByRole('button',{name:'Check matches'});
 await waitFor(()=>expect(check).toBeEnabled());
 fireEvent.click(check);
 const review=await replace.findByRole('button',{name:batch?'Review removal of 2 checked matches…':'Review removal of match 1 on page 2'});
 if(mixed)expect(replace.queryByRole('button',{name:'Review removal of 2 checked matches…'})).not.toBeInTheDocument();
 fireEvent.click(review);
 const removal=within(await screen.findByRole('dialog',{name:'Remove text'}));
 expect(removal.getByLabelText('Removal page')).toHaveValue(batch?1:2);
 expect(removal.getByText(`${batch?2:1} of 64 selections`)).toBeVisible();
 expect(preview).not.toHaveBeenCalled();
 expect(removal.getByRole('button',{name:'Apply removal'})).toBeDisabled();
 fireEvent.load(await removal.findByAltText('Current edited page'));
 fireEvent.click(removal.getByRole('button',{name:'Preview removal'}));
 await waitFor(()=>expect(preview).toHaveBeenCalledWith('removal-session','working',batch?[{pageIndex:0,rect},{pageIndex:1,rect}]:[{pageIndex:1,rect}]));
 await removal.findByRole('alert');
 fireEvent.click(removal.getByRole('button',{name:'Back to Replace'}));
 const returned=within(await screen.findByRole('dialog',{name:'Replace text'}));
 expect(await returned.findByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
 expect(returned.getByLabelText('Replace with')).toHaveValue('');
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({query:'Alpha',replacement:'',selected});
 expect(currentPages()).toEqual(before);
});
it('checks and previews with the keyboard without applying from a text field',async()=>{
 await open();
 const before=currentPages(), dialog=within(await enter());
 const find=dialog.getByLabelText('Find text'), replacement=dialog.getByLabelText('Replace with');
 const check=dialog.getByRole('button',{name:'Check matches'});
 fireEvent.change(replacement,{target:{value:'New'}});
 await waitFor(()=>expect(check).toBeEnabled());
 expect(fireEvent.keyDown(replacement,{key:'Enter'})).toBe(true);
 expect(fireEvent.keyDown(find,{key:'Enter',isComposing:true})).toBe(true);
 expect(fireEvent.keyDown(find,{key:'Enter',keyCode:229})).toBe(true);
 expect(api.planWorkspaceReplacement).not.toHaveBeenCalled();

 expect(fireEvent.keyDown(find,{key:'Enter'})).toBe(false);
 await waitFor(()=>expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(api.planWorkspaceReplacement).toHaveBeenCalledOnce();
 fireEvent.keyDown(find,{key:'Enter',repeat:true});
 expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();

 expect(fireEvent.keyDown(replacement,{key:'Enter',ctrlKey:true})).toBe(false);
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 await waitFor(()=>expect(apply).toBeEnabled());
 fireEvent.keyDown(replacement,{key:'Enter',ctrlKey:true});
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledOnce();
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 expect(currentPages()).toEqual(before);

 fireEvent.click(apply);
 await waitFor(()=>expect(api.applyWorkspaceReplacement).toHaveBeenCalledOnce());
});
it.each([true,false])('explains a completed replacement check without changes (matches found: %s)',async found=>{
 await open();
 const dialog=within(await enter());
 const replacement=dialog.getByLabelText('Replace with');
 const check=dialog.getByRole('button',{name:'Check matches'});
 const preview=dialog.getByRole('button',{name:'Preview replacements'});
 const basePlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementationOnce(async(session:string,intent:WorkspaceReplacementIntent)=>{
  const plan:WorkspaceReplacementPlan=await basePlan(session,intent);
  for(const page of plan.pages)for(const match of page.matches)match.paragraphSpans=[{objectIndex:0,start:0,end:5}];
  return {...plan,planId:'unchanged-plan',pages:found?plan.pages:[],selectedCount:found?plan.selectedCount:0,canApply:false,affectedPageIds:[]};
 });
 fireEvent.change(replacement,{target:{value:'Alpha'}});
 await waitFor(()=>expect(check).toBeEnabled());
 fireEvent.click(check);
 const feedback=found?'The selected matches already contain the replacement text.':'No matches found in the search scope.';
 expect(await dialog.findByText(feedback)).toBeVisible();
 expect(preview).toBeDisabled();
 expect(dialog.queryByRole('button',{name:/edit .* in paragraph/i})).not.toBeInTheDocument();
 expect(dialog.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();
 if(found){
  fireEvent.change(replacement,{target:{value:'New'}});
  expect(dialog.queryByText(feedback)).not.toBeInTheDocument();
  expect(preview).toBeEnabled();
  fireEvent.click(preview);
  expect(await dialog.findByRole('region',{name:'Replacement preview'})).toBeVisible();
  expect(api.planWorkspaceReplacement.mock.lastCall?.[1].replacement).toBe('New');
 }
});
it('checks a revised replacement and a valid page range before keyboard preview',async()=>{
 await open();
 const dialog=within(await enter());
 fireEvent.change(dialog.getByLabelText('Search in'),{target:{value:'range'}});
 const range=dialog.getByLabelText('Page range'), replacement=dialog.getByLabelText('Replace with');
 fireEvent.change(range,{target:{value:'3'}});
 fireEvent.keyDown(range,{key:'Enter'});
 expect(api.planWorkspaceReplacement).not.toHaveBeenCalled();
 fireEvent.change(range,{target:{value:'1'}});
 fireEvent.change(replacement,{target:{value:'New'}});
 const first=currentPages()[0].id;
 const scoped=async (_session:string,intent:WorkspaceReplacementIntent)=>({
  planId:'scope-plan',query:intent.query,replacement:intent.replacement,options:intent.options,
  pages:[{pageId:first,matches:[{matchIndex:0,overlayId:null,rects:[{x:30,y:40,width:30,height:12}],selected:true,blocker:null}]}],
  selectedCount:1,blockedCount:0,affectedPageIds:[first],batchBlocker:null,canApply:true,
 });
 api.planWorkspaceReplacement.mockImplementation(scoped);
 await waitFor(()=>expect(dialog.getByRole('button',{name:'Check matches'})).toBeEnabled());
 fireEvent.keyDown(range,{key:'Enter'});
 await dialog.findByText('1 match · 1 selected · 0 blocked');

 fireEvent.change(replacement,{target:{value:'Revised'}});
 fireEvent.keyDown(replacement,{key:'Enter',ctrlKey:true});
 await waitFor(()=>expect(api.planWorkspaceReplacement).toHaveBeenCalledTimes(2));
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({replacement:'Revised',scopePageIds:[first]});
 expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();
});
it('applies a raster-ready replacement from the preview with a deliberate keyboard shortcut',async()=>{
 await open();
 const before=currentPages(), dialog=within(await enter());
 const replacement=dialog.getByLabelText('Replace with');
 const check=dialog.getByRole('button',{name:'Check matches'});
 const previewButton=dialog.getByRole('button',{name:'Preview replacements'});
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 const shortcut={key:'Enter',ctrlKey:true,shiftKey:true};
 fireEvent.change(replacement,{target:{value:'New'}});
 await waitFor(()=>expect(check).toBeEnabled());
 fireEvent.keyDown(replacement,shortcut);
 expect(api.planWorkspaceReplacement).not.toHaveBeenCalled();
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 fireEvent.click(check);
 await waitFor(()=>expect(previewButton).toBeEnabled());
 fireEvent.click(previewButton);
 const beforeImage=await dialog.findByAltText('Page before replacement');
 const afterImage=await dialog.findByAltText('Page after replacement');
 const picker=dialog.getByLabelText('Preview page');
 expect(picker).toHaveFocus();
 fireEvent.load(beforeImage);
 fireEvent.keyDown(picker,shortcut);
 expect(apply).toBeDisabled();
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 fireEvent.load(afterImage);
 await waitFor(()=>expect(apply).toBeEnabled());
 for(const rejected of [{repeat:true},{isComposing:true},{keyCode:229},{altKey:true},{metaKey:true}]){
  fireEvent.keyDown(picker,{...shortcut,...rejected});
 }
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 expect(currentPages()).toEqual(before);
 fireEvent.keyDown(picker,shortcut);
 await waitFor(()=>expect(api.applyWorkspaceReplacement).toHaveBeenCalledWith('replacement-session','replacement-preview'));
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Replace text'})).not.toBeInTheDocument());
 expect(api.applyWorkspaceReplacement).toHaveBeenCalledOnce();
 expect(currentPages().every((page:PagePlan)=>page.sourceId==='replacement-candidate')).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Undo'}));
 expect(currentPages()).toEqual(before);
});
it('leaves unmarked Enter and Escape to an active IME composition',async()=>{
 await open();
 const before=currentPages(),modal=await enter(),dialog=within(modal);
 const replace=dialog.getByLabelText('Replace with');
 const check=dialog.getByRole('button',{name:'Check matches'});
 fireEvent.change(replace,{target:{value:'New'}});
 await waitFor(()=>expect(check).toBeEnabled());
 const enterKey={key:'Enter',ctrlKey:true};
 fireEvent.compositionStart(replace);
 expect(fireEvent.keyDown(replace,enterKey)).toBe(true);
 expect(api.planWorkspaceReplacement).not.toHaveBeenCalled();
 expect(fireEvent.keyDown(replace,{key:'Escape'})).toBe(true);
 expect(modal).toBeVisible();
 fireEvent.compositionEnd(replace);
 fireEvent.keyDown(replace,enterKey);
 const preview=dialog.getByRole('button',{name:'Preview replacements'});
 await waitFor(()=>expect(preview).toBeEnabled());
 fireEvent.keyDown(replace,enterKey);
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 await waitFor(()=>expect(apply).toBeEnabled());
 replace.focus();
 fireEvent.compositionStart(replace);
 expect(fireEvent.keyDown(replace,{...enterKey,shiftKey:true})).toBe(true);
 expect(fireEvent.keyDown(replace,{key:'Escape'})).toBe(true);
 expect(dialog.getByRole('region',{name:'Replacement preview'})).toBeVisible();
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 expect(currentPages()).toEqual(before);
 fireEvent.compositionEnd(replace);
 fireEvent.keyDown(replace,{...enterKey,shiftKey:true});
 await waitFor(()=>expect(api.applyWorkspaceReplacement).toHaveBeenCalledOnce());
});

it.each(['Find text','Replace with'])('holds the checked preview while composing in %s',async field=>{
 await open();
 const dialog=within(await preview());
 const input=dialog.getByLabelText(field);
 const initial=field==='Find text'?'Alpha':'New';
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 const after=dialog.getByAltText('Page after replacement');
 const cancellations=api.cancelWorkspaceReplacement.mock.calls.length;
 input.focus();
 fireEvent.compositionStart(input);
 fireEvent.change(input,{target:{value:initial+'仮'}});
 expect(input).toHaveValue(initial+'仮');
 expect(dialog.getByAltText('Page after replacement')).toBe(after);
 expect(dialog.getByRole('button',{name:'Check matches'})).toBeDisabled();
 expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 expect(apply).toBeDisabled();
 fireEvent.click(apply);
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 expect(api.cancelWorkspaceReplacement).toHaveBeenCalledTimes(cancellations);

 fireEvent.change(input,{target:{value:initial}});
 fireEvent.compositionEnd(input);
 expect(input).toHaveValue(initial);
 expect(dialog.getByAltText('Page after replacement')).toBe(after);
 expect(apply).toBeEnabled();
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledOnce();
 expect(api.cancelWorkspaceReplacement).toHaveBeenCalledTimes(cancellations);

 fireEvent.compositionStart(input);
 fireEvent.change(input,{target:{value:initial+'確'}});
 fireEvent.compositionEnd(input,{data:'確'});
 expect(input).toHaveValue(initial+'確');
 expect(dialog.queryByAltText('Page after replacement')).not.toBeInTheDocument();
 expect(apply).toBeDisabled();
 await waitFor(()=>expect(api.cancelWorkspaceReplacement).toHaveBeenCalledTimes(cancellations+1));
});

it('cannot apply an invalidated comparison from the keyboard',async()=>{
 await open();
 const before=currentPages(), dialog=within(await preview());
 const replacement=dialog.getByLabelText('Replace with');
 fireEvent.change(replacement,{target:{value:'Newer'}});
 fireEvent.keyDown(replacement,{key:'Enter',ctrlKey:true,shiftKey:true});
 expect(dialog.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 expect(currentPages()).toEqual(before);
});
it('opens workspace Replace from Find and commits duplicate-aware changes as one Undo action',async()=>{
 await open();fireEvent.click(screen.getByRole('button',{name:'Duplicate'}));const before=currentPages();const dialog=await preview();
 expect(api.beginWorkspaceReplacement).toHaveBeenCalledWith(before);expect(within(dialog).getByLabelText('Find text')).toHaveValue('Alpha');
 fireEvent.click(within(dialog).getByRole('button',{name:'Apply replacements'}));await waitFor(()=>expect(currentPages().every((p:any)=>p.sourceId==='replacement-candidate')).toBe(true));
 const after=currentPages();expect(after.map((p:any)=>p.id)).toEqual(before.map((p:any)=>p.id));expect(after.map((p:any)=>p.pageIndex)).toEqual([0,2,1]);
 fireEvent.click(screen.getByRole('button',{name:'Undo'}));expect(currentPages()).toEqual(before);fireEvent.click(screen.getByRole('button',{name:'Redo'}));expect(currentPages()).toEqual(after);
 expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith('replacement-source');expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith('replacement-candidate');
});
it.each([false,true])('rechecks only checked unblocked matches before previewing (new blocker=%s)',async newBlocker=>{
 await open();
 const before=currentPages() as PagePlan[];
 const dialog=within(await enter());
 const row={matchIndex:0,overlayId:null,rects:[{x:30,y:40,width:30,height:12}],selected:true,blocker:null};
 const blocked={...row,blocker:'This match spans separate PDF text objects.'};
 api.planWorkspaceReplacement.mockImplementation(async (_session:string,intent:WorkspaceReplacementIntent)=>{
  const revised=intent.selected?.length===1;
  const selected=(page:number,matchIndex:number)=>intent.selected==null||intent.selected.some(match=>match.pageId===before[page].id&&match.matchIndex===matchIndex);
  const editable={...row,matchIndex:1,blocker:revised&&newBlocker?'The replacement does not fit.':null};
  return {planId:revised?'rechecked':'initial',query:intent.query,replacement:intent.replacement,options:intent.options,
   pages:[{pageId:before[0].id,matches:[{...blocked,selected:selected(0,0)},editable]},
    {pageId:before[1].id,matches:[{...row,selected:selected(1,0)}]}],
   selectedCount:intent.selected?.length??3,blockedCount:!revised||newBlocker?1:0,
   canApply:revised&&!newBlocker,affectedPageIds:revised&&!newBlocker?[before[0].id]:[],batchBlocker:null};
 });
 const makePreview=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementation(async()=>({...await makePreview(),affectedPageIds:[before[0].id]}));
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'New'}});
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 fireEvent.click(await dialog.findByRole('checkbox',{name:/Page 2, match 1/}));
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 await dialog.findByText('3 matches · 2 selected · 1 blocked');
 expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 fireEvent.click(dialog.getByRole('button',{name:'Preview unblocked matches'}));
 await waitFor(()=>expect(api.planWorkspaceReplacement).toHaveBeenCalledTimes(3));
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual([{pageId:before[0].id,matchIndex:1}]);
 expect(dialog.getByRole('checkbox',{name:/Page 1, match 1/})).not.toBeChecked();
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 expect(apply).toBeDisabled();
 if(newBlocker){
  expect(await dialog.findByText('The replacement does not fit.')).toBeVisible();
  expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();
 }else{
  fireEvent.load(await dialog.findByAltText('Page before replacement'));
  expect(apply).toBeDisabled();
  fireEvent.load(await dialog.findByAltText('Page after replacement'));
  await waitFor(()=>expect(apply).toBeEnabled());
  expect(api.previewWorkspaceReplacement.mock.lastCall?.[1]).toBe('rechecked');
 }
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 expect(currentPages()).toEqual(before);
});
it('uses Ctrl+Enter to refresh an expired comparison without changing the checked matches',async()=>{
 await open();
 const originalPreview=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementationOnce(async()=>{
  const response=await originalPreview();
  return {...response,expiresInSeconds:1};
 }).mockImplementationOnce(async()=>{
  const response=await originalPreview();
  response.result.sources[0].document.id='fresh-replacement-candidate';
  return {...response,previewId:'fresh-replacement-preview'};
 });
 const dialog=within(await preview());
 const replacement=dialog.getByLabelText('Replace with');
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 const checked=api.planWorkspaceReplacement.mock.lastCall?.[1];
 fireEvent.keyDown(replacement,{key:'Enter',ctrlKey:true});
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledOnce();
 await waitFor(()=>expect(dialog.getByText(/This preview expired/)).toBeVisible(),{timeout:3000});
 expect(apply).toBeDisabled();
 fireEvent.keyDown(replacement,{key:'Enter',ctrlKey:true,shiftKey:true});
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 fireEvent.keyDown(replacement,{key:'Enter',ctrlKey:true});
 await waitFor(()=>expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(2));
 expect(api.planWorkspaceReplacement).toHaveBeenCalledOnce();
 expect(api.planWorkspaceReplacement).toHaveBeenCalledWith('replacement-session',checked,expect.any(Function));
 expect(dialog.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
 expect(dialog.getByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
 expect(apply).toBeDisabled();
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 expect(apply).toBeEnabled();
 fireEvent.keyDown(replacement,{key:'Enter',ctrlKey:true,shiftKey:true});
 await waitFor(()=>expect(api.applyWorkspaceReplacement).toHaveBeenCalledWith('replacement-session','fresh-replacement-preview'));
});

it('cancels a displayed preview without dirtying the document and releases native ownership',async()=>{
 await open();const before=currentPages();const dialog=await preview();fireEvent.click(within(dialog).getByRole('button',{name:'Cancel'}));
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Replace text'})).not.toBeInTheDocument());expect(currentPages()).toEqual(before);expect(screen.queryByLabelText('Unsaved changes')).not.toBeInTheDocument();
 await waitFor(()=>expect(api.releaseWorkspaceReplacement).toHaveBeenCalledWith('replacement-session'));expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
});
it.each(['Escape','Back to matches','release failure'])('leaves the comparison with %s and previews the same checked matches again',async action=>{
 await open();
 const before=currentPages(),dialog=within(await enter());
 const replace=dialog.getByLabelText('Replace with');
 fireEvent.change(replace,{target:{value:'New'}});
 const check=dialog.getByRole('button',{name:'Check matches'});
 const preview=dialog.getByRole('button',{name:'Preview replacements'});
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 if(action==='release failure')api.discardWorkspaceReplacementPreview.mockRejectedValueOnce(new Error('Preview expired'));
 const originalPlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementation(async(...args:any[])=>{
  const response=await originalPlan(...args),intent=args[1];
  if(intent.selected===null)return response;
  response.pages[0].matches[0].selected=false;
  return {...response,selectedCount:1,affectedPageIds:[pages[1].id]};
 });
 const originalPreview=api.previewWorkspaceReplacement.getMockImplementation()!;
 let attempts=0, finish!:(url:string)=>void;
 api.previewWorkspaceReplacement.mockImplementation(async()=>{
  const response=await originalPreview();
  response.result.sources[0].document.id=`candidate-${++attempts}`;
  return {...response,affectedPageIds:[pages[1].id]};
 });
 if(action==='Escape')vi.mocked(nativeAdapter.renderPagePlan!).mockImplementation(async page=>{
  if(page.sourceId==='candidate-1')return new Promise(resolve=>{finish=resolve;});
  return 'data:image/png;base64,AA';
 });
 fireEvent.click(check);
 fireEvent.click(await dialog.findByRole('checkbox',{name:/Page 1, match 1/}));
 fireEvent.click(check);
 await waitFor(()=>expect(preview).toBeEnabled());
 fireEvent.change(dialog.getByRole('combobox',{name:'Show matches'}),{target:{value:'checked'}});
 fireEvent.click(preview);
 const picker=await dialog.findByRole('combobox',{name:'Preview page'});
 if(action==='Escape'){
  await waitFor(()=>expect(finish).toBeTypeOf('function'));
  expect(apply).toBeDisabled();
  fireEvent.keyDown(picker,{key:'Escape'});
  finish('data:image/png;base64,AA');
 }else{
  fireEvent.load(await dialog.findByAltText('Page before replacement'));
  fireEvent.load(await dialog.findByAltText('Page after replacement'));
  expect(apply).toBeEnabled();
  fireEvent.click(dialog.getByRole('button',{name:'Back to matches'}));
 }
 expect(dialog.queryByRole('region',{name:'Replacement preview'})).not.toBeInTheDocument();
 expect(dialog.getByRole('region',{name:'Replacement matches'})).toHaveFocus();
 expect(replace).toHaveValue('New');
 expect(dialog.getByRole('combobox',{name:'Show matches'})).toHaveValue('checked');
 expect(dialog.queryByRole('checkbox',{name:/Page 1, match 1/})).not.toBeInTheDocument();
 expect(dialog.getByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
 expect(api.releaseWorkspaceReplacement).not.toHaveBeenCalled();
 expect(apply).toBeDisabled();
 await waitFor(()=>expect(preview).toBeEnabled());
 expect(api.discardWorkspaceReplacementPreview).toHaveBeenCalledWith('replacement-session','replacement-preview');
 const checks=api.planWorkspaceReplacement.mock.calls.length;
 fireEvent.click(preview);
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 expect(apply).toBeEnabled();
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual([{pageId:before[1].id,matchIndex:0}]);
 expect(api.planWorkspaceReplacement).toHaveBeenCalledTimes(checks+(action==='release failure'?1:0));
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(2);
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 expect(currentPages()).toEqual(before);
});
it('opens only checked matches on the page identified by a preview refusal',async()=>{
 await open();
 const dialog=within(await enter());
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'Longer text'}});
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 const preview=dialog.getByRole('button',{name:'Preview replacements'});
 await waitFor(()=>expect(preview).toBeEnabled());
 api.previewWorkspaceReplacement.mockRejectedValueOnce('invalid request: Could not replace text on page 2. The replacement would extend outside the visible page.');
 fireEvent.click(preview);
 expect(await dialog.findByRole('alert')).toHaveTextContent('The replacement would extend outside the visible page.');
 expect(dialog.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 fireEvent.click(dialog.getByRole('button',{name:'Review checked matches on page 2'}));
 const page=dialog.getByRole('spinbutton',{name:'Match page'});
 expect(page).toHaveValue(2);
 expect(page).toHaveFocus();
 expect(dialog.getByRole('combobox',{name:'Show matches'})).toHaveValue('checked');
 expect(dialog.queryByRole('checkbox',{name:/Page 1, match 1/})).not.toBeInTheDocument();
 expect(dialog.getByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
 expect(dialog.getByText('2 matches · 2 selected · 0 blocked')).toBeVisible();
 fireEvent.click(dialog.getByRole('button',{name:'Uncheck all on page 2'}));
 expect(dialog.queryByRole('button',{name:'Review checked matches on page 2'})).not.toBeInTheDocument();
 fireEvent.change(page,{target:{value:''}});
 expect(dialog.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
 const originalPlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementationOnce(async(...args:any[])=>{
  const response=await originalPlan(...args);
  response.pages[1].matches[0].selected=false;
  return {...response,selectedCount:1,affectedPageIds:[pages[0].id]};
 });
 api.previewWorkspaceReplacement.mockRejectedValueOnce('invalid request: Could not replace text on page 2. The page is outside this batch.');
 fireEvent.click(preview);
 expect(await dialog.findByRole('alert')).toHaveTextContent('The page is outside this batch.');
 expect(dialog.queryByRole('button',{name:/Review checked matches on page/})).not.toBeInTheDocument();
 expect(dialog.queryByRole('button',{name:/Skip page/})).not.toBeInTheDocument();
});
it.each(['direct','failed paragraph setup','back from paragraph'])('skips the refused page and freshly checks the remaining matches (%s)',async route=>{
 await open();
 const dialog=within(await enter());
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'Longer text'}});
 const originalPlan=api.planWorkspaceReplacement.getMockImplementation()!;
 const twoMatches=async(session:string,intent:WorkspaceReplacementIntent)=>{
  const response:WorkspaceReplacementPlan=await originalPlan(session,intent);
  response.pages[1].matches[0].paragraphSpans=[{objectIndex:0,start:0,end:5}];
  const selected=intent.selected;
  response.pages[0].matches.push({...response.pages[0].matches[0],matchIndex:1,rects:[{x:80,y:110,width:30,height:12}]});
  for(const page of response.pages){
   for(const match of page.matches)match.selected=selected==null||selected.some(row=>row.pageId===page.pageId&&row.matchIndex===match.matchIndex);
  }
  const affectedPageIds=response.pages.filter(page=>page.matches.some(match=>match.selected)).map(page=>page.pageId);
  const selectedCount=response.pages.flatMap(page=>page.matches).filter(match=>match.selected).length;
  return {...response,planId:selectedCount===1?'retained-page-only':'replacement-plan',affectedPageIds,selectedCount};
 };
 api.planWorkspaceReplacement.mockImplementation(twoMatches);
 if(route!=='direct'){
  const bounds={x:30,y:40,width:30,height:12};
  vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'listOccurrenceTextRuns').mockResolvedValue({runs:[{objectIndex:0,text:'Alpha',fontName:'Courier',fontSize:12,bounds,supported:true}]});
  const fixture=styledEditorFixture();
  const suggest=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'suggestOccurrenceStyledParagraph');
  if(route==='failed paragraph setup')suggest.mockRejectedValue(new Error('The selected paragraph could not be inspected.'));
  else suggest.mockResolvedValue({...fixture,objectIndices:[0],text:'Alpha',runs:[{text:'Alpha',styleId:0}],styles:[fixture.styles[0]]});
  vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'mapParagraphDraft').mockImplementation(async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>({
   sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:5,paragraphStart:0,paragraphEnd:5,
  }));
  vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'previewStyledParagraphOccurrence').mockRejectedValue(new Error('The paragraph does not fit.'));
 }
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 fireEvent.click(await dialog.findByRole('checkbox',{name:/Page 1, match 2/}));
 api.previewWorkspaceReplacement.mockRejectedValueOnce('invalid request: Could not replace text on page 2. The replacement overlaps other text.');
 fireEvent.click(dialog.getByRole('button',{name:'Preview replacements'}));
 expect(await dialog.findByRole('alert')).toHaveTextContent('overlaps other text');
 let active=dialog;
 fireEvent.click(active.getByRole('button',{name:'Review checked matches on page 2'}));
 if(route!=='direct'){
  fireEvent.click(active.getByRole('button',{name:'Edit match 1 on page 2 in paragraph'}));
  if(route==='failed paragraph setup'){
   expect(await active.findByRole('alert')).toHaveTextContent('The selected paragraph could not be inspected.');
  }else{
   await screen.findByText('The paragraph does not fit.');
   fireEvent.click(screen.getByRole('button',{name:'Back to Replace'}));
   active=within(await screen.findByRole('dialog',{name:'Replace text'}));
  }
  expect(await active.findByText(/Could not replace text on page 2/)).toBeVisible();
  expect(active.getByLabelText('Replace with')).toHaveValue('Longer text');
  expect(active.getByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
 }

 let release!:()=>void;
 api.planWorkspaceReplacement.mockImplementationOnce(async(session:string,intent:WorkspaceReplacementIntent)=>{
  await new Promise<void>(resolve=>{release=resolve;});
  return twoMatches(session,intent);
 });
 const preview=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementationOnce(async(...args:any[])=>{
  const result=await preview(...args);
  return {...result,affectedPageIds:[pages[0].id]};
 });
 const apply=active.getByRole('button',{name:'Apply replacements'});
 fireEvent.click(await active.findByRole('button',{name:'Skip page 2 and preview remaining matches'}));
 await waitFor(()=>expect(api.planWorkspaceReplacement).toHaveBeenLastCalledWith('replacement-session',expect.objectContaining({selected:[{pageId:pages[0].id,matchIndex:0}]}),expect.any(Function)));
 expect(active.getByRole('spinbutton',{name:'Match page'})).toHaveValue(null);
 expect(active.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
 expect(active.queryByRole('checkbox',{name:/Page 1, match 2/})).not.toBeInTheDocument();
 expect(active.queryByRole('checkbox',{name:/Page 2, match 1/})).not.toBeInTheDocument();
 expect(apply).toBeDisabled();
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(1);
 release();
 fireEvent.load(await active.findByAltText('Page before replacement'));
 expect(apply).toBeDisabled();
 fireEvent.load(await active.findByAltText('Page after replacement'));
 expect(apply).toBeEnabled();
 expect(api.previewWorkspaceReplacement).toHaveBeenLastCalledWith('replacement-session','retained-page-only',expect.any(Function));
});
it.each([1,3,undefined])('skips one match on a refused page and previews the other checked matches on that page (reported match %s)',async reported=>{
 await open();
 const dialog=within(await enter());
 const basePlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementation(async(session:string,intent:WorkspaceReplacementIntent)=>{
  const plan:WorkspaceReplacementPlan=await basePlan(session,intent);
  const secondPage=plan.pages[1];
  secondPage.matches.push({...secondPage.matches[0],matchIndex:1,rects:[{x:40,y:180,width:30,height:12}]});
  for(const page of plan.pages)for(const match of page.matches){
   match.selected=intent.selected==null||intent.selected.some(row=>row.pageId===page.pageId&&row.matchIndex===match.matchIndex);
  }
  return {...plan,planId:intent.selected?'without-one-match':'replacement-plan',selectedCount:intent.selected?.length??3};
 });
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'Longer text'}});
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 await dialog.findByText('3 matches · 3 selected · 0 blocked');
 expect(dialog.queryByRole('button',{name:/Skip match/})).not.toBeInTheDocument();
 const reason='invalid request: Could not replace text on page 2. The replacement would extend outside the visible page.';
 api.previewWorkspaceReplacement.mockRejectedValueOnce(reported===undefined?reason:`${reason} (Checked match ${reported}.)`);
 fireEvent.click(dialog.getByRole('button',{name:'Preview replacements'}));
 expect(await dialog.findByRole('alert')).toHaveTextContent('Could not replace text on page 2.');
 if(reported===1)expect(dialog.getByText('Reported by preview')).toBeVisible();
 else expect(dialog.queryByText('Reported by preview')).not.toBeInTheDocument();
 expect(dialog.queryByRole('button',{name:/Edit reported match/})).not.toBeInTheDocument();
 expect(dialog.queryByRole('button',{name:/Skip match 1 on page 1/})).not.toBeInTheDocument();
 const skipReported=dialog.queryByRole('button',{name:'Skip reported match 1 on page 2 and preview remaining matches'});
 if(reported===1){
  expect(skipReported).toBeEnabled();
  fireEvent.click(skipReported!);
 }else{
  expect(skipReported).not.toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button',{name:'Skip match 1 on page 2 and preview remaining matches'}));
 }
 await waitFor(()=>expect(api.planWorkspaceReplacement).toHaveBeenLastCalledWith('replacement-session',expect.objectContaining({selected:[{pageId:pages[0].id,matchIndex:0},{pageId:pages[1].id,matchIndex:1}]}),expect.any(Function)));
 expect(dialog.getByRole('checkbox',{name:/Page 2, match 1/})).not.toBeChecked();
 expect(dialog.getByRole('checkbox',{name:/Page 2, match 2/})).toBeChecked();
 expect(dialog.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 expect(apply).toBeDisabled();
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 expect(apply).toBeEnabled();
 expect(dialog.getByRole('combobox',{name:'Preview page'})).toHaveValue(pages[1].id);
 expect(dialog.getByRole('combobox',{name:'Preview area'})).toHaveDisplayValue('Match 2 detail');
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
});
it.each(['verified','verified keyboard','verified preservation','invalid member','duplicate member'])('recovers verified checked matches after a preview refusal (%s)',async mode=>{
 const text='Alpha Alpha Alpha';
 const bounds={x:30,y:40,width:180,height:16};
 const original={...styledEditorFixture(),text,objectIndices:[0],runs:[{text,styleId:0}],styles:[{...styledEditorFixture().styles[0],objectIndices:[0]}]};
 const adapter=nativeAdapter as Required<typeof nativeAdapter>;
 vi.spyOn(adapter,'listOccurrenceTextRuns').mockResolvedValue({runs:[{objectIndex:0,text,fontName:'Courier',fontSize:12,bounds,supported:true}]});
 vi.spyOn(adapter,'suggestOccurrenceStyledParagraph').mockResolvedValue(original);
 vi.spyOn(adapter,'mapParagraphDraft').mockImplementation(async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>({
  sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:text.length,paragraphStart:0,paragraphEnd:text.length,
 }));
 await open();const before=currentPages();const dialog=within(await enter());
 const base=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementation(async(session:string,intent:WorkspaceReplacementIntent)=>{
  const plan:WorkspaceReplacementPlan=await base(session,intent);
  const page=plan.pages[1];
  page.matches=[0,1,2].map(matchIndex=>({...page.matches[0],matchIndex,
   selected:intent.selected==null||intent.selected.some(row=>row.pageId===page.pageId&&row.matchIndex===matchIndex),
   paragraphSpans:[{objectIndex:0,start:matchIndex*6,end:matchIndex*6+5}]}));
  return {...plan,selectedCount:intent.selected?.length??4};
 });
 fireEvent.change(dialog.getByLabelText('Find text'),{target:{value:'Alpha'}});
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'Ω'}});
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 await dialog.findByText('4 matches · 4 selected · 0 blocked');
 const verified=mode.startsWith('verified');
 const suffix=verified?'1, 2':mode==='invalid member'?'1, 4':'1, 1';
 const reason=mode==='verified preservation'?'The replacement could not preserve the font, placement, or surrounding text.'
  :'The embedded font has no verified glyph for U+03A9 (Ω).';
 api.previewWorkspaceReplacement.mockRejectedValueOnce(`invalid request: Could not replace text on page 2. ${reason} (Checked matches ${suffix}.)`);
 fireEvent.click(dialog.getByRole('button',{name:'Preview replacements'}));
 expect(await dialog.findByRole('alert')).toHaveTextContent(reason);
 const handoff='Edit first paragraph reported on page 2…';
 const skip='Skip 2 reported matches on page 2 and preview remaining matches';
 if(!verified){
  expect(dialog.queryByRole('button',{name:handoff})).not.toBeInTheDocument();
  expect(dialog.queryByRole('button',{name:skip})).not.toBeInTheDocument();
  expect(dialog.queryByText('Reported by preview')).not.toBeInTheDocument();
  expect(dialog.getByText('4 matches · 4 selected · 0 blocked')).toBeVisible();
  return;
 }
 expect(dialog.getAllByText('Reported by preview')).toHaveLength(2);
 if(mode==='verified preservation'){
  expect(dialog.getByText('4 matches · 4 selected · 2 blocked')).toBeVisible();
  expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
  fireEvent.change(dialog.getByRole('combobox',{name:'Show matches'}),{target:{value:'blocked'}});
  expect(dialog.getByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
  expect(dialog.getByRole('checkbox',{name:/Page 2, match 2/})).toBeChecked();
  expect(dialog.queryByRole('checkbox',{name:/Page 2, match 3/})).not.toBeInTheDocument();
  expect(dialog.queryByRole('checkbox',{name:/Page 1, match 1/})).not.toBeInTheDocument();
  expect(dialog.getByRole('button',{name:'Edit match 2 on page 2 in paragraph'})).toBeEnabled();
 }
 if(mode==='verified keyboard'){
  const field=dialog.getByLabelText('Replace with');
  fireEvent.keyDown(field,{key:'Enter',ctrlKey:true,repeat:true});
  expect(adapter.mapParagraphDraft).not.toHaveBeenCalled();
  expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(field,{key:'Enter',ctrlKey:true});
 }else fireEvent.click(dialog.getByRole('button',{name:handoff}));
 expect(await screen.findByRole('textbox',{name:'Paragraph text'})).toHaveTextContent('Ω Ω Ω');
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(1);
 expect(currentPages()).toEqual(before);
 fireEvent.click(screen.getByRole('button',{name:'Back to Replace'}));
 const reopened=within(await screen.findByRole('dialog',{name:'Replace text'}));
 if(mode==='verified preservation'){
  expect(reopened.getByRole('combobox',{name:'Show matches'})).toHaveValue('blocked');
  expect(await reopened.findByText('4 matches · 4 selected · 2 blocked')).toBeVisible();
  expect(reopened.queryByRole('checkbox',{name:/Page 1, match 1/})).not.toBeInTheDocument();
  const planned=api.planWorkspaceReplacement.mock.calls.length;
  fireEvent.click(reopened.getByRole('button',{name:'Uncheck blocked matches'}));
  expect(reopened.getByRole('combobox',{name:'Show matches'})).toHaveValue('checked');
  expect(reopened.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
  expect(reopened.getByRole('checkbox',{name:/Page 2, match 3/})).toBeChecked();
  expect(reopened.queryByRole('checkbox',{name:/Page 2, match [12]/})).not.toBeInTheDocument();
  expect(api.planWorkspaceReplacement).toHaveBeenCalledTimes(planned);
  expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(1);
  fireEvent.click(reopened.getByRole('button',{name:'Preview replacements'}));
 }else fireEvent.click(await reopened.findByRole('button',{name:skip}));
 await waitFor(()=>expect(api.planWorkspaceReplacement).toHaveBeenLastCalledWith(expect.any(String),expect.objectContaining({selected:[
  {pageId:before[0].id,matchIndex:0},{pageId:before[1].id,matchIndex:2},
 ]}),expect.any(Function)));
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
});

it('retries a reported match with remaining selections on other pages',async()=>{
 await open();
 const dialog=within(await enter());
 const basePlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementation(async(session:string,intent:WorkspaceReplacementIntent)=>{
  const plan:WorkspaceReplacementPlan=await basePlan(session,intent);
  if(!intent.selected)return plan;
  plan.pages[1].matches[0].selected=false;
  return {...plan,planId:'without-reported-match',selectedCount:1,affectedPageIds:[pages[0].id]};
 });
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'Longer text'}});
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 const preview=dialog.getByRole('button',{name:'Preview replacements'});
 await waitFor(()=>expect(preview).toBeEnabled());
 const basePreview=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement
  .mockRejectedValueOnce('invalid request: Could not replace text on page 2. The replacement does not fit. (Checked match 1.)')
  .mockImplementationOnce(async(...args:any[])=>({...await basePreview(...args),affectedPageIds:[pages[0].id]}));
 fireEvent.click(preview);
 fireEvent.click(await dialog.findByRole('button',{name:'Skip reported match 1 on page 2 and preview remaining matches'}));
 expect(await dialog.findByRole('combobox',{name:'Preview page'})).toHaveValue(pages[0].id);
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual([{pageId:pages[0].id,matchIndex:0}]);
 expect(dialog.getByRole('checkbox',{name:/Page 2, match 1/})).not.toBeChecked();
 expect(dialog.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
});
it('rechecks a changed selection and opens its comparison in one action',async()=>{
 await open();
 const dialog=within(await enter());
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'New'}});
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 const match=await dialog.findByRole('checkbox',{name:/Page 1, match 1/});
 fireEvent.click(match);
 const previewButton=dialog.getByRole('button',{name:'Preview replacements'});
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 const originalPlan=api.planWorkspaceReplacement.getMockImplementation()!;
 let finish!:()=>void;
 api.planWorkspaceReplacement.mockImplementationOnce(async(...args:any[])=>{
  await new Promise<void>(resolve=>{finish=resolve;});
  const response=await originalPlan(...args);
  response.pages[0].matches[0].selected=false;
  return {...response,planId:'checked-subset',selectedCount:1,affectedPageIds:[pages[1].id]};
 });
 const originalPreview=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementationOnce(async()=>({...await originalPreview(),affectedPageIds:[pages[1].id]}));
 expect(previewButton).toBeEnabled();
 fireEvent.click(previewButton);
 await waitFor(()=>expect(finish).toBeDefined());
 expect(match).not.toBeChecked();
 expect(apply).toBeDisabled();
 expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();
 finish();
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual([{pageId:pages[1].id,matchIndex:0}]);
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledWith('replacement-session','checked-subset',expect.any(Function));
 expect(dialog.getByRole('combobox',{name:'Preview page'})).toHaveValue(pages[1].id);
 expect(apply).toBeEnabled();
});
it('stops a check with Escape before progress arrives and keeps the draft ready to retry',async()=>{
 await open();
 const modal=await enter(),dialog=within(modal);
 const find=dialog.getByLabelText('Find text'),replace=dialog.getByLabelText('Replace with');
 fireEvent.change(replace,{target:{value:'New'}});
 const check=dialog.getByRole('button',{name:'Check matches'});
 const plan=api.planWorkspaceReplacement.getMockImplementation()!;
 let finish!:()=>void;
 api.planWorkspaceReplacement.mockImplementationOnce(async(...args:any[])=>{
  await new Promise<void>(resolve=>{finish=resolve;});
  return plan(...args);
 });
 fireEvent.click(check);
 await waitFor(()=>expect(finish).toBeDefined());
 expect(dialog.getByRole('button',{name:'Stop checking'})).toBeEnabled();
 expect(dialog.queryByRole('progressbar')).not.toBeInTheDocument();
 const cancellations=api.cancelWorkspaceReplacement.mock.calls.length;
 fireEvent.keyDown(replace,{key:'Escape'});
 expect(modal).toBeVisible();expect(find).toHaveFocus();expect(find).toHaveValue('Alpha');
 expect(replace).toHaveValue('New');expect(check).toBeDisabled();
 expect(dialog.getByText('Stopping check…')).toBeVisible();
 fireEvent.keyDown(find,{key:'Escape'});
 expect(modal).toBeVisible();
 await waitFor(()=>expect(api.cancelWorkspaceReplacement).toHaveBeenCalledTimes(cancellations+1));
 finish();
 await waitFor(()=>expect(check).toBeEnabled());
 expect(dialog.queryByRole('region',{name:'Replacement matches'})).not.toBeInTheDocument();
 expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
 expect(api.releaseWorkspaceReplacement).not.toHaveBeenCalled();
 fireEvent.click(check);
 await waitFor(()=>expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 fireEvent.keyDown(find,{key:'Escape'});
 expect(modal).not.toBeInTheDocument();
});
it.each(['button','Escape'])('stops a pending preview with %s, ignores its late result, and rechecks the same selection',async method=>{
 await open();
 const dialog=within(await enter());
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'New'}});
 const check=dialog.getByRole('button',{name:'Check matches'});
 const preview=dialog.getByRole('button',{name:'Preview replacements'});
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 const originalPlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementation(async(...args:any[])=>{
  const response=await originalPlan(...args);
  const intent=args[1];
  if(intent.selected===null)return response;
  response.pages[0].matches[0].selected=false;
  return {...response,selectedCount:1,affectedPageIds:[pages[1].id]};
 });
 fireEvent.click(check);
 const skipped=await dialog.findByRole('checkbox',{name:/Page 1, match 1/});
 fireEvent.click(skipped);
 fireEvent.click(check);
 await waitFor(()=>expect(preview).toBeEnabled());
 const originalPreview=api.previewWorkspaceReplacement.getMockImplementation()!;
 let finish!:()=>void;
 let report!:(progress:WorkspaceReplacementProgress)=>void;
 api.previewWorkspaceReplacement.mockImplementation(async()=>{
  const response=await originalPreview();
  return {...response,affectedPageIds:[pages[1].id]};
 });
 const previewSelection=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementationOnce(async(_session:string,_plan:string,progress:(event:WorkspaceReplacementProgress)=>void)=>{
  const response=await previewSelection();
  report=progress;
  await new Promise<void>(resolve=>{finish=resolve;});
  return response;
 });
 fireEvent.click(preview);
 await waitFor(()=>expect(finish).toBeDefined());
 expect(report).toBeTypeOf('function');
 report({completed:0,total:1});
 expect(await dialog.findByText('Prepared 0 of 1 PDF text edit')).toBeVisible();
 expect(dialog.getByRole('progressbar',{name:'PDF text edits prepared'})).toHaveValue(0);
 report({completed:1,total:5});
 report({completed:3,total:1});
 report({completed:1,total:1});
 report({completed:0,total:1});
 expect(await dialog.findByText('Prepared 1 of 1 PDF text edit')).toBeVisible();
 expect(dialog.getByRole('progressbar',{name:'PDF text edits prepared'})).toHaveValue(1);
 expect(dialog.queryByRole('button',{name:'Stop checking'})).not.toBeInTheDocument();
 const cancellations=api.cancelWorkspaceReplacement.mock.calls.length;
 if(method==='Escape')fireEvent.keyDown(dialog.getByLabelText('Replace with'),{key:'Escape'});
 else fireEvent.click(dialog.getByRole('button',{name:'Stop preview'}));
 report({completed:1,total:1});
 expect(dialog.getByLabelText('Find text')).toHaveFocus();
 expect(dialog.getByLabelText('Replace with')).toHaveValue('New');
 expect(skipped).not.toBeChecked();
 expect(check).toBeDisabled();
 await waitFor(()=>expect(api.cancelWorkspaceReplacement).toHaveBeenCalledTimes(cancellations+1));
 finish();
 await waitFor(()=>expect(check).toBeEnabled());
 expect(dialog.getByText('Preview stopped. Check matches again before previewing.')).toBeVisible();
 expect(dialog.queryByAltText('Page after replacement')).not.toBeInTheDocument();
 expect(dialog.queryByRole('progressbar')).not.toBeInTheDocument();
 expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
 expect(preview).toBeDisabled();
 expect(apply).toBeDisabled();
 expect(api.releaseWorkspaceReplacement).not.toHaveBeenCalled();
 fireEvent.click(check);
 await waitFor(()=>expect(preview).toBeEnabled());
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual([{pageId:pages[1].id,matchIndex:0}]);
 fireEvent.click(preview);
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 await waitFor(()=>expect(apply).toBeEnabled());
 expect(dialog.queryByRole('button',{name:'Review change for match 1 on page 1'})).not.toBeInTheDocument();
 expect(dialog.getByRole('button',{name:'Review change for match 1 on page 2'})).toBeEnabled();
});
it('opens a checked match on another page and waits for its comparison before enabling Apply',async()=>{
 await open();
 const dialog=within(await preview());
 const picker=dialog.getByRole('combobox',{name:'Preview page'});
 const previous=dialog.getByRole('button',{name:'Previous changed page'});
 const next=dialog.getByRole('button',{name:'Next changed page'});
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 expect(picker).toHaveFocus();
 expect(picker).toHaveValue(pages[0].id);
 expect(previous).toBeDisabled();
 expect(dialog.getByText('1 of 2')).toBeVisible();
 const marker=()=>dialog.queryByTestId('replacement-preview-marker');
 expect(marker()).toBeVisible();

 let finish!:(value:string)=>void;
 const raster=new Promise<string>(resolve=>{finish=resolve;});
 vi.mocked(nativeAdapter.renderPagePlan!).mockImplementation(()=>raster);
 const review=dialog.getByRole('button',{name:'Review change for match 1 on page 2'});
 review.focus();
 fireEvent.click(review);
 expect(picker).toHaveFocus();
 expect(picker).toHaveValue(pages[1].id);
 expect(dialog.getByRole('combobox',{name:'Preview area'})).toHaveValue('0');
 expect(next).toBeDisabled();
 expect(dialog.getByText('2 of 2')).toBeVisible();
 expect(dialog.getByText('Loading page preview…')).toBeVisible();
 expect(dialog.queryByAltText('Page before replacement')).not.toBeInTheDocument();
 expect(marker()).not.toBeInTheDocument();
 expect(apply).toBeDisabled();

 finish('data:image/png;base64,AQ');
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 expect(apply).toBeDisabled();
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 await waitFor(()=>expect(apply).toBeEnabled());
 expect(marker()).toBeVisible();
 expect(dialog.queryByText('Loading page preview…')).not.toBeInTheDocument();
 fireEvent.click(previous);
 expect(picker).toHaveValue(pages[0].id);
 expect(dialog.getByRole('combobox',{name:'Preview area'})).toHaveValue('');
 expect(apply).toBeDisabled();
});
it('marks only the visible original location on a cropped and rotated page',async()=>{
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Rotate'}));
 fireEvent.click(screen.getByRole('button',{name:'Crop page…'}));
 const crop=within(screen.getByRole('dialog',{name:'Crop page'}));
 fireEvent.change(crop.getByLabelText('Left margin (pt)'),{target:{value:'20'}});
 fireEvent.change(crop.getByLabelText('Top margin (pt)'),{target:{value:'40'}});
 fireEvent.click(crop.getByRole('button',{name:'Preview crop'}));
 fireEvent.load(await crop.findByAltText('Cropped page preview'));
 const applyCrop=crop.getByRole('button',{name:'Apply crop'});
 await waitFor(()=>expect(applyCrop).toBeEnabled());
 fireEvent.click(applyCrop);

 const dialog=within(await preview());
 const toggle=dialog.getByRole('checkbox',{name:'Show match locations'});
 expect(toggle).toBeChecked();
 const before=dialog.getByAltText('Page before replacement');
 const after=dialog.getByAltText('Page after replacement');
 const marker=dialog.getByTestId('replacement-preview-marker');
 expect(before.parentElement).toContainElement(marker);
 expect(after.parentElement).not.toContainElement(marker);
 expect(parseFloat(marker.style.left)).toBeCloseTo(100*328/380);
 expect(parseFloat(marker.style.top)).toBe(0);
 expect(parseFloat(marker.style.width)).toBeCloseTo(100*12/380);
 expect(parseFloat(marker.style.height)).toBeCloseTo(100*20/260);
 const area=dialog.getByRole('combobox',{name:'Preview area'});
 expect(area).toHaveValue('');
 const renders=vi.mocked(nativeAdapter.renderPagePlan!).mock.calls.length;
 fireEvent.click(dialog.getByRole('button',{name:'Review change for match 1 on page 1'}));
 expect(area).toHaveValue('0');
 expect(before.style.width).toBe(after.style.width);
 expect(before.style.left).toBe(after.style.left);
 expect(before.style.top).toBe(after.style.top);
 expect(parseFloat(before.style.width)).toBeGreaterThan(100);
 expect(parseFloat(marker.style.left)).toBeGreaterThan(0);
 expect(parseFloat(marker.style.left)).toBeLessThan(100);
 expect(dialog.getByRole('button',{name:'Apply replacements'})).toBeEnabled();
 fireEvent.change(area,{target:{value:''}});
 expect(before.style.width).toBe('');
 expect(vi.mocked(nativeAdapter.renderPagePlan!).mock.calls.length).toBe(renders);
 fireEvent.click(toggle);
 expect(dialog.queryByTestId('replacement-preview-marker')).not.toBeInTheDocument();
 expect(dialog.getByRole('button',{name:'Apply replacements'})).toBeEnabled();
});
it('reuses recently viewed comparison images and releases them when leaving the preview',async()=>{
 vi.mocked(nativeAdapter.openPdf).mockReset().mockResolvedValue({id:'replacement-source',name:'Original.pdf',pages:[size,size,size]});
 const buildPreview=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementation(async()=>{
  const candidate=await buildPreview();
  candidate.result.sources[0].document.pages.push({...size});
  return candidate;
 });
 await open();
 const renderPage=vi.mocked(nativeAdapter.renderPagePlan!);
 let serial=0;
 renderPage.mockImplementation(async()=>`blob:comparison-${++serial}`);
 const revoke=vi.fn();
 vi.stubGlobal('URL',Object.assign(class extends URL {},{revokeObjectURL:revoke}));
 const dialog=within(await preview());
 const page=dialog.getByRole('combobox',{name:'Preview page'});
 const before=dialog.getByAltText('Page before replacement').getAttribute('src');
 const after=dialog.getByAltText('Page after replacement').getAttribute('src');
 fireEvent.change(page,{target:{value:pages[1].id}});
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(dialog.getByAltText('Page after replacement'));
 const renders=renderPage.mock.calls.length;
 fireEvent.change(page,{target:{value:pages[0].id}});
 const returnedBefore=await dialog.findByAltText('Page before replacement');
 expect(renderPage).toHaveBeenCalledTimes(renders);
 expect(returnedBefore).toHaveAttribute('src',before);
 expect(dialog.getByAltText('Page after replacement')).toHaveAttribute('src',after);
 expect(revoke).not.toHaveBeenCalled();
 expect(dialog.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 fireEvent.load(returnedBefore);
 fireEvent.load(dialog.getByAltText('Page after replacement'));
 expect(dialog.getByRole('button',{name:'Apply replacements'})).toBeEnabled();

 fireEvent.change(page,{target:{value:pages[2].id}});
 await dialog.findByAltText('Page before replacement');
 expect(renderPage).toHaveBeenCalledTimes(renders+2);
 expect(revoke.mock.calls.map(([url])=>url)).toEqual(['blob:comparison-3','blob:comparison-4']);
 fireEvent.change(page,{target:{value:pages[1].id}});
 await dialog.findByAltText('Page before replacement');
 expect(renderPage).toHaveBeenCalledTimes(renders+4);
 expect(revoke.mock.calls.map(([url])=>url).slice(2)).toEqual(['blob:comparison-1','blob:comparison-2']);

 fireEvent.click(dialog.getByRole('button',{name:'Back to matches'}));
 await waitFor(()=>expect(revoke.mock.calls.map(([url])=>url).sort()).toEqual([
  'blob:comparison-1','blob:comparison-2','blob:comparison-3','blob:comparison-4',
  'blob:comparison-5','blob:comparison-6','blob:comparison-7','blob:comparison-8',
 ]));
});
it.each(['render','decode'])('retries a %s failure without replacing the checked preview',async failure=>{
 await open();
 const dialog=within(await preview());
 const area=dialog.getByRole('combobox',{name:'Preview area'});
 const page=dialog.getByRole('combobox',{name:'Preview page'});
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 const renderPage=vi.mocked(nativeAdapter.renderPagePlan!);
 fireEvent.click(dialog.getByRole('radio',{name:'After'}));
 if(failure==='render')renderPage.mockRejectedValueOnce(new Error('Raster unavailable'));
 fireEvent.click(dialog.getByRole('button',{name:'Review change for match 1 on page 2'}));
 if(failure==='decode')fireEvent.error(await dialog.findByAltText('Page after replacement'));
 expect(await dialog.findByRole('alert')).toHaveTextContent('The page preview could not be');
 expect(apply).toBeDisabled();
 const renders=renderPage.mock.calls.length;
 fireEvent.click(dialog.getByRole('button',{name:'Retry page preview'}));
 expect(page).toHaveFocus();
 expect(page).toHaveValue(pages[1].id);
 expect(area).toHaveValue('0');
 expect(dialog.getByRole('radio',{name:'After'})).toBeChecked();
 expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
 const after=await dialog.findByAltText('Page after replacement');
 fireEvent.load(after);
 expect(apply).toBeDisabled();
 fireEvent.load(dialog.getByAltText('Page before replacement'));
 expect(apply).toBeEnabled();
 expect(renderPage).toHaveBeenCalledTimes(renders+2);
 expect(api.planWorkspaceReplacement).toHaveBeenCalledTimes(1);
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(1);
 fireEvent.click(apply);
 await waitFor(()=>expect(api.applyWorkspaceReplacement).toHaveBeenCalledWith('replacement-session','replacement-preview'));
});
it('shows either side at the same match position without rerendering or weakening Apply',async()=>{
 await open();
 const dialog=within(await preview());
 fireEvent.click(dialog.getByRole('button',{name:'Next checked match'}));
 const before=dialog.getByAltText('Page before replacement');
 const after=dialog.getByAltText('Page after replacement');
 const area=dialog.getByRole('combobox',{name:'Preview area'});
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 const renders=vi.mocked(nativeAdapter.renderPagePlan!).mock.calls.length;
 expect(dialog.getByRole('radio',{name:'Both'})).toBeChecked();
 fireEvent.click(dialog.getByRole('radio',{name:'Before'}));
 expect(before).toBeVisible();
 expect(after).not.toBeVisible();
 fireEvent.click(dialog.getByRole('radio',{name:'After'}));
 expect(before).not.toBeVisible();
 expect(after).toBeVisible();
 expect(before.style.cssText).toBe(after.style.cssText);
 expect(area).toHaveValue('0');
 expect(apply).toBeEnabled();
 expect(vi.mocked(nativeAdapter.renderPagePlan!).mock.calls.length).toBe(renders);
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(1);

 fireEvent.click(dialog.getByRole('button',{name:'Next checked match'}));
 expect(dialog.getByRole('radio',{name:'After'})).toBeChecked();
 const nextAfter=await dialog.findByAltText('Page after replacement');
 fireEvent.load(nextAfter);
 expect(nextAfter).toBeVisible();
 expect(apply).toBeDisabled();
 fireEvent.load(dialog.getByAltText('Page before replacement'));
 expect(apply).toBeEnabled();
 fireEvent.click(dialog.getByRole('radio',{name:'Both'}));
 expect(dialog.getByAltText('Page before replacement')).toBeVisible();
 expect(nextAfter).toBeVisible();
});
it('keeps unchanged matches selected but skips them when reviewing edits',async()=>{
 const originalPlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementationOnce(async(...args:any[])=>{
  const response=await originalPlan(...args);
  const first=response.pages[0].matches[0];
  response.pages[0].matches.push({...first,matchIndex:1,rects:[{x:80,y:110,width:30,height:12}],unchanged:true});
  return {...response,selectedCount:3};
 });
 await open();
 const dialog=within(await preview());
 const unchanged=dialog.getByRole('checkbox',{name:/Page 1, match 2.*Already matches replacement/});
 expect(unchanged).toBeChecked();
 expect(dialog.queryByRole('button',{name:'Review change for match 2 on page 1'})).not.toBeInTheDocument();
 expect(dialog.queryByRole('option',{name:'Match 2 detail'})).not.toBeInTheDocument();
 const next=dialog.getByRole('button',{name:'Next checked match'});
 fireEvent.click(next);
 expect(dialog.getByText('Match 1 of 2')).toBeVisible();
 fireEvent.click(next);
 expect(dialog.getByRole('combobox',{name:'Preview page'})).toHaveValue(pages[1].id);
 expect(dialog.getByText('Match 2 of 2')).toBeVisible();
});
it('steps through the checked details in order and reuses the current page images',async()=>{
 const originalPlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementationOnce(async(...args:any[])=>{
  const response=await originalPlan(...args);
  const first=response.pages[0].matches[0];
  response.pages[0].matches.push({...first,matchIndex:1,rects:[{x:80,y:110,width:30,height:12}]});
  return {...response,selectedCount:3};
 });
 await open();
 const dialog=within(await preview());
 const next=dialog.getByRole('button',{name:'Next checked match'});
 const previous=dialog.getByRole('button',{name:'Previous checked match'});
 const page=dialog.getByRole('combobox',{name:'Preview page'});
 const area=dialog.getByRole('combobox',{name:'Preview area'});
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 expect(previous).toBeDisabled();
 const renders=vi.mocked(nativeAdapter.renderPagePlan!).mock.calls.length;
 fireEvent.click(next);
 expect(area).toHaveValue('0');
 expect(dialog.getByText('Match 1 of 3')).toBeVisible();
 fireEvent.click(next);
 expect(area).toHaveValue('1');
 expect(dialog.getByText('Match 2 of 3')).toBeVisible();
 expect(vi.mocked(nativeAdapter.renderPagePlan!).mock.calls.length).toBe(renders);
 expect(apply).toBeEnabled();

 next.focus();
 fireEvent.click(next);
 expect(page).toHaveValue(pages[1].id);
 expect(area).toHaveValue('0');
 expect(dialog.getByText('Match 3 of 3')).toBeVisible();
 expect(next).toBeDisabled();
 expect(page).toHaveFocus();
 expect(apply).toBeDisabled();
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 expect(apply).toBeEnabled();
 fireEvent.click(previous);
 expect(page).toHaveValue(pages[0].id);
 expect(area).toHaveValue('1');
 expect(dialog.getByText('Match 2 of 3')).toBeVisible();
});
it('unchecks the reviewed match and previews the remaining selection without reusing a candidate',async()=>{
 await open();
 const dialog=within(await preview());
 const apply=dialog.getByRole('button',{name:'Apply replacements'});
 fireEvent.click(dialog.getByRole('button',{name:'Next checked match'}));
 expect(dialog.getByText('Match 1 of 2')).toBeVisible();
 const originalPlan=api.planWorkspaceReplacement.getMockImplementation()!;
 let finish!:()=>void;
 api.planWorkspaceReplacement.mockImplementationOnce(async(...args:any[])=>{
  await new Promise<void>(resolve=>{finish=resolve;});
  const response=await originalPlan(...args);
  response.pages[0].matches[0].selected=false;
  return {...response,planId:'after-skip',selectedCount:1,affectedPageIds:[pages[1].id]};
 });
 const originalPreview=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementationOnce(async()=>{
  const response=await originalPreview();
  response.result.sources[0].document.id='candidate-after-skip';
  return {...response,previewId:'preview-after-skip',affectedPageIds:[pages[1].id]};
 });
 fireEvent.click(dialog.getByRole('button',{name:'Uncheck this match and preview again'}));
 await waitFor(()=>expect(finish).toBeDefined());
 expect(apply).toBeDisabled();
 expect(dialog.queryByAltText('Page after replacement')).not.toBeInTheDocument();
 expect(dialog.getByRole('checkbox',{name:/Page 1, match 1/})).not.toBeChecked();
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(1);
 finish();
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual([{pageId:pages[1].id,matchIndex:0}]);
 expect(api.previewWorkspaceReplacement).toHaveBeenLastCalledWith('replacement-session','after-skip',expect.any(Function));
 expect(dialog.getByRole('combobox',{name:'Preview page'})).toHaveValue(pages[1].id);
 expect(dialog.getByRole('combobox',{name:'Preview area'})).toHaveValue('0');
 expect(apply).toBeEnabled();
 fireEvent.click(dialog.getByRole('button',{name:'Uncheck this match'}));
 expect(dialog.getByText('2 matches · 0 selected · 0 blocked')).toBeVisible();
 expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 expect(apply).toBeDisabled();
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(2);
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
});
it('keeps an unfinished replacement draft with its own tab',async()=>{
 await open();
 fireEvent.keyDown(window,{key:'h',ctrlKey:true});
 const first=within(await screen.findByRole('dialog',{name:'Replace text'}));
 fireEvent.change(first.getByLabelText('Find text'),{target:{value:'Typed in Replace'}});
 fireEvent.change(first.getByLabelText('Replace with'),{target:{value:'First tab draft'}});
 fireEvent.click(first.getByRole('checkbox',{name:'Match case'}));
 fireEvent.change(first.getByLabelText('Search in'),{target:{value:'range'}});
 fireEvent.change(first.getByLabelText('Page range'),{target:{value:'2'}});
 fireEvent.click(first.getByRole('button',{name:'Cancel'}));

 fireEvent.click(screen.getByRole('button',{name:'Open'}));
 await screen.findByRole('tab',{name:'Other.pdf',selected:true});
 fireEvent.keyDown(window,{key:'h',ctrlKey:true});
 const other=within(await screen.findByRole('dialog',{name:'Replace text'}));
 expect(other.getByLabelText('Find text')).toHaveValue('');
 expect(other.getByLabelText('Replace with')).toHaveValue('');
 fireEvent.change(other.getByLabelText('Find text'),{target:{value:'Other query'}});
 fireEvent.change(other.getByLabelText('Replace with'),{target:{value:'Other tab draft'}});
 fireEvent.click(other.getByRole('button',{name:'Cancel'}));
 fireEvent.click(screen.getByRole('tab',{name:'Original.pdf'}));
 fireEvent.keyDown(window,{key:'h',ctrlKey:true});

 const reopened=within(await screen.findByRole('dialog',{name:'Replace text'}));
 expect(reopened.getByLabelText('Find text')).toHaveValue('Typed in Replace');
 expect(reopened.getByLabelText('Replace with')).toHaveValue('First tab draft');
 expect(reopened.getByRole('checkbox',{name:'Match case'})).toBeChecked();
 expect(reopened.getByLabelText('Page range')).toHaveValue('2');
 expect(api.planWorkspaceReplacement).not.toHaveBeenCalled();
});
it('reuses the draft after Apply and discards match indexes from the old content',async()=>{
 await open();
 const dialog=within(await enter());
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'New'}});
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 fireEvent.click(dialog.getByRole('checkbox',{name:/Page 1, match 1/}));
 const plan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementationOnce(async (...args:any[])=>{
  const response=await plan(...args);
  response.pages[0].matches[0].selected=false;
  return {...response,selectedCount:1,affectedPageIds:[pages[1].id]};
 });
 fireEvent.click(dialog.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(dialog.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({selected:[{pageId:pages[1].id,matchIndex:0}]});
 const previewSelection=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementationOnce(async()=>({...await previewSelection(),affectedPageIds:[pages[1].id]}));
 fireEvent.click(dialog.getByRole('button',{name:'Preview replacements'}));
 fireEvent.load(await dialog.findByAltText('Page before replacement'));
 fireEvent.load(await dialog.findByAltText('Page after replacement'));
 fireEvent.click(dialog.getByRole('button',{name:'Apply replacements'}));
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Replace text'})).not.toBeInTheDocument());
 fireEvent.keyDown(window,{key:'h',ctrlKey:true});

 const reopened=within(await screen.findByRole('dialog',{name:'Replace text'}));
 expect(reopened.getByLabelText('Find text')).toHaveValue('Alpha');
 expect(reopened.getByLabelText('Replace with')).toHaveValue('New');
 expect(reopened.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 const check=reopened.getByRole('button',{name:'Check matches'});
 await waitFor(()=>expect(check).toBeEnabled());
 fireEvent.click(check);
 await waitFor(()=>expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({selected:null,replacement:'New'}));
 expect(api.beginWorkspaceReplacement.mock.lastCall?.[0]).toEqual(currentPages());
});
it('applies one batch and checks the updated pages with every new match unchecked',async()=>{
 await open();
 const previous=await preview();
 const dialog=within(previous);
 const originalPlan=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementationOnce(async(session:string,intent:WorkspaceReplacementIntent)=>{
  const response:WorkspaceReplacementPlan=await originalPlan(session,intent);
  response.pages.forEach(page=>page.matches.forEach(match=>{match.selected=false;}));
  return {...response,planId:'unchecked-fresh-plan',selectedCount:0,affectedPageIds:[],canApply:false};
 });
 fireEvent.click(dialog.getByRole('button',{name:'Apply and check remaining matches'}));
 await waitFor(()=>expect(previous).not.toBeInTheDocument());
 const next=within(await screen.findByRole('dialog',{name:'Replace text'}));
 expect(await next.findByText('2 matches · 0 selected · 0 blocked')).toBeVisible();
 expect(api.beginWorkspaceReplacement).toHaveBeenCalledTimes(2);
 expect(api.beginWorkspaceReplacement.mock.lastCall?.[0]).toEqual(currentPages());
 expect(currentPages().every((page:PagePlan)=>page.sourceId==='replacement-candidate')).toBe(true);
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({query:'Alpha',replacement:'New',selected:[]});
 expect(next.getByRole('checkbox',{name:/Page 1, match 1/})).not.toBeChecked();
 expect(next.getByRole('checkbox',{name:/Page 2, match 1/})).not.toBeChecked();
 expect(next.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 expect(next.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledTimes(1);
 expect(api.applyWorkspaceReplacement).toHaveBeenCalledTimes(1);
});
it('limits a new check to the current page occurrence and clears the old checks',async()=>{
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Duplicate'}));
 fireEvent.keyDown(window,{key:'h',ctrlKey:true});
 const dialog=await screen.findByRole('dialog',{name:'Replace text'}),scope=within(dialog).getByRole('combobox',{name:'Search in'});
 fireEvent.change(within(dialog).getByLabelText('Find text'),{target:{value:'Alpha'}});
 fireEvent.change(within(dialog).getByLabelText('Replace with'),{target:{value:'New'}});
 const check=within(dialog).getByRole('button',{name:'Check matches'});
 await waitFor(()=>expect(check).toBeEnabled());fireEvent.click(check);
 await within(dialog).findByText('3 matches · 3 selected · 0 blocked');
 fireEvent.click(within(dialog).getByRole('checkbox',{name:/Page 1, match 1/}));
 const activePage=pages[1].id;
 api.planWorkspaceReplacement.mockImplementationOnce(async(_session:string,intent:any)=>({
  planId:'page-plan',query:intent.query,replacement:intent.replacement,options:intent.options,
  pages:[{pageId:activePage,matches:[{matchIndex:0,overlayId:null,rects:[],selected:true,blocker:null}]}],
  selectedCount:1,blockedCount:0,affectedPageIds:[activePage],batchBlocker:null,canApply:true,
 }));
 fireEvent.change(scope,{target:{value:'current'}});
 expect(within(dialog).getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 fireEvent.click(check);
 expect(await within(dialog).findByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
 expect(within(dialog).getAllByRole('checkbox',{name:/match \d/})).toHaveLength(1);
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({scopePageId:activePage,selected:null,replacement:'New'});
});
it('validates a disjoint page range and checks only the named occurrences',async()=>{
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Duplicate'}));
 fireEvent.keyDown(window,{key:'h',ctrlKey:true});
 const dialog=await screen.findByRole('dialog',{name:'Replace text'}),scope=within(dialog).getByRole('combobox',{name:'Search in'});
 fireEvent.change(within(dialog).getByLabelText('Find text'),{target:{value:'Alpha'}});
 fireEvent.change(within(dialog).getByLabelText('Replace with'),{target:{value:'New'}});
 fireEvent.change(scope,{target:{value:'range'}});
 const range=within(dialog).getByRole('textbox',{name:'Page range'});
 const check=within(dialog).getByRole('button',{name:'Check matches'});
 fireEvent.change(range,{target:{value:'1,4'}});
 expect(check).toBeDisabled();
 expect(await within(dialog).findByRole('alert')).toHaveTextContent('between 1 and 3');
 expect(api.planWorkspaceReplacement).not.toHaveBeenCalled();
 const selected=[pages[0].id,pages[2].id];
 api.planWorkspaceReplacement.mockImplementationOnce(async(_session:string,intent:any)=>({
  planId:'range-plan',query:intent.query,replacement:intent.replacement,options:intent.options,
  pages:selected.map(pageId=>({pageId,matches:[{matchIndex:0,overlayId:null,rects:[],selected:true,blocker:null}]})),
  selectedCount:2,blockedCount:0,affectedPageIds:selected,batchBlocker:null,canApply:true,
 }));
 fireEvent.change(range,{target:{value:'1,3-'}});
 await waitFor(()=>expect(check).toBeEnabled());fireEvent.click(check);
 expect(await within(dialog).findByRole('checkbox',{name:/Page 3, match 1/})).toBeChecked();
 expect(within(dialog).queryByRole('checkbox',{name:/Page 2, match/})).not.toBeInTheDocument();
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({scopePageIds:selected,selected:null,replacement:'New'});
});
it('locates a blocked match without editing and restores the Replace draft when reopened',async()=>{
 api.planWorkspaceReplacement.mockImplementationOnce(async(_session:string,intent:any)=>({
  planId:'blocked-plan',query:intent.query,replacement:intent.replacement,options:intent.options,
  pages:[{pageId:pages[1].id,matches:[{matchIndex:0,overlayId:null,rects:[{x:70,y:142,width:63,height:12}],selected:true,blocker:'This match spans separate PDF text objects.'}]}],
  selectedCount:1,blockedCount:1,affectedPageIds:[],batchBlocker:null,canApply:false,
 }));
 await open();const before=currentPages(),dialog=await enter();
 fireEvent.change(within(dialog).getByLabelText('Replace with'),{target:{value:'New words'}});
 fireEvent.click(within(dialog).getByRole('button',{name:'Check matches'}));
 expect(await within(dialog).findByText('This match spans separate PDF text objects.')).toBeVisible();
 fireEvent.click(within(dialog).getByRole('button',{name:'Go to match 1 on page 2'}));
 expect(screen.queryByRole('dialog',{name:'Replace text'})).not.toBeInTheDocument();
 expect(JSON.parse(screen.getByTestId('navigation').textContent!)).toMatchObject({pageId:before[1].id,rect:{x:70,y:142,width:63,height:12}});
 expect(currentPages()).toEqual(before);
 expect(screen.queryByLabelText('Unsaved changes')).not.toBeInTheDocument();
 await waitFor(()=>expect(api.releaseWorkspaceReplacement).toHaveBeenCalledWith('replacement-session'));
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 fireEvent.keyDown(window,{key:'h',ctrlKey:true});
 const reopened=await screen.findByRole('dialog',{name:'Replace text'});
 expect(within(reopened).getByLabelText('Find text')).toHaveValue('Alpha');
 expect(within(reopened).getByLabelText('Replace with')).toHaveValue('New words');
 expect(within(reopened).getByRole('button',{name:'Preview replacements'})).toBeDisabled();
});
it.each([true,false])('rechecks a refused replacement after navigating to its PDF match (match identified: %s)',async identified=>{
 await open();
 const before=currentPages(), dialog=within(await enter());
 fireEvent.change(dialog.getByLabelText('Replace with'),{target:{value:'Longer text'}});
 const check=dialog.getByRole('button',{name:'Check matches'});
 await waitFor(()=>expect(check).toBeEnabled());
 fireEvent.click(check);
 const preview=dialog.getByRole('button',{name:'Preview replacements'});
 await waitFor(()=>expect(preview).toBeEnabled());
 const refusal='Could not replace text on page 2. The replacement does not fit.';
 api.previewWorkspaceReplacement.mockRejectedValueOnce(`invalid request: ${refusal}${identified?' (Checked match 1.)':''}`);
 fireEvent.click(preview);
 expect(await dialog.findByRole('alert')).toHaveTextContent(refusal);
 fireEvent.click(dialog.getByRole('button',{name:'Go to match 1 on page 2'}));
 expect(screen.queryByRole('dialog',{name:'Replace text'})).not.toBeInTheDocument();
 expect(currentPages()).toEqual(before);
 expect(JSON.parse(screen.getByTestId('navigation').textContent!)).toMatchObject({pageId:before[1].id});

 fireEvent.keyDown(window,{key:'h',ctrlKey:true});
 const reopened=within(await screen.findByRole('dialog',{name:'Replace text'}));
 expect(await reopened.findByText(/Could not replace text on page 2/)).toHaveTextContent(refusal);
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({replacement:'Longer text',selected:before.map((page:PagePlan)=>({pageId:page.id,matchIndex:0}))});
 expect(reopened.getByRole('button',{name:'Review checked matches on page 2'})).toBeEnabled();
 expect(!!reopened.queryByRole('button',{name:/Skip reported match 1 on page 2/})).toBe(identified);
 expect(api.previewWorkspaceReplacement).toHaveBeenCalledOnce();
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
});
it.each(['single','keyboard split match','keyboard split and regular matches','direct checked matches','keyboard multiline','keyboard multiline with Unicode line separator','keyboard multiline with Unicode paragraph separator','keyboard multiline across pages','keyboard multiline across paragraphs','keyboard multiline across paragraphs after refusal','font recovery button','font recovery shortcut','font recovery with multiple groups','font recovery across text pieces','font recovery anchored to a later match','font recovery filtered to a page','partial suggestion','highlight suggestion refusal','wrong inspected pieces','exact inspection refused','mixed formatting','bad mapping','selected matches','later match omitted from suggestion','selected matches then duplicate','different paragraphs','preview refused','batch preview refused','reported preview refused','back to replace','within checked paragraph','edit during setup','stop setup','escape setup','repeat stop setup','resume after apply','apply and continue','retain same-page matches','retain split same-page matches','retry retained same-page matches','revise replacement before retrying retained matches'])('opens only verified occurrences in one paragraph (%s)',async mode=>{
 const duplicate=mode==='selected matches then duplicate';
 const laterOmitted=mode==='later match omitted from suggestion';
 const back=mode==='back to replace';
 const retainSplit=mode==='retain split same-page matches';
 const reviseRetained=mode==='revise replacement before retrying retained matches';
 const retryRetained=mode==='retry retained same-page matches'||reviseRetained;
 const retainSamePage=mode==='retain same-page matches'||retainSplit||retryRetained;
 const continueAfterApply=mode==='apply and continue'||retainSamePage;
 const afterApply=mode==='resume after apply'||continueAfterApply;
 const acrossPages=mode==='keyboard multiline across pages';
 const acrossParagraphs=mode.startsWith('keyboard multiline across paragraphs');
 const refusedFirst=mode.endsWith('after refusal');
 const scoped=mode==='within checked paragraph'||afterApply||acrossPages||acrossParagraphs;
 const includeFirstPage=scoped&&!acrossParagraphs;
 const previewRefused=mode.endsWith('preview refused');
 const direct=mode==='direct checked matches';
 const splitWithRegular=mode==='keyboard split and regular matches';
 const multiline=mode.startsWith('keyboard multiline');
 const fontRecovery=mode.startsWith('font recovery');
 const multipleFontGroups=mode==='font recovery with multiple groups';
 const laterFontMatch=mode==='font recovery anchored to a later match';
 const sameParagraphFontRuns=mode==='font recovery across text pieces'||laterFontMatch;
 const multipleFontPages=mode==='font recovery filtered to a page';
 const canApply=previewRefused||direct;
 const reported=mode==='reported preview refused';
 const batch=direct||splitWithRegular||multiline||mode==='selected matches'||laterOmitted||duplicate||mode==='different paragraphs'||mode==='batch preview refused'||reported||back||scoped;
 const badMapping=mode==='bad mapping';
 const inspectRefused=mode==='exact inspection refused';
 const wrongInspected=mode==='wrong inspected pieces';
 const highlighted=mode==='highlight suggestion refusal';
 const partial=mode==='partial suggestion'||highlighted||inspectRefused||wrongInspected;
 const mixed=mode==='mixed formatting';
 const lineBreak=mode.endsWith('Unicode line separator')?'\u2028':mode.endsWith('Unicode paragraph separator')?'\u2029':'\n';
 const replacement=multiline?`New${lineBreak}text`:mixed?'Alpha new Beta':'New text';
 const text='Alpha Beta Alpha Beta Alpha Beta';
 const fixture=styledEditorFixture();
 const selection={...fixture,text,objectIndices:[0,1],
  runs:mixed?[{text:'Alpha ',styleId:0},{text:text.slice(6),styleId:1}]:[{text,styleId:0}],
  styles:mixed?fixture.styles:[{...fixture.styles[0],objectIndices:[0,1],...(highlighted?{backgroundColor:'#FFFF00'}:{})}],
 };
 const split=fontRecovery?22:laterOmitted?17:6;
 const runs=[{objectIndex:0,text:text.slice(0,split),fontName:'Helvetica',fontSize:12,bounds:{x:30,y:40,width:30,height:12},supported:true},
  {objectIndex:1,text:text.slice(split),fontName:'Helvetica',fontSize:12,bounds:{x:60,y:40,width:140,height:12},supported:true},
  {objectIndex:2,text:'Alpha Beta',fontName:'Helvetica',fontSize:12,bounds:{x:30,y:140,width:70,height:12},supported:true}];
 const listRuns=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'listOccurrenceTextRuns').mockResolvedValue({runs});
 const suggestedText=laterOmitted?text.slice(0,split).trimEnd():'Alpha';
 const suggest=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'suggestOccurrenceStyledParagraph').mockResolvedValue(partial||laterOmitted?
  {...selection,text:suggestedText,objectIndices:[0],runs:[{text:suggestedText,styleId:0}],styles:[{...fixture.styles[0],objectIndices:[0]}]}:selection);
 if(highlighted)suggest.mockRejectedValueOnce('invalid request: Select all text covered by the highlight.');
 const inspect=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'inspectOccurrenceStyledParagraph').mockResolvedValue(wrongInspected?
  {...selection,objectIndices:[0,2]}:selection);
 if(inspectRefused)inspect.mockRejectedValue(new Error('The matching pieces could not be reflowed together.'));
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'mapParagraphDraft').mockImplementation(async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>({
  sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:sourceText.length,
  paragraphStart:anchorIndex===0?0:badMapping?0:split,paragraphEnd:anchorIndex===0?split:badMapping?26:32,
 }));
 const blocker=fontRecovery?'The original font cannot encode U+03A9 (Ω).':multiline?'This replacement needs paragraph layout.':'This match spans separate PDF text objects.';
 const match={matchIndex:0,overlayId:null,rects:[{x:30,y:40,width:63,height:12}],selected:true,blocker:canApply||(scoped&&!retainSplit)||laterOmitted?null:blocker,
  paragraphSpans:laterOmitted?[{objectIndex:0,start:0,end:10}]:[{objectIndex:0,start:0,end:6},{objectIndex:1,start:0,end:4}]};
 const secondSpans=laterOmitted?[{objectIndex:0,start:11,end:split},{objectIndex:1,start:0,end:21-split}]
  :[mode==='different paragraphs'?{objectIndex:2,start:0,end:10}:{objectIndex:1,start:5,end:15}];
 const fontMatches=[
  {...match,blockerCode:'missingFontCharacter',paragraphSpans:[{objectIndex:0,start:0,end:10}]},
  {...match,matchIndex:1,blockerCode:'missingFontCharacter',paragraphSpans:[{objectIndex:0,start:11,end:21}]},
  {...match,matchIndex:2,blocker:sameParagraphFontRuns?blocker:null,
   ...(sameParagraphFontRuns?{blockerCode:'missingFontCharacter'}:{}),paragraphSpans:[{objectIndex:1,start:0,end:10}]},
  ...(multipleFontGroups||sameParagraphFontRuns?[{...match,matchIndex:3,blockerCode:'missingFontCharacter',paragraphSpans:[{objectIndex:2,start:0,end:10}]}]:[]),
 ];
 const paragraphMatches=fontRecovery?(laterFontMatch?[fontMatches[3],...fontMatches.slice(0,3)].map((row,matchIndex)=>({...row,matchIndex})):fontMatches):batch?[match,{...match,matchIndex:1,blocker:(scoped&&!retainSplit)||laterOmitted?blocker:null,paragraphSpans:secondSpans},
  {...match,matchIndex:2,selected:false,blocker:null,paragraphSpans:[{objectIndex:1,start:22-split,end:32-split}]}]:[match];
 const matches=splitWithRegular?[{...match,blocker:null,paragraphSpans:[{objectIndex:2,start:0,end:10}]},...paragraphMatches]
  .map((row,matchIndex)=>({...row,matchIndex})):paragraphMatches;
 const survivor='1'.repeat(64),ambiguous='2'.repeat(64),edited='3'.repeat(64);
 const scopedMatches=[...matches.map(row=>retainSamePage&&row.matchIndex===1?{...row,
  ...(retainSplit?{paragraphSpans:[{objectIndex:1,start:5,end:10},{objectIndex:2,start:0,end:5}],matchIdentity:{key:edited,objectIndices:[1,2]}}:{matchIdentity:{key:edited,objectIndex:1}}),
 }:row),{...match,matchIndex:3,blocker:null,paragraphSpans:retainSplit?[{objectIndex:2,start:5,end:10},{objectIndex:3,start:0,end:5}]:[{objectIndex:2,start:0,end:10}],
  ...(retainSamePage?{matchIdentity:retainSplit?{key:survivor,objectIndices:[2,3]}:{key:survivor,objectIndex:2}}:{})},
  ...(retainSamePage?[
   {...match,matchIndex:4,blocker:null,paragraphSpans:[{objectIndex:2,start:11,end:21}],matchIdentity:{key:ambiguous,objectIndex:2}},
  ]:[]),
 ];
 const planResponse=async(_session:string,intent:any)=>({
  planId:'blocked-plan',query:intent.query,replacement:intent.replacement,options:intent.options,
  pages:[
   ...(includeFirstPage?[{pageId:pages[0].id,matches:[{...match,blocker:null}]}]:[]),
   {pageId:pages[1].id,matches:(scoped?scopedMatches:matches).map(row=>({...row,selected:intent.selected==null||intent.selected.some((id:any)=>id.pageId===pages[1].id&&id.matchIndex===row.matchIndex)}))},
   ...(multipleFontPages?[{pageId:pages[0].id,matches:[{...matches[0]}]}]:[]),
  ],
  selectedCount:intent.selected?.length??(scoped?scopedMatches.length+Number(includeFirstPage):matches.length+Number(multipleFontPages)),blockedCount:fontRecovery?(sameParagraphFontRuns?4:multipleFontGroups||multipleFontPages?3:2):canApply?0:1,affectedPageIds:canApply?[pages[1].id]:[],batchBlocker:null,canApply,
 });
 api.planWorkspaceReplacement.mockImplementationOnce(planResponse);
 const preview=afterApply?vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'previewStyledParagraphOccurrence').mockResolvedValue({
  document:{id:'replacement-candidate',name:'Paragraph candidate',pages:[size,size]},pageIndices:[0,1],
 }):null;
 await open();const before=currentPages(),dialog=await enter();
 fireEvent.change(within(dialog).getByLabelText('Find text'),{target:{value:'Alpha Beta'}});
 fireEvent.change(within(dialog).getByLabelText('Replace with'),{target:{value:replacement}});
 if(afterApply){
  fireEvent.change(within(dialog).getByLabelText('Search in'),{target:{value:'range'}});
  fireEvent.change(within(dialog).getByLabelText('Page range'),{target:{value:'1,2'}});
 }
 fireEvent.click(within(dialog).getByRole('button',{name:'Check matches'}));
 if(fontRecovery){
  const controls=within(dialog);
  const count=matches.length+Number(multipleFontPages);
  const all=`${count} matches · ${count} selected · ${sameParagraphFontRuns?4:multipleFontGroups||multipleFontPages?3:2} blocked`;
  await controls.findByText(all);
  const field=controls.getByLabelText('Replace with');
  const action='Edit first paragraph with font blockers on page 2…';
  if(laterFontMatch){
   fireEvent.click(controls.getByRole('button',{name:'Recover font-blocked matches in paragraph of match 4 on page 2'}));
  }else if(sameParagraphFontRuns){
   fireEvent.keyDown(field,{key:'Enter',ctrlKey:true});
  }else if(multipleFontGroups){
   fireEvent.click(controls.getByRole('button',{name:'Edit first paragraph with font blockers on page 2…'}));
  }else if(multipleFontPages){
   expect(controls.getByRole('button',{name:'Edit first group blocked by the font on page 1…'})).toBeEnabled();
   fireEvent.change(controls.getByRole('spinbutton',{name:'Match page'}),{target:{value:'2'}});
   fireEvent.keyDown(field,{key:'Enter',ctrlKey:true});
  }else{
   const recovery=controls.getByRole('button',{name:action});
   if(mode==='font recovery shortcut')fireEvent.keyDown(field,{key:'Enter',ctrlKey:true});
   else fireEvent.click(recovery);
  }
  expect(await screen.findByRole('textbox',{name:'Paragraph text'})).toHaveTextContent(/^New text New text New text$/);
  if(laterFontMatch)expect(suggest).toHaveBeenCalledWith(pages[1].sourceId,pages[1].pageIndex,1,text.slice(split));
  expect(api.planWorkspaceReplacement).toHaveBeenCalledTimes(1);
  expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();
  api.planWorkspaceReplacement.mockImplementationOnce(planResponse);
  fireEvent.click(screen.getByRole('button',{name:'Back to Replace'}));
  const returned=within(await screen.findByRole('dialog',{name:'Replace text'}));
  await returned.findByText(all);
  expect(returned.getByRole('checkbox',{name:/Page 2, match 3/})).toBeChecked();
  if(multipleFontGroups||sameParagraphFontRuns)expect(returned.getByRole('checkbox',{name:/Page 2, match 4/})).toBeChecked();
  if(laterFontMatch)expect(returned.getByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
  if(multipleFontPages){
   expect(returned.getByRole('spinbutton',{name:'Match page'})).toHaveValue(2);
   fireEvent.change(returned.getByRole('spinbutton',{name:'Match page'}),{target:{value:''}});
   expect(returned.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
  }
  expect(currentPages()).toEqual(before);
  return;
 }
 if(canApply)await within(dialog).findByText(`${matches.length} match${batch?'es':''} · ${matches.length} selected · 0 blocked`);
 else await within(dialog).findByText(blocker);
 if(acrossPages||acrossParagraphs){
  const controls=within(dialog);
  if(acrossPages)expect(controls.getByRole('button',{name:'Edit first checked paragraph on page 1…'})).toBeEnabled();
  fireEvent.change(controls.getByRole('spinbutton',{name:'Match page'}),{target:{value:'2'}});
  expect(controls.getByRole('button',{name:'Edit first checked paragraph on page 2…'})).toBeEnabled();
  if(refusedFirst)suggest.mockRejectedValueOnce(new Error('The first paragraph could not be reflowed.'));
  fireEvent.keyDown(controls.getByLabelText('Replace with'),{key:'Enter',ctrlKey:true});
  if(refusedFirst){
   expect(await controls.findByRole('alert')).toHaveTextContent('The first paragraph could not be reflowed.');
   expect(controls.getByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
   suggest.mockResolvedValueOnce({...selection,text:'Alpha Beta',objectIndices:[2],
    runs:[{text:'Alpha Beta',styleId:0}],styles:[{...fixture.styles[0],objectIndices:[2]}]});
   vi.mocked(nativeAdapter.mapParagraphDraft!).mockImplementationOnce(async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>({
    sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:10,paragraphStart:0,paragraphEnd:10,
   }));
   fireEvent.click(controls.getByRole('button',{name:'Edit checked matches in paragraph of match 4 on page 2'}));
  }
  const paragraph=await screen.findByRole('textbox',{name:'Paragraph text'});
  expect(paragraph.textContent).toBe(refusedFirst?'New\ntext':'New\ntext New\ntext New\ntext');
  expect(suggest).toHaveBeenCalledWith('replacement-source',1,0,'Alpha ');
  expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();
  api.planWorkspaceReplacement.mockImplementationOnce(planResponse);
  fireEvent.click(screen.getByRole('button',{name:'Back to Replace'}));
  const returned=within(await screen.findByRole('dialog',{name:'Replace text'}));
  expect(await returned.findByRole('button',{name:'Edit first checked paragraph on page 2…'})).toBeEnabled();
  expect(returned.getByRole('spinbutton',{name:'Match page'})).toHaveValue(2);
  fireEvent.change(returned.getByRole('spinbutton',{name:'Match page'}),{target:{value:''}});
  if(acrossPages)expect(returned.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
  expect(returned.getByRole('checkbox',{name:/Page 2, match 4/})).toBeChecked();
  expect(currentPages()).toEqual(before);
  return;
 }
 if(batch){
  api.planWorkspaceReplacement.mockImplementationOnce(async(_session:string,intent:any)=>({
   planId:'subset',query:intent.query,replacement:intent.replacement,options:intent.options,
   pages:[...(scoped?[{pageId:pages[0].id,matches:[{...match,blocker:null}]}]:[]),{pageId:pages[1].id,matches:scoped?scopedMatches:matches}],selectedCount:scoped?scopedMatches.length:splitWithRegular?3:2,blockedCount:canApply?0:1,affectedPageIds:canApply?[pages[1].id]:[],batchBlocker:null,canApply,
  }));
  fireEvent.click(within(dialog).getByRole('checkbox',{name:splitWithRegular?/Page 2, match 4/:/Page 2, match 3/}));
  if(direct)expect(within(dialog).queryByRole('button',{name:'Edit selected in paragraph…'})).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button',{name:'Check matches'}));
 }
 const handoff=splitWithRegular?'Edit first paragraph with matches spanning text pieces on page 2…':reported?'Edit first paragraph reported on page 2…':retainSplit||!batch?'Edit match 1 on page 2 in paragraph':scoped?'Edit checked matches in paragraph of match 2 on page 2':'Edit selected in paragraph…';
 if(back||afterApply){
  fireEvent.change(within(dialog).getByRole('spinbutton',{name:'Match page'}),{target:{value:'2'}});
  fireEvent.change(within(dialog).getByRole('combobox',{name:'Show matches'}),{target:{value:'checked'}});
 }
 if(previewRefused){
  const previewButton=within(dialog).getByRole('button',{name:'Preview replacements'});
  await waitFor(()=>expect(previewButton).toBeEnabled());
  if(reported)expect(within(dialog).queryByRole('button',{name:handoff})).not.toBeInTheDocument();
  api.previewWorkspaceReplacement.mockRejectedValueOnce(reported
   ?'invalid request: Could not replace text on page 2. The replacement could not preserve placement. (Checked match 2.)'
   :'invalid request: The replacement could not preserve the font, placement, or surrounding text.');
  fireEvent.click(previewButton);
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('could not preserve');
  expect(within(dialog).getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 }
 if(mode==='repeat stop setup'){
  const controls=within(dialog);
  const finish:Array<()=>void>=[];
  const pending=()=>new Promise<{runs:typeof runs}>(resolve=>finish.push(()=>resolve({runs})));
  listRuns.mockImplementationOnce(pending).mockImplementationOnce(pending).mockImplementationOnce(pending);
  const action=await controls.findByRole('button',{name:handoff});
  for(let index=0;index<2;index++){
   fireEvent.click(action);
   expect(finish).toHaveLength(index+1);
   fireEvent.click(controls.getByRole('button',{name:'Stop paragraph setup'}));
  }
  expect(action).toBeDisabled();
  expect(controls.getByText('Waiting for earlier paragraph checks to finish.')).toBeVisible();
  expect(controls.getByRole('button',{name:'Check matches'})).toBeEnabled();
  expect(controls.getByLabelText('Replace with')).not.toHaveAttribute('readonly');
  await act(async()=>{finish[0]();});
  expect(action).toBeEnabled();
  fireEvent.click(action);
  expect(finish).toHaveLength(3);
  await act(async()=>{finish[1]();});
  expect(controls.getByText('Preparing paragraph…')).toBeVisible();
  finish[2]();
  expect(await screen.findByRole('textbox',{name:'Paragraph text'})).toHaveTextContent('New text Alpha Beta Alpha Beta');
  return;
 }
 if(mode==='edit during setup'||mode==='stop setup'||mode==='escape setup'){
  const controls=within(dialog);
  const check=controls.getByRole('button',{name:'Check matches'});
  let finish!:()=>void;
  listRuns.mockImplementationOnce(()=>new Promise(resolve=>{finish=()=>resolve({runs});}));
  fireEvent.click(await controls.findByRole('button',{name:handoff}));
  await waitFor(()=>expect(finish).toBeDefined());
  if(mode==='edit during setup'){
   fireEvent.change(controls.getByLabelText('Replace with'),{target:{value:'Revised text'}});
  }else{
   if(mode==='escape setup')fireEvent.keyDown(controls.getByLabelText('Replace with'),{key:'Escape'});
   else fireEvent.click(controls.getByRole('button',{name:'Stop paragraph setup'}));
   expect(controls.getByLabelText('Find text')).toHaveFocus();
  }
  expect(check).toBeEnabled();
  expect(screen.queryByRole('textbox',{name:'Paragraph text'})).not.toBeInTheDocument();
  expect(controls.queryByRole('alert')).not.toBeInTheDocument();
  if(mode==='edit during setup'){
   api.planWorkspaceReplacement.mockImplementationOnce(planResponse);
   fireEvent.click(check);
  }
  let finishNew!:()=>void;
  listRuns.mockImplementationOnce(()=>new Promise(resolve=>{finishNew=()=>resolve({runs});}));
  fireEvent.click(await controls.findByRole('button',{name:handoff}));
  await waitFor(()=>expect(finishNew).toBeDefined());
  await act(async()=>{finish();});
  expect(check).toBeDisabled();
  expect(controls.getByText('Preparing paragraph…')).toBeVisible();
  expect(controls.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox',{name:'Paragraph text'})).not.toBeInTheDocument();
  finishNew();
  const paragraph=await screen.findByRole('textbox',{name:'Paragraph text'});
  expect(paragraph).toHaveTextContent(mode==='edit during setup'?'Revised text Alpha Beta Alpha Beta':'New text Alpha Beta Alpha Beta');
  return;
 }
 const paragraphAction=await within(dialog).findByRole('button',{name:handoff});
 if(mode==='keyboard split match'){
  const controls=within(dialog);
  const pageFilter=controls.getByRole('spinbutton',{name:'Match page'});
  const action='Edit first paragraph with matches spanning text pieces on page 2…';
  expect(controls.getByRole('button',{name:action})).toBeEnabled();
  fireEvent.change(pageFilter,{target:{value:'1'}});
  expect(controls.queryByRole('button',{name:action})).not.toBeInTheDocument();
  fireEvent.keyDown(controls.getByLabelText('Replace with'),{key:'Enter',ctrlKey:true});
  expect(suggest).not.toHaveBeenCalled();
  fireEvent.change(pageFilter,{target:{value:'2'}});
  expect(controls.getByRole('button',{name:action})).toBeEnabled();
 }
 if(multiline||splitWithRegular||mode==='keyboard split match')fireEvent.keyDown(within(dialog).getByLabelText('Replace with'),{key:'Enter',ctrlKey:true});
 else fireEvent.click(paragraphAction);
 if(badMapping||mode==='different paragraphs'||inspectRefused||wrongInspected){
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(badMapping?'could not be matched':inspectRefused?'could not be reflowed together':'could not be mapped to one paragraph');
  if(partial)expect(inspect.mock.calls).toEqual([['replacement-source',1,[0,1]]]);
  if(mode==='different paragraphs')expect(inspect.mock.calls).toEqual([['replacement-source',1,[0,1,2]]]);
  expect(within(dialog).getByLabelText('Replace with')).toHaveValue('New text');
  expect(screen.queryByRole('textbox',{name:'Paragraph text'})).not.toBeInTheDocument();
  expect(currentPages()).toEqual(before);
  expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
  return;
 }
 const paragraph=await screen.findByRole('textbox',{name:'Paragraph text'});
 if(multiline){
  expect(paragraph.textContent).toBe('New\ntext New\ntext Alpha Beta');
  expect(api.planWorkspaceReplacement).toHaveBeenCalledWith(expect.any(String),expect.objectContaining({replacement:'New\ntext'}),expect.any(Function));
  expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();
  expect(currentPages()).toEqual(before);
  return;
 }
 expect(paragraph).toHaveTextContent(mixed?'Alpha new Beta Alpha Beta Alpha Beta':batch&&!retainSplit?'New text New text Alpha Beta':'New text Alpha Beta Alpha Beta');
 if(splitWithRegular){
  expect(suggest).toHaveBeenCalledWith('replacement-source',1,0,'Alpha ');
  api.planWorkspaceReplacement.mockImplementationOnce(planResponse);
  fireEvent.click(screen.getByRole('button',{name:'Back to Replace'}));
  const returned=within(await screen.findByRole('dialog',{name:'Replace text'}));
  expect(await returned.findByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
  expect(returned.getByRole('checkbox',{name:/Page 2, match 4/})).not.toBeChecked();
  expect(currentPages()).toEqual(before);
  return;
 }
 if(partial||laterOmitted){
  expect(inspect.mock.calls).toEqual([['replacement-source',1,[0,1]]]);
  expect(screen.getByText(laterOmitted?'The paragraph editor verified the pieces containing the selected matches.':'The paragraph editor opened the pieces containing this match.')).toBeVisible();
 }
 if(mixed){
  expect(paragraph.querySelector('[data-style-id="0"]')?.textContent).toBe('Alpha new ');
  expect(paragraph.querySelector('[data-style-id="1"]')?.textContent).toBe('Beta Alpha Beta Alpha Beta');
 }
 expect(screen.queryByRole('dialog',{name:'Replace text'})).not.toBeInTheDocument();
 expect(currentPages()).toEqual(before);
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
 if(direct)expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();
 if(reported){
  api.planWorkspaceReplacement.mockImplementationOnce(planResponse);
  fireEvent.click(screen.getByRole('button',{name:'Back to Replace'}));
  const returned=within(await screen.findByRole('dialog',{name:'Replace text'}));
  expect(await returned.findByRole('button',{name:handoff})).toBeEnabled();
  expect(returned.getByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
  expect(returned.getByRole('checkbox',{name:/Page 2, match 2/})).toBeChecked();
  expect(returned.getByRole('checkbox',{name:/Page 2, match 3/})).not.toBeChecked();
  expect(currentPages()).toEqual(before);
  return;
 }
 if(previewRefused||direct)return;
 if(afterApply){
  const apply=screen.getByRole('button',{name:continueAfterApply?'Apply and check remaining matches':'Apply paragraph'});
  const raster=await screen.findByTestId('edited-paragraph-raster');
  expect(preview).toHaveBeenCalledOnce();
  expect(apply).toBeDisabled();
  fireEvent.load(raster);
  await waitFor(()=>expect(apply).toBeEnabled());
  if(retainSamePage){
   const fresh=[edited,survivor,ambiguous,ambiguous].map((key,matchIndex)=>{
    const objectIndex=matchIndex+3;
    const objectIndices=[objectIndex,objectIndex+1];
    return {...match,matchIndex,blocker:null,...(retainSplit
     ?{matchIdentity:{key,objectIndices},paragraphSpans:objectIndices.map(objectIndex=>({objectIndex,start:0,end:5}))}
     :{matchIdentity:{key,objectIndex}})};
   });
   const after=async(_session:string,intent:any)=>{
    const discover=intent.scopePageId===pages[1].id;
    const isSelected=(pageId:string,matchIndex:number)=>!!intent.selected?.some((row:any)=>row.pageId===pageId&&row.matchIndex===matchIndex);
    const nextPages=[...(discover?[]:[{pageId:pages[0].id,matches:[{...match,blocker:null,selected:isSelected(pages[0].id,0)}]}]),
     {pageId:pages[1].id,matches:fresh.map(row=>({...row,selected:isSelected(pages[1].id,row.matchIndex)}))}];
    const selectedCount=nextPages.flatMap(page=>page.matches).filter(row=>row.selected).length;
    return {planId:'after-paragraph',query:intent.query,replacement:intent.replacement,options:intent.options,pages:nextPages,
     selectedCount,blockedCount:0,affectedPageIds:nextPages.filter(page=>page.matches.some(row=>row.selected)).map(page=>page.pageId),batchBlocker:null,canApply:selectedCount>0};
   };
   if(retryRetained)api.planWorkspaceReplacement.mockRejectedValueOnce(new Error('Temporary page check error.'));
   api.planWorkspaceReplacement.mockImplementationOnce(after).mockImplementationOnce(after);
   fireEvent.click(apply);
   const reopened=within(await screen.findByRole('dialog',{name:'Replace text'}));
   if(retryRetained){
    expect(await reopened.findByRole('alert')).toHaveTextContent('Temporary page check error.');
    expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({scopePageId:pages[1].id,selected:[]});
    expect(reopened.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
    if(reviseRetained)fireEvent.change(reopened.getByLabelText('Replace with'),{target:{value:'Revised replacement'}});
    fireEvent.click(reopened.getByRole('button',{name:'Check matches'}));
   }
   expect(await reopened.findByRole('checkbox',{name:/Page 2, match 2/})).toBeChecked();
   if(reviseRetained)expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({replacement:'Revised replacement'});
   for(const index of [1,3,4])expect(reopened.getByRole('checkbox',{name:new RegExp(`Page 2, match ${index}`)})).not.toBeChecked();
   expect(reopened.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
   expect(api.previewWorkspaceReplacement).not.toHaveBeenCalled();
   return;
  }
  api.planWorkspaceReplacement.mockImplementationOnce(async(_session:string,intent:any)=>({
   planId:'next',query:intent.query,replacement:intent.replacement,options:intent.options,
   pages:[{pageId:pages[0].id,matches:[{...match,blocker:null}]},{pageId:pages[1].id,matches:[{...match,selected:false,blocker:null}]}],
   selectedCount:1,blockedCount:0,affectedPageIds:[pages[0].id],batchBlocker:null,canApply:true,
  }));
  fireEvent.click(apply);
  await waitFor(()=>expect(screen.queryByRole('textbox',{name:'Paragraph text'})).not.toBeInTheDocument());
  if(!continueAfterApply)fireEvent.keyDown(window,{key:'h',ctrlKey:true});
  const reopened=within(await screen.findByRole('dialog',{name:'Replace text'}));
  expect(reopened.getByLabelText('Page range')).toHaveValue('1,2');
  expect(reopened.getByLabelText('Replace with')).toHaveValue('New text');
  if(!continueAfterApply){
   const check=reopened.getByRole('button',{name:'Check matches'});
   await waitFor(()=>expect(check).toBeEnabled());
   fireEvent.click(check);
  }
  expect(await reopened.findByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
  expect(reopened.getByRole('spinbutton',{name:'Match page'})).toHaveValue(null);
  expect(reopened.getByRole('combobox',{name:'Show matches'})).toHaveValue('all');
  expect(reopened.getByRole('checkbox',{name:/Page 2, match 1/})).not.toBeChecked();
  const reviewEditedPage='Review remaining matches on edited page 2';
  if(continueAfterApply){
   fireEvent.click(reopened.getByRole('button',{name:reviewEditedPage}));
   expect(reopened.getByRole('spinbutton',{name:'Match page'})).toHaveValue(2);
   expect(reopened.getByRole('spinbutton',{name:'Match page'})).toHaveFocus();
   expect(reopened.getByRole('checkbox',{name:/Page 2, match 1/})).not.toBeChecked();
   fireEvent.change(reopened.getByRole('spinbutton',{name:'Match page'}),{target:{value:''}});
   expect(reopened.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
  }else expect(reopened.queryByRole('button',{name:reviewEditedPage})).not.toBeInTheDocument();
  expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({scopePageIds:before.map((page:PagePlan)=>page.id),selected:[{pageId:before[0].id,matchIndex:0}]});
  expect(currentPages().every((page:PagePlan)=>page.sourceId==='replacement-candidate')).toBe(true);
  return;
 }
 if(back||scoped){
  const pageId=before[1].id;
  api.planWorkspaceReplacement.mockImplementationOnce(async(_session:string,intent:any)=>({
   planId:'back-rechecked',query:intent.query,replacement:intent.replacement,options:intent.options,
   pages:[...(scoped?[{pageId:pages[0].id,matches:[{...match,blocker:null}]}]:[]),{pageId,matches:scoped?scopedMatches:matches}],selectedCount:scoped?4:2,blockedCount:1,affectedPageIds:[],batchBlocker:null,canApply:false,
  }));
  fireEvent.click(screen.getByRole('button',{name:'Back to Replace'}));
  const returned=await screen.findByRole('dialog',{name:'Replace text'});
  expect(await within(returned).findByRole('button',{name:handoff})).toBeEnabled();
  if(back){
   const results=within(returned);
   expect(results.getByRole('spinbutton',{name:'Match page'})).toHaveValue(2);
   const show=results.getByRole('combobox',{name:'Show matches'});
   expect(show).toHaveValue('checked');
   expect(results.queryByRole('checkbox',{name:/Page 2, match 3/})).not.toBeInTheDocument();
   fireEvent.change(show,{target:{value:'all'}});
  }
  expect(within(returned).getByRole('checkbox',{name:/Page 2, match 3/})).not.toBeChecked();
  expect(within(returned).getByLabelText('Replace with')).toHaveValue('New text');
  const chosen=api.planWorkspaceReplacement.mock.lastCall?.[1].selected;
  expect(chosen).toHaveLength(scoped?4:2);
  expect(chosen).toEqual(expect.arrayContaining([{pageId,matchIndex:0},{pageId,matchIndex:1},...(scoped?[{pageId,matchIndex:3},{pageId:before[0].id,matchIndex:0}]:[])]));
  expect(api.beginWorkspaceReplacement).toHaveBeenCalledTimes(2);
  expect(currentPages()).toEqual(before);
  return;
 }
 fireEvent.click(screen.getByRole('button',{name:'Cancel'}));
 if(duplicate)fireEvent.click(screen.getByRole('button',{name:'Duplicate'}));
 fireEvent.keyDown(window,{key:'h',ctrlKey:true});
 const reopened=await screen.findByRole('dialog',{name:'Replace text'});
 expect(within(reopened).getByLabelText('Replace with')).toHaveValue(replacement);
 if(batch){
  const pageId=before[1].id;
  const expected=duplicate?null:[{pageId,matchIndex:0},{pageId,matchIndex:1}];
  api.planWorkspaceReplacement.mockImplementationOnce(async(_session:string,intent:any)=>({
   planId:'rechecked',query:intent.query,replacement:intent.replacement,options:intent.options,
   pages:[{pageId,matches:matches.map(row=>({...row,selected:intent.selected==null||intent.selected.some((id:any)=>id.pageId===pageId&&id.matchIndex===row.matchIndex)}))}],
   selectedCount:intent.selected?.length??3,blockedCount:1,affectedPageIds:[],batchBlocker:null,canApply:false,
  }));
  const check=within(reopened).getByRole('button',{name:'Check matches'});
  await waitFor(()=>expect(check).toBeEnabled());
  fireEvent.click(check);
  await within(reopened).findByText(blocker);
  expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({selected:expected});
  const third=within(reopened).getByRole('checkbox',{name:new RegExp(`Page ${pages.findIndex(p=>p.id===pageId)+1}, match 3`)});
  expect(third).toHaveProperty('checked',duplicate);
  if(!duplicate){
   fireEvent.change(within(reopened).getByLabelText('Replace with'),{target:{value:'Revised text'}});
   fireEvent.click(check);
   await waitFor(()=>expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({replacement:'Revised text',selected:expected}));
  }
 }
});
it.each([true,false])('rechecks revised text and restores the reviewed match when visible (%s)',async visible=>{
 await open();fireEvent.keyDown(window,{key:'h',ctrlKey:true});const dialog=await screen.findByRole('dialog',{name:'Replace text'});expect(within(dialog).getByLabelText('Find text')).toHaveFocus();
 fireEvent.click(within(dialog).getByRole('button',{name:'Cancel'}));
 const next=within(await preview());
 fireEvent.click(next.getByRole('button',{name:'Review change for match 1 on page 2'}));
 expect(next.getByRole('combobox',{name:'Preview area'})).toHaveValue('0');
 fireEvent.change(next.getByLabelText('Replace with'),{target:{value:'Another'}});
 expect(next.getByRole('checkbox',{name:/Page 2, match 1/})).toBeChecked();
 const apply=next.getByRole('button',{name:'Apply replacements'});
 expect(apply).toBeDisabled();
 expect(next.queryByAltText('Page after replacement')).not.toBeInTheDocument();
 const planResponse=api.planWorkspaceReplacement.getMockImplementation()!;
 api.planWorkspaceReplacement.mockImplementationOnce(async(...args:any[])=>{
  const checked=await planResponse(...args);
  if(!visible)checked.pages[1].matches[0].rects=[];
  return {...checked,planId:'revised-text'};
 });
 const previewResponse=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementationOnce(async()=>{
  const candidate=await previewResponse();
  candidate.result.sources[0].document.id='revised-candidate';
  return {...candidate,previewId:'revised-preview'};
 });
 fireEvent.click(next.getByRole('button',{name:'Preview replacements'}));
 fireEvent.load(await next.findByAltText('Page before replacement'));
 expect(apply).toBeDisabled();
 fireEvent.load(await next.findByAltText('Page after replacement'));
 expect(api.planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({replacement:'Another',selected:null});
 expect(api.previewWorkspaceReplacement).toHaveBeenLastCalledWith('replacement-session','revised-text',expect.any(Function));
 expect(next.getByRole('combobox',{name:'Preview page'})).toHaveValue(pages[1].id);
 if(visible){
  expect(next.getByRole('combobox',{name:'Preview area'})).toHaveValue('0');
  expect(next.getByAltText('Page after replacement').style.width).toBe('200%');
 }else{
  expect(next.queryByRole('combobox',{name:'Preview area'})).not.toBeInTheDocument();
  expect(next.getByAltText('Page after replacement').style.width).toBe('');
 }
 expect(next.getByRole('checkbox',{name:/Page 1, match 1/})).toBeChecked();
 expect(apply).toBeEnabled();
 expect(api.applyWorkspaceReplacement).not.toHaveBeenCalled();
});
it('rejects a candidate alias without closing the current document',async()=>{
 const original=api.previewWorkspaceReplacement.getMockImplementation()!;
 api.previewWorkspaceReplacement.mockImplementationOnce(async(...args:any[])=>{const value=await original(...args);value.result.sources[0].document.id='replacement-source';return value;});
 await open();const before=currentPages();const dialog=await enter();fireEvent.change(within(dialog).getByLabelText('Replace with'),{target:{value:'New'}});fireEvent.click(within(dialog).getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(within(dialog).getByRole('button',{name:'Preview replacements'})).toBeEnabled());fireEvent.click(within(dialog).getByRole('button',{name:'Preview replacements'}));
 await within(dialog).findByRole('alert');expect(within(dialog).getByRole('button',{name:'Apply replacements'})).toBeDisabled();expect(currentPages()).toEqual(before);
 fireEvent.click(within(dialog).getByRole('button',{name:'Cancel'}));expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith('replacement-source');
});
it('cancels an in-flight Apply and disposes only the known candidate when its reply arrives late',async()=>{
 let resolve!:(value:any)=>void;api.applyWorkspaceReplacement.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
 await open();const before=currentPages();const dialog=await preview();fireEvent.click(within(dialog).getByRole('button',{name:'Apply replacements'}));
 await waitFor(()=>expect(api.applyWorkspaceReplacement).toHaveBeenCalledTimes(1));fireEvent.click(within(dialog).getByRole('button',{name:'Cancel'}));
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Replace text'})).not.toBeInTheDocument());resolve(structuredClone(result));
 await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith('replacement-candidate'));expect(currentPages()).toEqual(before);expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith('replacement-source');
});
