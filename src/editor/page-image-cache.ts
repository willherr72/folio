import type {FolioAdapter} from './adapter';
import {PageRenderQueue,pageRenderQueue,type PageImagePriority,type PageRenderTicket} from './page-render-queue';

type Adapter=Pick<FolioAdapter,'renderPage'|'renderPageBytes'>;
type Page={sourceId:string;pageIndex:number;width:number;height:number};
type SharedRaster = {bucket: string; bytes: Uint8Array; url: string; owners: number};
type Entry={
 key:string;sourceId:string;references:number;estimatedBytes:number;
 priorityCounts:Record<PageImagePriority,number>;job?:PageRenderTicket;
 phase:'queued'|'running'|'done';evicted:boolean;revoked:boolean;
 request:Promise<string>;render:()=>Promise<string>;resolve:(url:string)=>void;reject:(error:unknown)=>void;url?:string;
 raster?: SharedRaster;
};

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
 for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return false;
 return true;
}
function entryPriority(entry:Entry):PageImagePriority {
 return entry.priorityCounts.selected>0?'selected':entry.priorityCounts.prefetch>0?'prefetch':'thumbnail';
}
export interface PageImageLease {
 key:string;
 request:Promise<string>;
 setPriority(priority:PageImagePriority):void;
 retainDisplayedImage(): (()=>void)|undefined;
 release():void;
}

/** Owns rendered URLs and queued work. A lease borrows its URL until release. */
export class PageImageCache {
 private readonly entries=new Map<string,Entry>();
 private readonly retired=new Set<Entry>();
 private readonly adapters=new WeakMap<Adapter,number>();
 private readonly rasters = new Map<string, Set<SharedRaster>>();
 private nextAdapter=0;
 constructor(private readonly queue=new PageRenderQueue()) {}

 key(adapter:Adapter,page:Page,pixelWidth:number):string {
  let id=this.adapters.get(adapter);
  if(id===undefined){id=++this.nextAdapter;this.adapters.set(adapter,id);}
  return JSON.stringify([id,page.sourceId,page.pageIndex,Math.round(pixelWidth)]);
 }

 acquire(adapter:Adapter,page:Page,pixelWidth:number,priority:PageImagePriority='selected'):PageImageLease {
  const key=this.key(adapter,page,pixelWidth);
  let entry=this.entries.get(key);
  if(!entry){
   let resolve!:(url:string)=>void,reject!:(error:unknown)=>void;
   const request=new Promise<string>((yes,no)=>{resolve=yes;reject=no;});
   // Releasing a queued lease is normal, including callers that never await it.
   void request.catch(()=>{});
   const created: Entry={key,sourceId:page.sourceId,references:0,priorityCounts:{thumbnail:0,prefetch:0,selected:0},estimatedBytes:pixelWidth*Math.ceil(pixelWidth*page.height/page.width)*4,
    phase:'queued',evicted:false,revoked:false,request,resolve,reject,
    render:()=>adapter.renderPageBytes
     ? adapter.renderPageBytes(page.sourceId,page.pageIndex,pixelWidth).then(buffer=>this.shareRaster(created,adapter,buffer))
     : adapter.renderPage(page.sourceId,page.pageIndex,pixelWidth)};
   entry=created;
   this.entries.set(key,entry);
  }
  const owned=entry;
  this.entries.delete(key);this.entries.set(key,entry);entry.references++;entry.priorityCounts[priority]++;
  this.prune();
  if(!entry.job)this.schedule(entry);
  else entry.job.setPriority(entryPriority(entry));
  let released=false;
  return {key,request:entry.request,setPriority:next=>{
   if(released||entry.phase!=='queued')return;
   owned.priorityCounts[priority]--;
   priority=next;
   owned.priorityCounts[priority]++;
   owned.job?.setPriority(entryPriority(owned));
  },retainDisplayedImage:()=>{
   if(owned.evicted||owned.url===undefined)return;
   if(this.entries.get(key)===owned){
    this.entries.delete(key);this.entries.set(key,owned);
   }
   owned.references++;
   let retaining=true;
   return ()=>{
    if(!retaining)return;
    retaining=false;
    this.releaseReference(owned);
   };
  },release:()=>{
   if(released)return;released=true;owned.priorityCounts[priority]--;
   this.releaseReference(owned);
  }};
 }

 invalidate(key:string,url:string):void {
  const entry=this.entries.get(key);
  if(entry?.url!==url)return;
  if (!entry.raster) {
   this.retire(entry);
   return;
  }
  const raster = entry.raster;
  this.forgetRaster(raster);
  for (const alias of this.entries.values()) if (alias.raster === raster) this.retire(alias);
 }

 clear(sourceIds:readonly string[]):void {
  const targets=new Set(sourceIds);
  for(const entry of this.entries.values())if(targets.has(entry.sourceId))this.retire(entry);
 }

 private retire(entry:Entry):void {
  // Existing viewers retain their image, but future requests must render a new one.
  this.entries.delete(entry.key);
  if(entry.references===0)this.evict(entry);
  else this.retired.add(entry);
 }

 private releaseReference(entry:Entry):void {
  entry.references--;
  if(entry.references===0&&(entry.phase==='queued'||this.retired.has(entry)))this.evict(entry);
  else {entry.job?.setPriority(entryPriority(entry));this.prune();}
 }

 private revoke(entry:Entry):void {
  if(entry.revoked||entry.url===undefined)return;
  entry.revoked=true;
  const raster = entry.raster;
  if (raster) {
   entry.raster = undefined;
   if (--raster.owners > 0) return;
   this.forgetRaster(raster);
  }
  if(entry.url.startsWith('blob:'))URL.revokeObjectURL(entry.url);
 }

 private shareRaster(entry: Entry, adapter: Adapter, buffer: ArrayBuffer): string {
  if (entry.evicted) throw new Error('Page render no longer needed');
  const bytes = new Uint8Array(buffer);
  const bucket = `${this.adapters.get(adapter)}:${bytes.length}`;
  const candidates = this.rasters.get(bucket) ?? new Set<SharedRaster>();
  let raster = [...candidates].find(candidate => sameBytes(candidate.bytes, bytes));
  if (!raster) {
   const url = URL.createObjectURL(new Blob([buffer], {type: 'image/png'}));
   raster = {bucket, bytes, url, owners: 0};
   candidates.add(raster);
   this.rasters.set(bucket, candidates);
  }
  raster.owners++;
  entry.raster = raster;
  // Keep the existing per-entry decoded budget conservative, including the
  // retained comparison buffer and the browser's compressed Blob copy.
  entry.estimatedBytes += bytes.byteLength * 2;
  return raster.url;
 }

 private forgetRaster(raster: SharedRaster): void {
  const candidates = this.rasters.get(raster.bucket);
  if (candidates?.delete(raster) && candidates.size === 0) this.rasters.delete(raster.bucket);
 }

 private evict(entry:Entry):void {
  if(entry.evicted)return;
  if(this.entries.get(entry.key)===entry)this.entries.delete(entry.key);
  this.retired.delete(entry);
  entry.evicted=true;
  entry.job?.cancelQueued();
  this.revoke(entry);
 }

 private prune():void {
  let bytes=0;for(const entry of this.entries.values())bytes+=entry.estimatedBytes;
  for(const entry of this.retired)bytes+=entry.estimatedBytes;
  while(this.entries.size+this.retired.size>60||bytes>32*1024*1024){
   const entry=[...this.entries.values()].find(value=>value.references===0);
   if(!entry)return; // A mounted preview keeps its image even above budget.
   bytes-=entry.estimatedBytes;this.evict(entry);
  }
 }

 private schedule(entry:Entry):void {
   entry.job=this.queue.enqueue(()=>{
    entry.phase='running';
    return entry.render();
   },entryPriority(entry));
   void entry.job.request.then(url=>{
    entry.phase='done';entry.url=url;
    if(entry.evicted)this.revoke(entry);
    entry.resolve(url);
   },error=>{
    entry.phase='done';
    if(this.entries.get(entry.key)===entry)this.entries.delete(entry.key);
    entry.reject(error);
   }).finally(()=>this.prune());
 }
}

export const pageImageCache=new PageImageCache(pageRenderQueue);
