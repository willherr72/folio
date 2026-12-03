import { invoke } from "@tauri-apps/api/core";
import type { Workspace, ScrollPosition } from "./workspace";
import {emptyNavigationHistory} from './navigation-history';
import {createHistory,planDigest} from "./model";
import type { EditorDocument } from "./types";
import type { FolioAdapter } from "./adapter";
import {validPageCrop} from "./page-crop";
import {validateMetadata} from './document-properties';
import {paragraphDraftOwner,type RecoveryParagraphDraft} from "./paragraph-recovery";
export interface RecoveryTab { id:string; document:EditorDocument; savedDigest:string; dirty:boolean; zoom:number; scrollPosition:ScrollPosition }
export interface RecoverySnapshot { version:1; activeId:string|null; tabs:RecoveryTab[]; paragraphDraft?:RecoveryParagraphDraft }
/** Source ownership/history bookkeeping is not part of the durable document. */
export function sameRecoveryWorkspace(expected:Workspace,actual:Workspace):boolean {
 return expected.activeId===actual.activeId&&expected.tabs.length===actual.tabs.length&&expected.tabs.every((tab,index)=>{
  const other=actual.tabs[index];
  return tab.id===other.id&&tab.adapter===other.adapter&&tab.history.present===other.history.present&&tab.savedDigest===other.savedDigest&&tab.zoom===other.zoom;
 });
}
export const recoveryApi={
 load:()=>invoke<RecoverySnapshot|null>("load_recovery"),
 save:(workspace:RecoverySnapshot)=>invoke<void>("save_recovery",{workspace}),
 clear:()=>invoke<void>("clear_recovery"),
};
const nativeTabs=(workspace:Workspace)=>workspace.tabs.filter(tab=>tab.adapter.kind==="native");
export function snapshotWorkspace(workspace:Workspace,positions:Map<string,ScrollPosition>,draft?:RecoveryParagraphDraft):RecoverySnapshot {
 const tabs=nativeTabs(workspace).map(tab=>({
  id:tab.id,document:tab.history.present,savedDigest:tab.savedDigest,dirty:planDigest(tab.history.present)!==tab.savedDigest,
  zoom:tab.zoom,scrollPosition:positions.get(tab.id)??{top:0,left:0}
 }));
 return {version:1,activeId:tabs.some(tab=>tab.id===workspace.activeId)?workspace.activeId:tabs[0]?.id??null,tabs,...(draft&&paragraphDraftOwner(workspace,draft)?{paragraphDraft:draft}:{})};
}
export function restoreWorkspace(snapshot:RecoverySnapshot,adapter:FolioAdapter):{workspace:Workspace;positions:Map<string,ScrollPosition>} {
 if(snapshot.version!==1||!Array.isArray(snapshot.tabs))throw new Error("This recovery format is not supported.");
 for(const tab of snapshot.tabs)if(tab.document.metadata!==undefined)validateMetadata(tab.document.metadata);
 for(const tab of snapshot.tabs)for(const page of tab.document.pages)if(page.crop&&!validPageCrop(page,page.crop))throw new Error("The recovered page crop is invalid.");
 const tabs=snapshot.tabs.map(tab=>({
  id:tab.id,adapter,sourceIds:[...new Set(tab.document.pages.map(page=>page.sourceId))],
  history:createHistory(tab.document),savedDigest:tab.dirty?"recovered-unsaved":planDigest(tab.document),zoom:tab.zoom,
  navigationHistory:emptyNavigationHistory(),navigationRequest:tab.document.selectedPageId?{pageId:tab.document.selectedPageId,revision:1}:null
 }));
 return {workspace:{tabs,activeId:tabs.some(tab=>tab.id===snapshot.activeId)?snapshot.activeId:tabs[0]?.id??null},
  positions:new Map(snapshot.tabs.map(tab=>[tab.id,tab.scrollPosition]))};
}
type PendingRecovery={documents:EditorDocument[];build:()=>RecoverySnapshot};
/** Coalesces activity and serializes filesystem mutations, including final discard. */
export class RecoveryQueue {
 private tail:Promise<void>=Promise.resolve();
 private pending:PendingRecovery|undefined;
 private idle:ReturnType<typeof setTimeout>|undefined;
 private deadline:ReturnType<typeof setTimeout>|undefined;
 private stopped=false;
 private writers=new Map<object,RecoverySnapshot>();
 constructor(private api:{save(snapshot:RecoverySnapshot):Promise<void>;clear():Promise<void>},private onError:(error:unknown)=>void,private onSourcesChanged:()=>void=()=>{}) {}
 /** Pending and queued writes own their sources even after the UI drops a branch. */
 sourceIds():Set<string> {
  const documents=[...(this.pending?.documents??[])];
  for(const snapshot of this.writers.values())for(const tab of snapshot.tabs)documents.push(tab.document);
  const sources=new Set<string>();
  for(const document of documents)for(const page of document.pages)sources.add(page.sourceId);
  return sources;
 }
 settled():Promise<void>{return this.tail;}
 private cancelTimers(){clearTimeout(this.idle);clearTimeout(this.deadline);this.idle=undefined;this.deadline=undefined;}
 schedule(snapshot:RecoverySnapshot):void {
  this.enqueue({documents:snapshot.tabs.map(tab=>tab.document),build:()=>snapshot});
 }
 scheduleWorkspace(workspace:Workspace,positions:Map<string,ScrollPosition>,draft?:RecoveryParagraphDraft):void {
  // Keep pending sources alive immediately. Build the durable snapshot once
  // the debounce or deadline fires, using the latest scroll positions.
  this.enqueue({documents:nativeTabs(workspace).map(tab=>tab.history.present),build:()=>snapshotWorkspace(workspace,positions,draft)});
 }
 private enqueue(next:PendingRecovery):void {
  if(this.stopped)return;
  const prior=this.pending?.documents;
  this.pending=next;clearTimeout(this.idle);
  if(!prior||prior.length!==next.documents.length||prior.some((document,index)=>document.pages!==next.documents[index].pages)){
   this.onSourcesChanged();
  }
  this.idle=setTimeout(()=>{void this.flush().catch(()=>{});},1000);
  this.deadline??=setTimeout(()=>{void this.flush().catch(()=>{});},5000);
 }
 flush(snapshot?:RecoverySnapshot):Promise<void> {
  if(this.stopped)return this.tail;
  this.cancelTimers();
  const pending=this.pending;this.pending=undefined;
  let next:RecoverySnapshot|undefined;
  try{next=snapshot??pending?.build();}
  catch(error){this.onSourcesChanged();this.onError(error);return Promise.reject(error);}
  if(!next)return this.tail;
  const owner={};this.writers.set(owner,next);this.onSourcesChanged();
  const work=this.tail.then(()=>this.api.save(next)).finally(()=>{this.writers.delete(owner);this.onSourcesChanged();});
  this.tail=work.catch(error=>{this.onError(error);});
  return work;
 }
 async close():Promise<void> {
  this.stopped=true;this.cancelTimers();this.pending=undefined;
  this.onSourcesChanged();
  await this.tail;
  try{await this.api.clear();}catch(error){this.stopped=false;throw error;}
 }
 dispose():void {this.stopped=true;this.cancelTimers();this.pending=undefined;this.onSourcesChanged();}
}
