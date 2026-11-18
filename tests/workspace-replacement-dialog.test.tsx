import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {WorkspaceReplacementDialog} from '../src/components/WorkspaceReplacementDialog';
import {nativeAdapter} from '../src/editor/adapter';
import {createSession} from '../src/editor/workspace';
import {captureWorkspaceReplacement} from '../src/editor/workspace-replacement';
import type {WorkspaceReplacementIntent,WorkspaceReplacementProgress} from '../src/editor/workspace-replacement-transport';
afterEach(cleanup);
async function setup(count:number,blockedIndices:readonly number[]=[]){
 const adapter={...nativeAdapter,beginWorkspaceReplacement:vi.fn().mockResolvedValue('session'),cancelWorkspaceReplacement:vi.fn().mockResolvedValue(undefined),releaseWorkspaceReplacement:vi.fn().mockResolvedValue(undefined)};
 const session=createSession({id:'source',name:'Authored.pdf',pages:[{width:300,height:400}]},adapter,1),pageId=session.history.present.pages[0].id;
 const planWorkspaceReplacement=vi.fn(async(_session:string,intent:WorkspaceReplacementIntent,_progress?:(event:WorkspaceReplacementProgress)=>void)=>{
  const matches=Array.from({length:count},(_,i)=>({matchIndex:i,overlayId:null,rects:[{x:30,y:40,width:30,height:12}],selected:intent.selected==null||intent.selected.some(s=>s.pageId===pageId&&s.matchIndex===i),blocker:blockedIndices.includes(i)?'This match spans separate PDF text objects.':null,
   snippet:{before:i===0?'First ': 'Second ',matched:'ALPHA',after:i===0?' item':' entry'}}));const selected=matches.filter(m=>m.selected).length;
  const blockedCount=matches.filter(m=>m.selected&&m.blocker!==null).length,canApply=selected>0&&blockedCount===0;
  return {planId:'plan',query:intent.query,replacement:intent.replacement,options:intent.options,pages:[{pageId,matches}],selectedCount:selected,blockedCount,affectedPageIds:canApply?[pageId]:[],batchBlocker:null,canApply};
 });
 adapter.planWorkspaceReplacement=planWorkspaceReplacement;
 render(<WorkspaceReplacementDialog request={captureWorkspaceReplacement(session,session.sourceIds)} query="Alpha" options={{matchCase:false,wholeWords:false}} isCurrent={()=>true} borrowedIds={()=>session.sourceIds} onApply={()=>false} onCancel={vi.fn()}/>);
 fireEvent.change(screen.getByLabelText('Replace with'),{target:{value:'New'}});await waitFor(()=>expect(screen.getByRole('button',{name:'Check matches'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await screen.findByRole('checkbox',{name:/Page 1, match 1\b/});return {planWorkspaceReplacement,pageId};
}
it('keeps matches visible while selecting an explicit subset and requires checking it again',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(3);fireEvent.click(screen.getByRole('checkbox',{name:/Page 1, match 1/}));
 expect(screen.getByRole('checkbox',{name:/Page 1, match 1.*First ALPHA item/})).not.toBeChecked();
 expect(screen.getAllByText('ALPHA',{selector:'mark'})).toHaveLength(3);
 expect(screen.getByRole('checkbox',{name:/Page 1, match 2.*Second ALPHA entry/})).toBeChecked();
 expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(3);expect(screen.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox',{name:/Page 1, match 2/}));fireEvent.click(screen.getByRole('button',{name:'Check matches'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(planWorkspaceReplacement).toHaveBeenLastCalledWith('session',expect.objectContaining({selected:[{pageId,matchIndex:2}]}),expect.any(Function));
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
 expect(screen.getByText('Selection changed. Check matches again before previewing.')).toBeVisible();
 expect(screen.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 fireEvent.click(check);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(planWorkspaceReplacement).toHaveBeenLastCalledWith('session',expect.objectContaining({selected:[{pageId,matchIndex:1}]}),expect.any(Function));
 expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(4);
});
it('bounds rendered matches and retains selection when navigating to another results page',async()=>{
 await setup(101);expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(100);fireEvent.click(screen.getByRole('button',{name:'Next matches'}));
 expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(1);expect(screen.getByRole('checkbox',{name:/Page 1, match 101/})).toBeChecked();
 fireEvent.click(screen.getByRole('button',{name:'Previous matches'}));expect(screen.getAllByRole('checkbox',{name:/Page 1, match/})).toHaveLength(100);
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
it('stops a pending check and keeps the draft and selection for a retry',async()=>{
 const {planWorkspaceReplacement,pageId}=await setup(3);
 fireEvent.click(screen.getByRole('checkbox',{name:/Page 1, match 1/}));
 const original=planWorkspaceReplacement.getMockImplementation()!;
 let finish!:()=>void;
 planWorkspaceReplacement.mockImplementationOnce(async(...args:Parameters<typeof original>)=>{
  args[2]?.({completed:0,total:1});
  await new Promise<void>(resolve=>{finish=resolve;});
  return original(...args);
 });
 const check=screen.getByRole('button',{name:'Check matches'});
 fireEvent.click(check);
 await waitFor(()=>expect(finish).toBeDefined());
 fireEvent.click(screen.getByRole('button',{name:'Stop checking'}));
 expect(screen.getByRole('dialog',{name:'Replace text'})).toBeVisible();
 expect(screen.getByLabelText('Find text')).toHaveValue('Alpha');
 expect(screen.getByLabelText('Find text')).toHaveFocus();
 expect(screen.getByLabelText('Replace with')).toHaveValue('New');
 expect(check).toBeDisabled();
 await act(async()=>finish());
 expect(screen.getByRole('button',{name:'Preview replacements'})).toBeDisabled();
 expect(screen.queryByRole('alert')).not.toBeInTheDocument();
 expect(check).toBeEnabled();
 fireEvent.click(check);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Preview replacements'})).toBeEnabled());
 expect(screen.getByRole('checkbox',{name:/Page 1, match 1/})).not.toBeChecked();
 expect(planWorkspaceReplacement).toHaveBeenLastCalledWith('session',expect.objectContaining({selected:[{pageId,matchIndex:1},{pageId,matchIndex:2}]}),expect.any(Function));
});
