import {act,cleanup,renderHook,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {createDemoAdapter} from '../src/editor/adapter';
import {clearSearchTextCache,useDocumentSearch} from '../src/editor/search';
import type {PagePlan,PageText} from '../src/editor/types';

const sourceId='progress-workload';
const page:PagePlan={id:'page-0',sourceId,pageIndex:0,width:600,height:800,rotation:0,overlays:[]};
const text=(value:string):PageText=>({characters:Array.from(value,(text,index)=>({text,x:10+index*5,y:20,width:5,height:10}))});
afterEach(()=>{cleanup();clearSearchTextCache([sourceId]);});

it('classifies each page once instead of revisiting prior owners and crops for every progress update',async()=>{
 let ownerReads=0,cropReads=0;
 const pages=Array.from({length:80},(_,pageIndex):PagePlan=>({...page,pageIndex,
  get id(){ownerReads++;return `page-${pageIndex}`;},
  get crop(){cropReads++;return {x:0,y:0,width:300,height:100};},
 }));
 const adapter={...createDemoAdapter(),async getPageText(){return text('hit '.repeat(12));}};
 const hook=renderHook(()=>useDocumentSearch(adapter,pages,'hit',true));
 await waitFor(()=>expect(hook.result.current.searching).toBe(false));
 expect(hook.result.current.matches).toHaveLength(960);
 expect(hook.result.current.matches[0].pageId).toBe('page-0');
 expect(hook.result.current.matches[959].pageId).toBe('page-79');
 expect(ownerReads,'page ownership reads must scale with new results').toBeLessThanOrEqual(960*20);
 expect(cropReads,'crop reads must scale with new results').toBeLessThanOrEqual(960*20);
});

it('preserves earlier progress snapshots while later pages add their own visible results',async()=>{
 let finish!:(value:PageText)=>void;
 const adapter={...createDemoAdapter(),getPageText(_source:string,index:number){
  return index===0?Promise.resolve(text('hit')):new Promise<PageText>(resolve=>{finish=resolve;});
 }};
 const pages=[page,{...page,id:'page-copy',pageIndex:1,crop:{x:0,y:0,width:40,height:50}}];
 const hook=renderHook(()=>useDocumentSearch(adapter,pages,'hit',true));
 await waitFor(()=>expect(hook.result.current.matches).toHaveLength(1));
 const earlier=hook.result.current.matches;
 await waitFor(()=>expect(finish).toBeTypeOf('function'));
 await act(async()=>finish(text('hit                  hit')));
 await waitFor(()=>expect(hook.result.current.searching).toBe(false));
 expect(earlier).toHaveLength(1);
 expect(hook.result.current.matches.map(match=>match.pageId)).toEqual(['page-0','page-copy']);
 expect(hook.result.current.matches).not.toBe(earlier);
});

it('publishes page progress before any matches and reuses the empty result snapshot',async()=>{
 let second!:(value:PageText)=>void,finish!:(value:PageText)=>void;
 const pages=Array.from({length:3},(_,pageIndex)=>({...page,id:`page-${pageIndex}`,pageIndex}));
 const secondPage=new Promise<PageText>(resolve=>{second=resolve;});
 const lastPage=new Promise<PageText>(resolve=>{finish=resolve;});
 const adapter={...createDemoAdapter(),getPageText(_source:string,index:number){
  return index===0?Promise.resolve(text('other')):index===1?secondPage:lastPage;
 }};
 const hook=renderHook(()=>useDocumentSearch(adapter,pages,'hit',true));
 expect(hook.result.current.progress).toEqual({completed:0,total:3,retrying:false});
 await waitFor(()=>expect(hook.result.current.progress).toEqual({completed:1,total:3,retrying:false}));
 const matches=hook.result.current.matches;
 await act(async()=>second(text('other')));
 await waitFor(()=>expect(hook.result.current.progress).toEqual({completed:2,total:3,retrying:false}));
 expect(hook.result.current.matches).toBe(matches);
 await act(async()=>finish(text('hit')));
 expect(hook.result.current.progress).toBeUndefined();
 expect(hook.result.current.matches.map(match=>match.pageId)).toEqual(['page-2']);
});

it('retries just the failed page and merges its matches into document order',async()=>{
 let finish!:(value:PageText)=>void;
 const getPageText=vi.fn((_source:string,index:number)=>Promise.resolve(text('hit')))
  .mockRejectedValueOnce(new Error('Page unavailable'));
 const adapter={...createDemoAdapter(),getPageText};
 const pages=[page,{...page,id:'page-1',pageIndex:1}];
 const hook=renderHook(()=>useDocumentSearch(adapter,pages,'hit',true));
 await waitFor(()=>expect(hook.result.current.searching).toBe(false));
 expect(hook.result.current.error).toContain('Page 1: Page unavailable');
 expect(hook.result.current.matches.map(match=>match.pageId)).toEqual(['page-1']);
 const retained=hook.result.current.matches;
 getPageText.mockImplementationOnce(()=>new Promise<PageText>(resolve=>{finish=resolve;}));
 act(()=>{hook.result.current.retryFailedPages?.();});
 expect(hook.result.current.searching).toBe(true);
 expect(hook.result.current.progress).toEqual({completed:0,total:1,retrying:true});
 expect(hook.result.current.matches).toBe(retained);
 await waitFor(()=>expect(finish).toBeTypeOf('function'));
 await act(async()=>finish(text('hit')));
 await waitFor(()=>expect(hook.result.current.searching).toBe(false));
 expect(hook.result.current.error).toBeNull();
 expect(hook.result.current.progress).toBeUndefined();
 expect(hook.result.current.retryFailedPages).toBeUndefined();
 expect(hook.result.current.matches.map(match=>match.pageId)).toEqual(['page-0','page-1']);
 expect(hook.result.current.matches[1]).toBe(retained[0]);
 expect(getPageText.mock.calls.map(([,index])=>index)).toEqual([0,1,0]);
});

it('batches fast progress, flushes before a slow page finishes, and keeps the first match immediate',async()=>{
 vi.useFakeTimers();
 try{
  const pages=Array.from({length:33},(_,pageIndex)=>({...page,id:`page-${pageIndex}`,pageIndex}));
  const waiting:Array<(value:PageText)=>void>=[];
  const adapter={...createDemoAdapter(),getPageText:()=>new Promise<PageText>(resolve=>waiting.push(resolve))};
  const snapshots:number[]=[];
  const hook=renderHook(()=>{
   const state=useDocumentSearch(adapter,pages,'hit',true);
   snapshots.push(state.matches.length);
   return state;
  });
  await act(async()=>vi.advanceTimersByTimeAsync(120));
  for(let index=0;index<32;index++){
   await act(async()=>waiting[index](text('hit')));
   if(index===0)expect(hook.result.current.matches).toHaveLength(1);
   await act(async()=>vi.advanceTimersByTimeAsync(1));
  }
  expect(hook.result.current.matches.length).toBeLessThan(32);
  expect(new Set(snapshots).size).toBeLessThan(6);
  await act(async()=>vi.advanceTimersByTimeAsync(60));
  expect(hook.result.current).toMatchObject({searching:true});
  expect(hook.result.current.matches).toHaveLength(32);
  await act(async()=>waiting[32](text('hit')));
  expect(hook.result.current).toMatchObject({searching:false});
  expect(hook.result.current.matches).toHaveLength(33);
 }finally{vi.useRealTimers();}
});

it('retains all matches across individually bounded overlays when their page total exceeds the function argument limit',async()=>{
 vi.useFakeTimers();
 try{
  const line='a'.repeat(127);
  const denseText=(line+'\n').repeat(255)+line+'a';
  const overlays=Array.from({length:8},(_,index)=>({id:`dense-${index}`,type:'text' as const,
   text:denseText,x:20,y:20+index*20,fontSize:12,color:'#000000'}));
  const pages=[{...page,width:1000,height:4100,overlays}];
  const adapter={...createDemoAdapter(),async getPageText(){return {characters:[]};}};
  const hook=renderHook(()=>useDocumentSearch(adapter,pages,'a',true));
  await act(async()=>{await vi.advanceTimersByTimeAsync(120);});
  expect(hook.result.current.searching).toBe(false);
  expect(hook.result.current.matches).toHaveLength(260104);
  expect(hook.result.current.matches[0].id).toBe('page-0:overlay:dense-0:0');
  expect(hook.result.current.matches[260103].id).toBe('page-0:overlay:dense-7:32767');
 }finally{vi.useRealTimers();}
});
