import {describe,expect,it} from 'vitest';
import {resolvePageLink,visibleLinkRegions,hitPageLink,primaryLinkActivation,snapshotPageLinks} from '../src/editor/page-links';
import type {PageLink,PagePlan} from '../src/editor/types';

const p=(id:string,sourceId:string,pageIndex:number):PagePlan=>({id,sourceId,pageIndex,width:612,height:792,rotation:0,overlays:[]});
const origin=(id='origin')=>({id,sourceId:'source',pageIndex:0});
const link=(pageIndex=1):PageLink=>({annotationIndex:0,regions:[[{x:70,y:57},{x:320,y:57},{x:320,y:92},{x:70,y:92}]],target:{pageIndex,point:{x:72,y:72}}});
describe('source-owned reader link resolution',()=>{
 it('follows source identity after reorder and skips unrelated imported ordinal matches',()=>{
  const pages=[p('foreign','other',1),p('target','source',1),p('origin','source',0)];
  expect(resolvePageLink(pages,origin('origin'),link())).toEqual({pageId:'target',point:{x:72,y:72}});
 });
 it('keeps a self link on the clicked duplicate and uses first surviving distinct target',()=>{
  const pages=[p('first','source',0),p('second','source',0),p('target1','source',1),p('target2','source',1)];
  expect(resolvePageLink(pages,origin('second'),link(0))?.pageId).toBe('second');
  expect(resolvePageLink(pages,origin('second'),link())?.pageId).toBe('target1');
  expect(resolvePageLink(pages.filter(p=>p.id!=='target1'),origin('second'),link())?.pageId).toBe('target2');
 });
 it('refuses missing origins and deleted/foreign-source destinations',()=>{
  expect(resolvePageLink([p('origin','source',0),p('foreign','other',1)],origin('origin'),link())).toBeNull();
  expect(resolvePageLink([p('target','source',1)],origin('closed-origin'),link())).toBeNull();
 });
 it('uses target-owned viewport coordinates only for unspecified destination axes',()=>{
  const pages=[p('origin','source',0),p('target','source',1)];const a=link();a.target.point={x:null,y:72};
  expect(resolvePageLink(pages,origin('origin'),a,{pageId:'target',point:{x:200,y:400},zoom:100})).toEqual({pageId:'target',point:{x:200,y:72}});
  expect(resolvePageLink(pages,origin('origin'),a,{pageId:'origin',point:{x:200,y:400},zoom:100})).toEqual({pageId:'target',point:{x:0,y:72}});
 });
 it('clamps destination anchors to the current retained crop before workspace rotation',()=>{
  const pages=[p('origin','source',0),{...p('target','source',1),rotation:90 as const,crop:{x:100,y:200,width:300,height:400}}];
  expect(resolvePageLink(pages,origin('origin'),link())).toEqual({pageId:'target',point:{x:100,y:200}});
 });
 it('rejects unbounded and malformed native target geometry',()=>{
  const pages=[p('origin','source',0),p('target','source',1)];const a=link();a.target.point={x:NaN,y:1};
  expect(resolvePageLink(pages,origin('origin'),a)).toBeNull();a.target.point={x:1,y:1};a.target.pageIndex=1.5;
  expect(resolvePageLink(pages,origin('origin'),a)).toBeNull();
 });
});
describe('reader link hit regions and selection ownership',()=>{
 it('clips keyboard regions to visible page crop and removes wholly hidden links',()=>{
  const page={...p('origin','source',0),crop:{x:100,y:50,width:100,height:100}};
  const regions=visibleLinkRegions(link(),page);expect(regions).toHaveLength(1);expect(regions[0]).toHaveLength(4);
  expect(regions[0].map(p=>p.x).sort((a,b)=>a-b)).toEqual([100,100,200,200]);expect(regions[0].map(p=>p.y).sort((a,b)=>a-b)).toEqual([57,57,92,92]);
  expect(visibleLinkRegions(link(),{...page,crop:{x:400,y:500,width:50,height:50}})).toEqual([]);
 });
 it('hits the actual convex quad instead of its enclosing rectangle',()=>{
  const a=link();a.regions=[[{x:100,y:50},{x:150,y:100},{x:100,y:150},{x:50,y:100}]];
  expect(hitPageLink([a],p('origin','source',0),{x:51,y:51})).toBeNull();
  expect(hitPageLink([a],p('origin','source',0),{x:100,y:100})).toBe(a);
 });
 it('requires a plain primary click and collapsed text selection',()=>{
  const event={button:0,altKey:false,ctrlKey:false,metaKey:false,shiftKey:false};
  expect(primaryLinkActivation(event,true)).toBe(true);
  expect(primaryLinkActivation(event,false)).toBe(false);
  for(const key of ['altKey','ctrlKey','metaKey','shiftKey'])expect(primaryLinkActivation({...event,[key]:true},true)).toBe(false);
  expect(primaryLinkActivation({...event,button:1},true)).toBe(false);
 });
});

describe('late ownership and provider snapshots',()=>{
 it('refuses an old source result after the same workspace page id is rebound',()=>{
  const pages=[p('origin','new-source',0),p('target','new-source',1)];
  expect(resolvePageLink(pages,origin(),link())).toBeNull();
 });
 it('clips rectangle destinations and clamps wholly hidden targets to the retained edge',()=>{
  const pages=[p('origin','source',0),{...p('target','source',1),crop:{x:100,y:200,width:300,height:400}}];
  const a=link();a.target={pageIndex:1,rect:{x:10,y:10,width:200,height:200}};
  expect(resolvePageLink(pages,origin(),a)).toEqual({pageId:'target',rect:{x:100,y:200,width:110,height:10}});
  a.target.rect={x:700,y:900,width:20,height:20};
  expect(resolvePageLink(pages,origin(),a)).toEqual({pageId:'target',point:{x:400,y:600}});
 });
 it('copies each settled provider result before it can mutate',()=>{
  const supplied={links:[link()],unsupportedCount:0,hiddenCount:0};const owned=snapshotPageLinks(supplied);
  supplied.links[0].regions[0][0].x=999;supplied.links[0].target.point!.x=999;supplied.links.length=0;
  expect(owned.links).toHaveLength(1);expect(owned.links[0].regions[0][0].x).toBe(70);expect(owned.links[0].target.point!.x).toBe(72);
 });
 it('rejects malformed, duplicate and oversized provider data',()=>{
  const reply=(links:unknown[])=>({links,unsupportedCount:0,hiddenCount:0});
  for(const v of [null,reply([link(),link()]),reply([{...link(),regions:[[{x:0,y:0}]]}]),reply([{...link(),target:{pageIndex:-1}}]),reply([{...link(),target:{pageIndex:1,point:{x:Infinity,y:0}}}])])expect(()=>snapshotPageLinks(v)).toThrow();
  const huge=Array.from({length:1000},(_,i)=>({...link(),annotationIndex:i,regions:Array.from({length:32},()=>link().regions[0])}));
  expect(()=>snapshotPageLinks(reply(huge))).toThrow();
 });
});
