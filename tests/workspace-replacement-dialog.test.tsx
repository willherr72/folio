import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {WorkspaceReplacementDialog} from '../src/components/WorkspaceReplacementDialog';
import {nativeAdapter} from '../src/editor/adapter';
import {createSession} from '../src/editor/workspace';
import {captureWorkspaceReplacement} from '../src/editor/workspace-replacement';
import type {WorkspaceReplacementIntent,WorkspaceReplacementProgress} from '../src/editor/workspace-replacement-transport';
afterEach(cleanup);
async function setup(count:number|number[],blockedIndices:readonly number[]=[],batchMatchLimit=Infinity,unchangedIndices:readonly number[]=[]){
 const previewWorkspaceReplacement=vi.fn();
 const adapter={...nativeAdapter,beginWorkspaceReplacement:vi.fn().mockResolvedValue('session'),cancelWorkspaceReplacement:vi.fn().mockResolvedValue(undefined),releaseWorkspaceReplacement:vi.fn().mockResolvedValue(undefined),previewWorkspaceReplacement};
 const counts=typeof count==='number'?[count]:count;
 const session=createSession({id:'source',name:'Authored.pdf',pages:counts.map(()=>({width:300,height:400}))},adapter,1);
 const pageIds=session.history.present.pages.map(page=>page.id),pageId=pageIds[0];
 const planWorkspaceReplacement=vi.fn(async(_session:string,intent:WorkspaceReplacementIntent,_progress?:(event:WorkspaceReplacementProgress)=>void)=>{
  const pages=pageIds.map((id,pageIndex)=>({pageId:id,matches:Array.from({length:counts[pageIndex]},(_,i)=>{
   const selected=intent.selected==null||intent.selected.some(s=>s.pageId===id&&s.matchIndex===i);
   return {matchIndex:i,overlayId:null,rects:[{x:30,y:40,width:30,height:12}],selected,
    ...(selected&&unchangedIndices.includes(i)?{unchanged:true as const}:{}),
    blocker:blockedIndices.includes(i)?'This match spans separate PDF text objects.':null,
    snippet:{before:i===0?'First ': 'Second ',matched:'ALPHA',after:i===0?' item':' entry'}};
  })}));
  const matches=pages.flatMap(page=>page.matches),selected=matches.filter(m=>m.selected).length;
  const changes=matches.filter(match=>match.selected&&!match.unchanged).length;
  const affected=pages.filter(page=>page.matches.some(match=>match.selected&&!match.unchanged)).map(page=>page.pageId);
  const batchBlocker=changes>batchMatchLimit||affected.length>32?'Replace is limited to 64 changed text objects, 32 changed pages and 512 KiB of batch text.':null;
  const blockedCount=matches.filter(m=>m.selected&&m.blocker!==null).length,canApply=changes>0&&blockedCount===0&&batchBlocker===null;
  return {planId:'plan',query:intent.query,replacement:intent.replacement,options:intent.options,preserveCase:intent.preserveCase,pages,selectedCount:selected,blockedCount,affectedPageIds:canApply?affected:[],batchBlocker,canApply};
 });
 adapter.planWorkspaceReplacement=planWorkspaceReplacement;
 render(<WorkspaceReplacementDialog request={captureWorkspaceReplacement(session,session.sourceIds)} query="Alpha" options={{matchCase:false,wholeWords:false}} isCurrent={()=>true} borrowedIds={()=>session.sourceIds} onApply={()=>false} onCancel={vi.fn()}/>);
 fireEvent.change(screen.getByLabelText('Replace with'),{target:{value:'New'}});await waitFor(()=>expect(screen.getByRole('button',{name:'Check matches'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await screen.findByRole('checkbox',{name:/Page 1, match 1\b/});return {planWorkspaceReplacement,previewWorkspaceReplacement,pageId,pageIds};
}
it('keeps matches visible while selecting an explicit subset and requires checking it again',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(3);fireEvent.click(screen.getByRole('checkbox',{name:/Page 1, match 1/}));
 expect(screen.getByRole('checkbox',{name:/Page 1, match 1.*First ALPHA item/})).not.toBeChecked();
 expect(screen.getAllByText('ALPHA',{selector:'mark'})).toHaveLength(3);
 expect(screen.getByRole('checkbox',{name:/Page 1, match 2.*Second ALPHA entry/})).toBeChecked();
 expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(3);expect(screen.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox',{name:/Page 1, match 2/}));fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(planWorkspaceReplacement).toHaveBeenLastCalledWith('session',expect.objectContaining({selected:[{pageId,matchIndex:2}]}),expect.any(Function));
});
it('rechecks Preserve case with the existing checked subset',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(2);
 const first=screen.getByRole('checkbox',{name:/Page 1, match 1\b/});
 fireEvent.click(first);
 fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 fireEvent.click(screen.getByRole('checkbox',{name:'Preserve case'}));
 expect(first).not.toBeChecked();
 expect(screen.getByRole('checkbox',{name:/Page 1, match 2\b/})).toBeChecked();
 expect(screen.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(planWorkspaceReplacement).toHaveBeenLastCalledWith('session',expect.objectContaining({
  preserveCase:true,selected:[{pageId,matchIndex:1}],
 }),expect.any(Function)));
 const matchCase=screen.getByRole('checkbox',{name:'Match case'});
 fireEvent.click(matchCase);
 expect(screen.getByRole('checkbox',{name:'Preserve case'})).toBeDisabled();
 expect(screen.getByRole('checkbox',{name:'Preserve case'})).not.toBeChecked();
});
it('unchecks blocked matches without reselecting skipped matches and requires a fresh check',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(4,[0,2]);
 const match=(number:number)=>screen.getByRole('checkbox',{name:new RegExp(`Page 1, match ${number}\\b`)});
 const check=screen.getByRole('button',{name:'Check matches'});
 fireEvent.click(match(4));
 expect(screen.queryByRole('button',{name:'Uncheck blocked matches'})).not.toBeInTheDocument();
 fireEvent.click(check);
 fireEvent.click(await screen.findByRole('button',{name:'Uncheck blocked matches'}));
 expect(check).toHaveFocus();
 expect(match(1)).not.toBeChecked();
 expect(match(2)).toBeChecked();
 expect(match(3)).not.toBeChecked();
 expect(match(4)).not.toBeChecked();
 expect(screen.getByText('Selection changed. Preview will check the updated selection.')).toBeVisible();
 fireEvent.click(check);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(planWorkspaceReplacement).toHaveBeenLastCalledWith('session',expect.objectContaining({selected:[{pageId,matchIndex:1}]}),expect.any(Function));
 expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(4);
});
it('offers to uncheck a blocker without offering to preview unchanged text',async()=>{
 await setup(2,[0],Infinity,[1]);
 expect(screen.queryByRole('button',{name:'Preview unblocked matches'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Uncheck blocked matches'}));
 expect(screen.getByRole('checkbox',{name:/Page 1, match 2.*Already matches replacement/})).toBeChecked();
 expect(screen.getByText('The selected matches already contain the replacement text.')).toBeVisible();
 expect(screen.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await screen.findByText('The selected matches already contain the replacement text.');
 expect(screen.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Replace with'),{target:{value:'Different text'}});
 expect(screen.queryByText('Already matches replacement',{exact:true})).not.toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled();
});
it('keeps unchanged matches selected without counting them against a smaller batch',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(4,[],2,[0]);
 fireEvent.click(screen.getByRole('button',{name:'Keep first 2 checked edits'}));
 fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual(
  [0,1,2].map(matchIndex=>({pageId,matchIndex})),
 );
});
it('bounds rendered matches and retains selection when navigating to another results page',async()=>{
 await setup(101);expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(100);fireEvent.click(screen.getByRole('button',{name:'Next matches'}));
 expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(1);expect(screen.getByRole('checkbox',{name:/Page 1, match 101/})).toBeChecked();
 fireEvent.click(screen.getByRole('button',{name:'Previous matches'}));expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(100);
});
it('checks and unchecks all matches on one PDF page without changing other pages',async()=>{
 const {planWorkspaceReplacement,pageIds}=await setup([1,101,1]);
 fireEvent.click(screen.getByRole('checkbox',{name:/Page 1, match 1\b/}));
 const page=screen.getByRole('spinbutton',{name:'Match page'});
 fireEvent.change(page,{target:{value:'2'}});
 expect(screen.queryByRole('checkbox',{name:/Page 1, match/})).not.toBeInTheDocument();
 expect(screen.getByText('Matches 1–100 of 101')).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Uncheck all on page 2'}));
 expect(page).toHaveFocus();
 fireEvent.click(screen.getByRole('button',{name:'Next matches'}));
 expect(screen.getByRole('checkbox',{name:/Page 2, match 101\b/})).not.toBeChecked();
 expect(screen.getByText('103 matches · 1 selected · 0 blocked')).toBeVisible();

 fireEvent.click(screen.getByRole('button',{name:'Check all on page 2'}));
 expect(screen.getByRole('checkbox',{name:/Page 2, match 101\b/})).toBeChecked();
 fireEvent.change(page,{target:{value:'4'}});
 expect(page).toHaveAttribute('aria-invalid','true');
 expect(screen.queryByRole('button',{name:/Check all on page/i})).not.toBeInTheDocument();
 expect(screen.getByText('103 matches · 102 selected · 0 blocked')).toBeVisible();
 fireEvent.change(page,{target:{value:''}});
 expect(screen.getByRole('checkbox',{name:/Page 1, match 1\b/})).not.toBeChecked();
 fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(planWorkspaceReplacement).toHaveBeenCalledTimes(2));
 expect(planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual([
  ...Array.from({length:101},(_,matchIndex)=>({pageId:pageIds[1],matchIndex})),
  {pageId:pageIds[2],matchIndex:0},
 ]);
});
it('filters checked blockers across result pages without changing the batch',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(102,[100,101]);
 const show=screen.getByRole('combobox',{name:'Show matches'});
 fireEvent.change(show,{target:{value:'blocked'}});
 const first=screen.getByRole('checkbox',{name:/Page 1, match 101\b/});
 const second=screen.getByRole('checkbox',{name:/Page 1, match 102\b/});
 expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toEqual([first,second]);
 expect(screen.getByText('102 matches · 102 selected · 2 blocked')).toBeVisible();
 first.focus();
 fireEvent.click(first);
 expect(show).toHaveFocus();
 expect(first).not.toBeInTheDocument();
 expect(second).toBeChecked();
 fireEvent.change(show,{target:{value:'all'}});
 fireEvent.click(screen.getByRole('button',{name:'Next matches'}));
 expect(screen.getByRole('checkbox',{name:/Page 1, match 101\b/})).not.toBeChecked();
 expect(screen.getByRole('checkbox',{name:/Page 1, match 102\b/})).toBeChecked();
 fireEvent.change(show,{target:{value:'checked'}});
 expect(screen.getByText('Matches 1–100 of 101')).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(planWorkspaceReplacement).toHaveBeenCalledTimes(2));
 expect(planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual(
  Array.from({length:102},(_,matchIndex)=>({pageId,matchIndex})).filter(match=>match.matchIndex!==100),
 );
});
it('narrows a large batch to the first 64 checked matches without reselecting a skipped row',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(66,[],64);
 const first=screen.getByRole('checkbox',{name:/Page 1, match 1\b/});
 fireEvent.click(first);
 const check=screen.getByRole('button',{name:'Check matches'});
 fireEvent.click(check);
 fireEvent.click(await screen.findByRole('button',{name:'Keep first 64 checked edits'}));
 expect(check).toHaveFocus();
 expect(first).not.toBeChecked();
 expect(screen.getByRole('checkbox',{name:/Page 1, match 65\b/})).toBeChecked();
 expect(screen.getByRole('checkbox',{name:/Page 1, match 66\b/})).not.toBeChecked();
 expect(screen.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 fireEvent.click(check);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual(Array.from({length:64},(_,i)=>({pageId,matchIndex:i+1})));
});
it('narrows a batch to the first 32 checked pages',async()=>{
 const {planWorkspaceReplacement,pageIds}=await setup(Array(33).fill(1));
 fireEvent.click(screen.getByRole('button',{name:'Keep first 32 checked edits'}));
 fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual(pageIds.slice(0,32).map(pageId=>({pageId,matchIndex:0})));
});
it('halves a blocked batch already within the match and page counts',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(4,[],2);
 fireEvent.click(screen.getByRole('button',{name:'Keep first 2 checked edits'}));
 fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual([{pageId,matchIndex:0},{pageId,matchIndex:1}]);
});
it('reports planning progress and ignores progress from an invalidated check',async()=>{
 const {planWorkspaceReplacement}=await setup(3);
 const original=planWorkspaceReplacement.getMockImplementation()!;
 let progress:((event:WorkspaceReplacementProgress)=>void)|undefined;
 let finish!:()=>void;
 planWorkspaceReplacement.mockImplementationOnce(async(...args:Parameters<typeof original>)=>{
  progress=args[2];
  await new Promise<void>(resolve=>{finish=resolve;});
  return original(...args);
 });
 fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(finish).toBeDefined());
 act(()=>progress?.({completed:1,total:1}));
 expect(screen.getByRole('progressbar',{name:'Pages checked'})).toHaveValue(1);
 fireEvent.change(screen.getByLabelText('Find text'),{target:{value:'Beta'}});
 act(()=>progress?.({completed:0,total:1}));
 expect(screen.queryByRole('progressbar',{name:'Pages checked'})).not.toBeInTheDocument();
 await act(async()=>finish());
 expect(screen.queryByRole('progressbar',{name:'Pages checked'})).not.toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Check matches'})).toBeEnabled();
});
it('stops the check started by Preview and keeps the draft and selection for a retry',async()=>{
 const {planWorkspaceReplacement,previewWorkspaceReplacement,pageId}=await setup(3);
 fireEvent.click(screen.getByRole('checkbox',{name:/Page 1, match 1/}));
 const original=planWorkspaceReplacement.getMockImplementation()!;
 let finish!:()=>void;
 planWorkspaceReplacement.mockImplementationOnce(async(...args:Parameters<typeof original>)=>{
  args[2]?.({completed:0,total:1});
  await new Promise<void>(resolve=>{finish=resolve;});
  return original(...args);
 });
 const check=screen.getByRole('button',{name:'Check matches'});
 const preview=screen.getByRole('button',{name:'Preview replacements'});
 fireEvent.click(preview);
 await waitFor(()=>expect(finish).toBeDefined());
 fireEvent.click(screen.getByRole('button',{name:'Stop checking'}));
 expect(screen.getByRole('dialog',{name:'Replace text'})).toBeVisible();
 expect(screen.getByLabelText('Find text')).toHaveValue('Alpha');
 expect(screen.getByLabelText('Find text')).toHaveFocus();
 expect(screen.getByLabelText('Replace with')).toHaveValue('New');
 expect(check).toBeDisabled();
 await act(async()=>finish());
 expect(previewWorkspaceReplacement).not.toHaveBeenCalled();
 expect(preview).toBeEnabled();
 expect(screen.queryByRole('alert')).not.toBeInTheDocument();
 expect(check).toBeEnabled();
 fireEvent.click(check);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(screen.getByRole('checkbox',{name:/Page 1, match 1/})).not.toBeChecked();
 expect(planWorkspaceReplacement).toHaveBeenLastCalledWith('session',expect.objectContaining({selected:[{pageId,matchIndex:1},{pageId,matchIndex:2}]}),expect.any(Function));
});
it('shows freshly checked blockers without requesting a preview',async()=>{
 const {planWorkspaceReplacement,previewWorkspaceReplacement,pageId}=await setup(2,[1]);
 fireEvent.click(screen.getByRole('checkbox',{name:/Page 1, match 1\b/}));
 const preview=screen.getByRole('button',{name:'Preview replacements'});
 fireEvent.click(preview);
 await waitFor(()=>expect(screen.getByRole('region',{name:'Replacement matches'})).toHaveFocus());
 expect(preview).toBeDisabled();
 expect(screen.getByText('2 matches · 1 selected · 1 blocked')).toBeVisible();
 expect(screen.getByRole('button',{name:'Apply replacements'})).toBeDisabled();
 expect(planWorkspaceReplacement.mock.lastCall?.[1].selected).toEqual([{pageId,matchIndex:1}]);
 expect(previewWorkspaceReplacement).not.toHaveBeenCalled();
});
it('hides blockers for old wording while retaining its match selection',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(2,[1]);
 const blocker='This match spans separate PDF text objects.';
 expect(screen.getByText(blocker)).toBeVisible();
 fireEvent.change(screen.getByLabelText('Replace with'),{target:{value:'Revised'}});
 expect(screen.queryByText(blocker)).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('checkbox',{name:/Page 1, match 1\b/}));
 expect(screen.queryByText(blocker)).not.toBeInTheDocument();
 expect(screen.getByText('2 matches · 1 selected')).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Preview replacements'}));
 expect(await screen.findByText(blocker)).toBeVisible();
 expect(planWorkspaceReplacement.mock.lastCall?.[1]).toMatchObject({replacement:'Revised',selected:[{pageId,matchIndex:1}]});
 fireEvent.change(screen.getByLabelText('Find text'),{target:{value:'Beta'}});
 expect(screen.queryByRole('region',{name:'Replacement matches'})).not.toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
});
