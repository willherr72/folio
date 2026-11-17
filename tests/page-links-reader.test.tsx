import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import type {FolioAdapter} from '../src/editor/adapter';
import type {PageLink,PageLinks,PagePlan} from '../src/editor/types';
import {usePageLinks} from '../src/editor/use-page-links';
import {PageLinkLayer} from '../src/components/PageLinkLayer';

afterEach(cleanup);
const page:PagePlan={id:'origin',sourceId:'source',pageIndex:0,width:600,height:800,rotation:0,overlays:[]};
const link=():PageLink=>({annotationIndex:0,regions:[[{x:70,y:50},{x:320,y:50},{x:320,y:90},{x:70,y:90}]],target:{pageIndex:1,point:{x:72,y:72}}});
const reply=():PageLinks=>({links:[link()],hiddenCount:0,unsupportedCount:0});
function pending<T>(){let resolve!:(value:T)=>void;const promise=new Promise<T>(r=>resolve=r);return{promise,resolve};}
const adapter=(list:()=>Promise<PageLinks>)=>({listPageLinks:list}as unknown as FolioAdapter);
function Probe({provider,owner=page,enabled=true,onFollow=vi.fn()}:{provider:FolioAdapter;owner?:PagePlan;enabled?:boolean;onFollow?:ReturnType<typeof vi.fn>}){
 const result=usePageLinks(provider,owner,enabled);
 return <><output>{result.error?'unavailable':result.loading?'loading':'ready'}</output><svg><PageLinkLayer page={owner} links={result.links} destinationPageNumber={()=>2} onFollow={onFollow}/></svg></>;
}
describe('mounted source link inspection',()=>{
 it('copies the provider result at its own settlement before later mutation',async()=>{
  const deferred=pending<PageLinks>(),follow=vi.fn(),source=reply();render(<Probe provider={adapter(()=>deferred.promise)} onFollow={follow}/>);
  await act(async()=>{deferred.resolve(source);await deferred.promise;source.links[0].regions[0][0].x=999;source.links[0].target.point!.x=999;});
  const target=await screen.findByRole('link',{name:'Go to page 2'});expect(target.querySelector('polygon')).toHaveAttribute('points','70,50 320,50 320,90 70,90');
  fireEvent.keyDown(target,{key:'Enter'});expect(follow).toHaveBeenCalledWith(page,expect.objectContaining({target:{pageIndex:1,point:{x:72,y:72}}}));
 });
 it('drops a late result after the source or provider changes',async()=>{
  const first=pending<PageLinks>(),second=pending<PageLinks>();const old=adapter(()=>first.promise),next=adapter(()=>second.promise);
  const view=render(<Probe provider={old}/>);view.rerender(<Probe provider={next} owner={{...page,sourceId:'new-source'}}/>);
  await act(async()=>first.resolve(reply()));expect(screen.queryByRole('link')).not.toBeInTheDocument();
  await act(async()=>second.resolve(reply()));expect(await screen.findByRole('link')).toHaveAccessibleName('Go to page 2');
 });
 it('does not inspect while disabled and hides late results after disabling',async()=>{
  const deferred=pending<PageLinks>(),list=vi.fn(()=>deferred.promise),provider=adapter(list);
  const view=render(<Probe provider={provider} enabled={false}/>);expect(list).not.toHaveBeenCalled();
  view.rerender(<Probe provider={provider}/>);await waitFor(()=>expect(list).toHaveBeenCalledTimes(1));
  view.rerender(<Probe provider={provider} enabled={false}/>);await act(async()=>deferred.resolve(reply()));expect(screen.queryByRole('link')).not.toBeInTheDocument();
 });
 it('retains the adapter receiver and responds to method replacement on the same object',async()=>{
  const old=pending<PageLinks>();let provider:FolioAdapter;
  const list=vi.fn(function(this:FolioAdapter){expect(this).toBe(provider);return old.promise;});provider=adapter(list);
  const view=render(<Probe provider={provider}/>);const replacement=vi.fn().mockResolvedValue(reply());provider.listPageLinks=replacement;
  view.rerender(<Probe provider={provider}/>);expect(await screen.findByRole('link')).toBeInTheDocument();
  await act(async()=>old.resolve({links:[],unsupportedCount:0,hiddenCount:0}));expect(screen.getByRole('link')).toBeInTheDocument();expect(replacement).toHaveBeenCalledWith('source',0);
 });
 it('handles malformed data and synchronous provider failure without breaking the page',async()=>{
  const view=render(<Probe provider={adapter(async()=>({links:'bad'}as unknown as PageLinks))}/>);expect(await screen.findByText('unavailable')).toBeInTheDocument();expect(screen.queryByRole('link')).not.toBeInTheDocument();
  view.rerender(<Probe provider={adapter(()=>{throw new Error('untrusted provider details');})}/>);await waitFor(()=>expect(screen.getByText('unavailable')).toBeInTheDocument());expect(screen.queryByText('untrusted provider details')).not.toBeInTheDocument();
 });
});
describe('keyboard link regions',()=>{
 it('keeps one pointer-transparent focus stop per visible link, with Enter and accessibility activation',()=>{
  const follow=vi.fn(),a=link();a.regions.push([{x:70,y:100},{x:320,y:100},{x:320,y:140},{x:70,y:140}]);
  render(<svg><PageLinkLayer page={page} links={[a]} destinationPageNumber={()=>2} onFollow={follow}/></svg>);
  const target=screen.getByRole('link',{name:'Go to page 2'});expect(target).toHaveAttribute('tabindex','0');expect(target).toHaveStyle({pointerEvents:'none'});expect(target.querySelectorAll('polygon')).toHaveLength(2);
  fireEvent.keyDown(target,{key:' '});expect(follow).not.toHaveBeenCalled();fireEvent.keyDown(target,{key:'Enter'});expect(follow).toHaveBeenCalledTimes(1);
  fireEvent.click(target,{detail:0});expect(follow).toHaveBeenCalledTimes(2);fireEvent.click(target,{detail:1});expect(follow).toHaveBeenCalledTimes(2);
 });
 it('removes wholly hidden link focus targets and clips retained polygons',()=>{
  const follow=vi.fn(),owner={...page,crop:{x:100,y:60,width:100,height:20}};
  const view=render(<svg><PageLinkLayer page={owner} links={[link()]} destinationPageNumber={()=>2} onFollow={follow}/></svg>);
  const target=screen.getByRole('link');for(const pair of target.querySelector('polygon')!.getAttribute('points')!.split(' ')){const[x,y]=pair.split(',').map(Number);expect(x).toBeGreaterThanOrEqual(100);expect(x).toBeLessThanOrEqual(200);expect(y).toBeGreaterThanOrEqual(60);expect(y).toBeLessThanOrEqual(80);}
  view.rerender(<svg><PageLinkLayer page={{...owner,crop:{x:400,y:500,width:50,height:50}}} links={[link()]} destinationPageNumber={()=>2} onFollow={follow}/></svg>);expect(screen.queryByRole('link')).not.toBeInTheDocument();
 });
 it('keeps a surviving focus target stable through crop adjustment and disables absent destinations',()=>{
  const follow=vi.fn(),a=link();const view=render(<svg><PageLinkLayer page={page} links={[a]} destinationPageNumber={()=>2} onFollow={follow}/></svg>);
  const target=screen.getByRole('link');target.focus();view.rerender(<svg><PageLinkLayer page={{...page,crop:{x:100,y:60,width:100,height:20}}} links={[a]} destinationPageNumber={()=>2} onFollow={follow}/></svg>);expect(document.activeElement).toBe(target);
  view.rerender(<svg><PageLinkLayer page={page} links={[a]} destinationPageNumber={()=>null} onFollow={follow}/></svg>);expect(screen.getByRole('link')).toHaveAttribute('aria-disabled','true');expect(screen.getByRole('link')).toHaveAttribute('tabindex','-1');fireEvent.keyDown(screen.getByRole('link'),{key:'Enter'});expect(follow).not.toHaveBeenCalled();
 });
});
