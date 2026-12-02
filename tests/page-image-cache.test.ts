import {afterEach,describe,expect,it,vi} from 'vitest';
import {PageImageCache} from '../src/editor/page-image-cache';

const page=(pageIndex:number,sourceId='source')=>({sourceId,pageIndex,width:612,height:792});
const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const revoke=vi.fn();
afterEach(()=>{vi.restoreAllMocks();revoke.mockReset();});
function backend(){
 Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:revoke});
 const pending:Array<{index:number;resolve:(url:string)=>void;reject:(error:Error)=>void}>=[];
 const renderPage=vi.fn((_source:string,index:number)=>new Promise<string>((resolve,reject)=>pending.push({index,resolve,reject})));
 return {adapter:{renderPage},pending};
}

function pngBackend(contents: Record<string, number[]>) {
 backend();
 let nextUrl = 0;
 const create = vi.fn((_blob?: Blob) => `blob:page-${++nextUrl}`);
 Object.defineProperty(URL, 'createObjectURL', {configurable: true, value: create});
 const renderPage = vi.fn(async () => create());
 const renderPageBytes = vi.fn(async (source: string) => Uint8Array.from(contents[source]).buffer);
 return {adapter: {renderPage, renderPageBytes}, create};
}

describe('page image cache scheduling and ownership',()=>{
 it('shares identical native PNG bytes across sources while retaining independent leases', async () => {
  const cache = new PageImageCache();
  const {adapter, create} = pngBackend({original: [1, 2, 3], edit: [1, 2, 4], restored: [1, 2, 3]});
  const original = cache.acquire(adapter, page(0, 'original'), 826);
  const edited = cache.acquire(adapter, page(0, 'edit'), 826);
  const restored = cache.acquire(adapter, page(0, 'restored'), 826);
  const [firstUrl, editedUrl, restoredUrl] = await Promise.all([original.request, edited.request, restored.request]);
  expect(restoredUrl).toBe(firstUrl);
  expect(editedUrl).not.toBe(firstUrl);
  expect(create).toHaveBeenCalledTimes(2);
  expect(adapter.renderPage).not.toHaveBeenCalled();
  expect(adapter.renderPageBytes.mock.calls).toEqual([['original', 0, 826], ['edit', 0, 826], ['restored', 0, 826]]);

  const stopDisplaying = restored.retainDisplayedImage()!;
  original.release();cache.clear(['original']);
  restored.release();cache.clear(['restored']);
  expect(revoke).not.toHaveBeenCalled();
  stopDisplaying();
  expect(revoke.mock.calls).toEqual([[firstUrl]]);
  edited.release();cache.clear(['edit']);
  expect(revoke.mock.calls).toEqual([[firstUrl], [editedUrl]]);
 });

 it('excludes an invalid shared URL from all future acquisitions and retains existing viewers', async () => {
  const cache = new PageImageCache();
  const {adapter} = pngBackend({a: [7, 8], b: [7, 8]});
  const a = cache.acquire(adapter, page(0, 'a'), 600);
  const b = cache.acquire(adapter, page(0, 'b'), 600);
  const failedUrl = await a.request;
  expect(await b.request).toBe(failedUrl);
  cache.invalidate(a.key, failedUrl);
  const retry = cache.acquire(adapter, page(0, 'b'), 600);
  const retryUrl = await retry.request;
  expect(retryUrl).not.toBe(failedUrl);
  a.release();
  expect(revoke).not.toHaveBeenCalled();
  b.release();
  expect(revoke.mock.calls).toEqual([[failedUrl]]);
  retry.release();cache.clear(['b']);
  expect(revoke.mock.calls).toEqual([[failedUrl], [retryUrl]]);
 });

 it('discards bytes from an abandoned source before creating an image URL', async () => {
  const cache = new PageImageCache();
  const {adapter, create} = pngBackend({fresh: [1, 2, 3]});
  let complete!: (bytes: ArrayBuffer) => void;
  adapter.renderPageBytes.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  const old = cache.acquire(adapter, page(0, 'old'), 600);
  const abandoned = expect(old.request).rejects.toThrow('Page render no longer needed');
  old.release();cache.clear(['old']);
  const fresh = cache.acquire(adapter, page(0, 'fresh'), 600);
  await fresh.request;
  complete(Uint8Array.from([1, 2, 3]).buffer);
  await abandoned;
  expect(create).toHaveBeenCalledTimes(1);
  expect(revoke).not.toHaveBeenCalled();
  fresh.release();cache.clear(['fresh']);
  expect(revoke).toHaveBeenCalledTimes(1);
 });
 it('gives a fresh render after clear while the old result is still in flight',async()=>{
  const cache=new PageImageCache(),{adapter,pending}=backend();
  const old=cache.acquire(adapter,page(0),600);
  cache.clear(['source']);
  const next=cache.acquire(adapter,page(0),600);
  expect(next.request).not.toBe(old.request);
  expect(adapter.renderPage).toHaveBeenCalledTimes(2);
  pending[1].resolve('blob:fresh');expect(await next.request).toBe('blob:fresh');
  pending[0].resolve('blob:old');expect(await old.request).toBe('blob:old');
  const stopDisplaying=old.retainDisplayedImage()!;
  expect(revoke).not.toHaveBeenCalled();
  old.release();expect(revoke).not.toHaveBeenCalled();
  const again=cache.acquire(adapter,page(0),600);
  expect(again.request).toBe(next.request);
  stopDisplaying();stopDisplaying();
  expect(revoke.mock.calls).toEqual([['blob:old']]);
  next.release();again.release();cache.clear(['source']);
  expect(revoke.mock.calls).toEqual([['blob:old'],['blob:fresh']]);
 });

 it('counts a retired displayed raster toward the decoded image budget',async()=>{
  const cache=new PageImageCache();backend();
  const adapter={renderPage:vi.fn((_source:string,index:number)=>Promise.resolve(`blob:${index}`))};
  const displayed=cache.acquire(adapter,page(0,'old'),2400);
  await displayed.request;
  const release=displayed.retainDisplayedImage()!;
  cache.clear(['old']);
  displayed.release();
  const idle=cache.acquire(adapter,page(1,'current'),2400);
  await idle.request;
  idle.release();
  expect(revoke.mock.calls).toEqual([['blob:1']]);
  release();
  expect(revoke.mock.calls).toEqual([['blob:1'],['blob:0']]);
 });

 it('replaces an invalid raster while preserving outstanding leases',async()=>{
  const cache=new PageImageCache(),{adapter,pending}=backend();
  const original=cache.acquire(adapter,page(0),600),shared=cache.acquire(adapter,page(0),600);
  await tick();pending[0].resolve('blob:invalid');await original.request;
  cache.invalidate(original.key,'blob:invalid');
  const fresh=cache.acquire(adapter,page(0),600);
  await tick();pending[1].resolve('blob:fresh');await fresh.request;
  original.release();expect(revoke).not.toHaveBeenCalled();
  shared.release();expect(revoke.mock.calls).toEqual([['blob:invalid']]);
  cache.invalidate(original.key,'blob:invalid');
  const reused=cache.acquire(adapter,page(0),600);
  expect(reused.request).toBe(fresh.request);
  fresh.release();reused.release();cache.clear(['source']);
  expect(revoke.mock.calls).toEqual([['blob:invalid'],['blob:fresh']]);
 });

 it('prunes decoded idle images within32MiB and still reuses the recent page',async()=>{
  const cache=new PageImageCache();backend();let generation=0;
  const adapter={renderPage:vi.fn((_source:string,index:number)=>Promise.resolve(`blob:${generation++}:${index}`))};
  const portrait=(index:number)=>({...page(index),width:800,height:1600});
  for(let index=0;index<7;index++){
   const lease=cache.acquire(adapter,portrait(index),800);await lease.request;lease.release();
  }
  // Seven decoded5.12MB portraits exceed32MiB despite any small PNG encoding.
  expect(revoke).toHaveBeenCalledWith('blob:0:0');
  const recent=cache.acquire(adapter,portrait(6),800);expect(await recent.request).toBe('blob:6:6');
  expect(adapter.renderPage).toHaveBeenCalledTimes(7);recent.release();
  const cold=cache.acquire(adapter,portrait(0),800);expect(await cold.request).toBe('blob:7:0');
  expect(adapter.renderPage).toHaveBeenCalledTimes(8);cold.release();cache.clear(['source']);
 });

 it('keeps shared mounted large rasters while pruning additional idle decoded images',async()=>{
  const cache=new PageImageCache();backend();
  const adapter={renderPage:vi.fn((_source:string,index:number)=>Promise.resolve(`blob:large-${index}`))};
  const a=cache.acquire(adapter,page(0),2400),shared=cache.acquire(adapter,page(0),2400),b=cache.acquire(adapter,page(1),2400);
  await Promise.all([a.request,shared.request,b.request]);expect(revoke).not.toHaveBeenCalled();
  const idle=cache.acquire(adapter,page(2),2400);await idle.request;idle.release();
  expect(revoke.mock.calls.map(x=>x[0])).toEqual(['blob:large-2']);
  a.release();expect(revoke).not.toHaveBeenCalledWith('blob:large-0');
  shared.release();expect(revoke).toHaveBeenCalledWith('blob:large-0');
  expect(revoke).not.toHaveBeenCalledWith('blob:large-1');b.release();cache.clear(['source']);
 });

 it('starts at most two renders and skips abandoned queued pages',async()=>{
  const cache=new PageImageCache(),{adapter,pending}=backend();
  const leases=Array.from({length:30},(_,i)=>cache.acquire(adapter,page(i),600));
  const settled=Promise.allSettled(leases.map(x=>x.request));
  await tick();expect(adapter.renderPage).toHaveBeenCalledTimes(2);
  for(let i=2;i<29;i++)leases[i].release();
  pending[0].resolve('blob:first');await tick();
  expect(adapter.renderPage.mock.calls.map(x=>x[1])).toEqual([0,1,29]);
  pending[1].resolve('blob:second');pending[2].resolve('blob:last');await settled;
  for(const lease of leases)lease.release();cache.clear(['source']);
  expect(revoke.mock.calls.map(x=>x[0]).sort()).toEqual(['blob:first','blob:last','blob:second']);
 });

 it('keeps a queued render when another consumer still owns it',async()=>{
  const cache=new PageImageCache(),{adapter,pending}=backend();
  const first=cache.acquire(adapter,page(0),600),second=cache.acquire(adapter,page(1),600);
  const left=cache.acquire(adapter,page(2),600),right=cache.acquire(adapter,page(2),600);
  expect(left.request).toBe(right.request);left.release();left.release();
  await tick();pending[0].resolve('blob:zero');await tick();
  expect(adapter.renderPage.mock.calls.map(x=>x[1])).toEqual([0,1,2]);
  pending[1].resolve('blob:one');pending[2].resolve('blob:two');await right.request;
  cache.clear(['source']);expect(revoke).not.toHaveBeenCalledWith('blob:two');
  right.release();expect(revoke.mock.calls.filter(x=>x[0]==='blob:two')).toHaveLength(1);
  first.release();second.release();
 });

 it('keeps background renders from filling both slots before a page is selected',async()=>{
  const cache=new PageImageCache(),{adapter,pending}=backend();
  const thumbnail=cache.acquire(adapter,page(0),240,'thumbnail');
  const abandoned=cache.acquire(adapter,page(1),600,'prefetch');
  const abandonedResult=abandoned.request.catch(error=>error);
  expect(pending.map(job=>job.index)).toEqual([0]);
  const selected=cache.acquire(adapter,page(2),600,'selected');
  expect(pending.map(job=>job.index)).toEqual([0,2]);
  abandoned.release();
  expect(await abandonedResult).toBeInstanceOf(Error);
  pending[1].resolve('blob:selected');expect(await selected.request).toBe('blob:selected');
  pending[0].resolve('blob:thumbnail');await thumbnail.request;
  expect(pending.map(job=>job.index)).toEqual([0,2]);
  thumbnail.release();selected.release();cache.clear(['source']);
 });

 it('starts a queued prefetch immediately when its page becomes selected',async()=>{
  const cache=new PageImageCache(),{adapter,pending}=backend();
  const thumb=cache.acquire(adapter,page(0),240,'thumbnail');
  const next=cache.acquire(adapter,page(1),600,'prefetch');
  expect(pending.map(job=>job.index)).toEqual([0]);
  next.setPriority('selected');
  expect(pending.map(job=>job.index)).toEqual([0,1]);
  pending[1].resolve('blob:selected');await next.request;
  pending[0].resolve('blob:thumbnail');await thumb.request;
  thumb.release();next.release();cache.clear(['source']);
 });

 it('demotes a shared queued render when its higher priority viewer leaves',async()=>{
  const cache=new PageImageCache(),{adapter,pending}=backend();
  const first=cache.acquire(adapter,page(0),600),second=cache.acquire(adapter,page(1),600);
  const thumbnail=cache.acquire(adapter,page(2),240,'thumbnail');
  const laterThumbnail=cache.acquire(adapter,page(3),240,'thumbnail');
  const shared=cache.acquire(adapter,page(3),240,'prefetch');
  const nearby=cache.acquire(adapter,page(4),600,'prefetch');
  expect(shared.request).toBe(laterThumbnail.request);
  shared.setPriority('selected');
  shared.release();
  shared.setPriority('selected');

  pending[0].resolve('blob:first');await tick();
  expect(pending.map(job=>job.index)).toEqual([0,1,4]);
  pending[1].resolve('blob:second');await tick();
  expect(pending.map(job=>job.index)).toEqual([0,1,4]);
  pending[2].resolve('blob:nearby');await tick();
  expect(pending.map(job=>job.index)).toEqual([0,1,4,2]);
  pending[3].resolve('blob:thumbnail');await tick();
  expect(pending.map(job=>job.index)).toEqual([0,1,4,2,3]);
  pending[4].resolve('blob:shared');
  expect(await shared.request).toBe('blob:shared');
  for(const lease of [first,second,thumbnail,laterThumbnail,nearby])lease.release();
  cache.clear(['source']);
 });

 it('does not share same-id documents from different adapters',async()=>{
  const cache=new PageImageCache();backend();
  const a={renderPage:vi.fn().mockResolvedValue('blob:a')},b={renderPage:vi.fn().mockResolvedValue('blob:b')};
  const left=cache.acquire(a,page(0),600),right=cache.acquire(b,page(0),600);
  expect(left.key).not.toBe(right.key);expect(await left.request).toBe('blob:a');expect(await right.request).toBe('blob:b');
  left.release();right.release();cache.clear(['source']);
  expect(revoke.mock.calls.map(x=>x[0]).sort()).toEqual(['blob:a','blob:b']);
 });

 it('releases a disposed running result exactly once without cancelling another live page',async()=>{
  const cache=new PageImageCache(),{adapter,pending}=backend();
  const discarded=cache.acquire(adapter,page(0,'old'),600),visible=cache.acquire(adapter,page(1,'current'),600);
  await tick();cache.clear(['old']);discarded.release();discarded.release();
  pending[0].resolve('blob:old');pending[1].resolve('blob:current');await tick();
  expect(revoke.mock.calls.filter(x=>x[0]==='blob:old')).toHaveLength(1);
  expect(revoke).not.toHaveBeenCalledWith('blob:current');
  visible.release();cache.clear(['current']);
 });

 it('frees slots after rejected renders and permits a cold retry',async()=>{
  const cache=new PageImageCache(),{adapter,pending}=backend();
  const failed=cache.acquire(adapter,page(0),600),other=cache.acquire(adapter,page(1),600),queued=cache.acquire(adapter,page(2),600);
  const settled=Promise.allSettled([failed.request,other.request,queued.request]);
  await tick();pending[0].reject(new Error('backend failed'));await tick();
  expect(adapter.renderPage.mock.calls.map(x=>x[1])).toEqual([0,1,2]);
  const retry=cache.acquire(adapter,page(0),600);failed.release();
  pending[1].resolve('blob:one');await tick();expect(adapter.renderPage.mock.calls.map(x=>x[1])).toEqual([0,1,2,0]);
  pending[2].resolve('blob:two');pending[3].resolve('blob:retry');await settled;await retry.request;
  other.release();queued.release();retry.release();cache.clear(['source']);
 });

 it('handles a synchronous adapter error without leaving the queue blocked',async()=>{
  const cache=new PageImageCache();backend();
  const adapter={renderPage:vi.fn((_source:string,index:number):Promise<string>=>{
   if(index===0)throw new Error('sync failure');return Promise.resolve('blob:'+index);
  })};
  const leases=[0,1,2].map(i=>cache.acquire(adapter,page(i),600));
  const result=await Promise.allSettled(leases.map(x=>x.request));
  expect(result.map(x=>x.status)).toEqual(['rejected','fulfilled','fulfilled']);
  expect(adapter.renderPage).toHaveBeenCalledTimes(3);for(const lease of leases)lease.release();cache.clear(['source']);
 });

 it('retains mounted previews above sixty entries and evicts the oldest idle entries',async()=>{
  const cache=new PageImageCache();backend();
  const adapter={renderPage:vi.fn((_source:string,index:number)=>Promise.resolve(`blob:${index}`))};
  const leases=Array.from({length:65},(_,i)=>cache.acquire(adapter,page(i),240));
  await Promise.all(leases.map(x=>x.request));expect(revoke).not.toHaveBeenCalled();
  for(const lease of leases)lease.release();
  expect(revoke.mock.calls.map(x=>x[0])).toEqual(['blob:0','blob:1','blob:2','blob:3','blob:4']);
  const recent=cache.acquire(adapter,page(64),240);await recent.request;
  expect(adapter.renderPage).toHaveBeenCalledTimes(65);recent.release();cache.clear(['source']);
 });

 it('drops an oversize decoded-image estimate as soon as its last viewer leaves',async()=>{
  const cache=new PageImageCache();backend();
  const adapter={renderPage:vi.fn().mockResolvedValue('blob:tall')};
  const lease=cache.acquire(adapter,{...page(0),width:600,height:3000},2400);await lease.request;
  expect(revoke).not.toHaveBeenCalled();lease.release();expect(revoke).toHaveBeenCalledTimes(1);expect(revoke).toHaveBeenCalledWith('blob:tall');
  cache.clear(['source']);expect(revoke).toHaveBeenCalledTimes(1);
 });
});
