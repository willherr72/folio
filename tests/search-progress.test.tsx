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
